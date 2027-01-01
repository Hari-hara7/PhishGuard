"""Phishing signals from original and rendered HTML. No page text or field values in results."""

import asyncio
import re
from urllib.parse import urljoin, urlsplit

import h11
from lxml import etree, html

from app.services.analysis import (
    MATCHERS,
    PageSummary,
    evidence,
    link_checks,
    parse_address,
)
from app.services.models import DETECTORS
from app.services.public_page import PageUnavailable, fetch_html
from app.services.render_page import render
from app.utils.preprocess import domain_group, normalize_domain

SECRET = re.compile(
    r"\b(?:otp|cvv|cvc|one[- ]time[- ](?:code|password)|card[- ]number|recovery[- ]phrase|seed[- ]phrase)\b",
    re.IGNORECASE,
)
RECOVERY = re.compile(
    r"\b(?:enter|type|paste|submit|provide|confirm)\b.{0,45}\b(?:seed phrase|recovery phrase|private key)\b",
    re.IGNORECASE,
)


def sensitive(field):
    if field.get("type", "").lower() in {"hidden", "submit", "button", "reset"}:
        return False
    hints = " ".join(field.get(k, "") for k in ("name", "id", "placeholder", "aria-label")).replace(
        "_", " "
    )
    autofill = set(field.get("autocomplete", "").lower().split())
    return (
        field.get("type", "").lower() == "password"
        or bool(
            autofill & {"current-password", "new-password", "one-time-code", "cc-number", "cc-csc"}
        )
        or bool(SECRET.search(hints))
    )


def destination(base, raw):
    try:
        target = urljoin(base, raw.strip())
        if urlsplit(target).scheme not in ("http", "https"):
            return None
        return parse_address(target, embedded=True)
    except ValueError:
        return None


def inspect_html(content, address, host, *, snapshot=None):
    tree = html.fromstring(content, parser=html.HTMLParser(no_network=True, huge_tree=False,
        encoding="utf-8" if snapshot else None))
    if sum(1 for _ in tree.iter()) > 12000:
        raise PageUnavailable("The page was too complex for a bounded inspection.")
    for node in tree.xpath("//script|//style|//template|//noscript|//head/title|//*[@hidden]"):
        if node.getparent() is not None:
            node.drop_tree()
    base = "https://" + host + (address.path or "/")
    base_tag = tree.find(".//base[@href]")
    if base_tag is not None:
        base = urljoin(base, base_tag.get("href").strip())
    text = " ".join(" ".join(tree.itertext()).split()).casefold()
    forms = list(tree.iter("form"))
    anchors = tree.xpath("//a[@href]")
    fields = [e for e in tree.iter("input", "textarea") if sensitive(e)]
    findings = []
    by_id = {f.get("id"): f for f in forms if f.get("id")}
    risky_forms = set()
    for field in fields:
        owner = (
            by_id.get(field.get("form"))
            if "form" in field.attrib
            else next(field.iterancestors("form"), None)
        )
        if owner is not None:
            risky_forms.add(owner)
    insecure = external = in_query = False
    for form in risky_forms:
        targets = [form.get("action", ""), *form.xpath(".//*[@formaction]/@formaction")]
        for raw in targets:
            if not raw.strip():
                continue
            target = destination(base, raw)
            if target:
                dest, dest_host = target
                insecure |= dest.scheme == "http"
                external |= domain_group(dest_host) != domain_group(host)
        in_query |= form.get("method", "get").lower() == "get" and not form.get("onsubmit")
    if insecure:
        findings.append(
            evidence(
                "Unencrypted form", "A sensitive form targets an unencrypted HTTP address.", "high"
            )
        )
    if external:
        findings.append(
            evidence(
                "External form",
                "A sensitive form points to a different domain. Verify the sign-in provider independently.",
                "high",
            )
        )
    if in_query:
        findings.append(
            evidence(
                "Form privacy",
                "A sensitive form uses GET, which can put submitted details in the URL.",
            )
        )
    if fields and MATCHERS["urgency"].search(text) and MATCHERS["threats"].search(text):
        findings.append(
            evidence(
                "Pressure",
                "The page combines an urgent threat with fields for sensitive information.",
                "high",
            )
        )
    if fields and RECOVERY.search(text):
        findings.append(
            evidence(
                "Recovery secrets", "The page asks for a recovery phrase or private key.", "high"
            )
        )
    examined = 0
    mismatch = False
    for anchor in anchors[:150]:
        label = " ".join(anchor.itertext()).strip()
        actual = destination(base, anchor.get("href"))
        if actual is None:
            continue
        examined += 1
        if not re.fullmatch(r"(?:https?://|www\.)\S{1,2048}", label, re.IGNORECASE):
            continue
        try:
            shown = parse_address(label)[1]
        except ValueError:
            continue
        if domain_group(shown) != domain_group(actual[1]):
            mismatch = True
    if mismatch:
        findings.append(
            evidence("Misleading link", "A displayed web address links to a different domain.")
        )
    if any(
        node.get("http-equiv", "").lower() == "refresh"
        and "url=" in node.get("content", "").lower().replace(" ", "")
        for node in tree.iter("meta")
    ):
        findings.append(
            evidence(
                "Page redirect",
                "The HTML requests an automatic redirect. The destination was not opened.",
                "low",
            )
        )
    limits = []
    restricted = re.search(
        r"verify (?:you are|you're) (?:a )?human|checking your browser|enable javascript (?:and cookies )?to continue|access denied|request (?:was )?blocked",
        text,
    )
    if restricted:
        limits.append("The response may be a browser verification or access restriction page.")
    elif len(text) < 40 and not fields:
        limits.append("The rendered page still has little readable content. It may require sign-in or additional data." if snapshot else "There was too little readable text in the initial HTML.")
    if snapshot and snapshot.incomplete:
        limits.append("Some scripts or page requests were blocked or failed, so content may be missing.")
    if address.query or address.fragment:
        limits.append(
            "The request omitted the query and fragment, so the page may differ from the submitted link."
        )
    if len(anchors) > 150:
        limits.append("Only the first 150 anchor elements were evaluated.")
    if next(tree.iter("iframe"), None) is not None:
        limits.append("Embedded frames were excluded.")
    summary = PageSummary(
        status="limited" if limits else "checked",
        rendering="javascript" if snapshot else "static",
        script_files=snapshot.files if snapshot else 0,
        restricted=bool(restricted),
        note=" ".join(
            [
                *limits,
                ("Inspected the page after JavaScript ran in an offline browser. No forms were submitted or linked pages opened."
                if snapshot else "Inspected the original HTML without running scripts, opening links or submitting forms."),
            ]
        ),
        forms=len(forms),
        sensitive_fields=len(fields),
        links=examined,
    )
    return summary, findings


async def assess_page(address, host, allowed=True, *, render_javascript=False):
    findings = []
    try:
        if not allowed:
            raise PageUnavailable(
                "Page inspection is disabled for this origin. Only the address was checked."
            )
        content = await fetch_html(address, host)
        page, findings = await asyncio.to_thread(inspect_html, content, address, host)
        if render_javascript and not page.restricted:
            try:
                snapshot = await render(content, address, host)
                if snapshot is not None:
                    rendered, additional = await asyncio.to_thread(
                        inspect_html, snapshot.markup, address, host, snapshot=snapshot
                    )
                    # A dynamically removed form must not erase evidence from the original HTML.
                    for item in additional:
                        if item not in findings:
                            findings.append(item)
                    page=rendered
            except (PageUnavailable, ValueError, etree.LxmlError) as error:
                page.status="limited"
                page.rendering="fallback"
                message=str(error) if isinstance(error,PageUnavailable) else "The rendered page could not be read."
                page.note=message+" "+page.note
    except PageUnavailable as exc:
        page = PageSummary(status="unavailable", note=str(exc))
    except (OSError, ValueError, h11.ProtocolError, etree.LxmlError):
        page = PageSummary(
            status="unavailable",
            note="The page could not be retrieved or parsed within the inspection limits. Only the address was checked.",
        )
    probability = DETECTORS["link"].predict([normalize_domain(host)])[0][0]
    return link_checks(address, host, probability, page=page, page_findings=findings)
