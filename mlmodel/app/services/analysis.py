"""Offline analysis only. Addresses are parsed locally and never dereferenced."""

import ipaddress
import re
from typing import Literal
from urllib.parse import unquote, urlsplit

from pydantic import BaseModel, Field

from app.services.models import DETECTORS
from app.utils.preprocess import domain_group, normalize_domain

MAX_URLS = 25
MAX_LINKS = 10
MAX_MAIL = 100_000
MAX_TEXT = 250_000
MAX_FILE = 10 * 1024 * 1024
MAX_EML = 2 * 1024 * 1024
Status = Literal["safe", "malicious", "suspicious", "inconclusive"]


class Evidence(BaseModel):
    category: str
    reason: str
    severity: Literal["high", "medium", "low"]


class LinkSummary(BaseModel):
    hostname: str
    status: Status
    risk_score: int


class PageSummary(BaseModel):
    status: Literal["checked", "limited", "unavailable"]
    note: str
    rendering: Literal["static", "javascript", "fallback"] = "static"
    script_files: int = 0
    restricted: bool = Field(default=False, exclude=True)
    forms: int | None = None
    sensitive_fields: int | None = None
    links: int | None = None


class Assessment(BaseModel):
    prediction: str
    confidence: float
    status: Status
    model_prediction: str
    model_version: str
    risk_score: int
    risk_level: str
    verdict: str
    warnings: list[str]
    indicators: dict[str, list[str]]
    findings: list[Evidence]
    links: list[LinkSummary] = Field(default_factory=list)
    page: PageSummary | None = None
    hostname: str | None = None
    sender_domain: str | None = None
    extracted_text: str | None = None
    filename: str | None = None
    attachment_count: int | None = None
    limitations: list[str] = Field(default_factory=list)


def evidence(category, reason, severity="medium"):
    return Evidence(category=category, reason=reason, severity=severity)


def assess(kind, probability, findings, *, insufficient=False, **extra):
    # Model confidence describes its own binary classification. The priority score
    # adds bounded contextual signals and is not a probability.
    context = [s for s in findings if s.category != "Domain model"]
    penalty = sum({"low": 6, "medium": 20, "high": 45}[s.severity] for s in context)
    score = min(100, round(70 * probability) + penalty)
    critical = any(s.severity == "high" for s in findings)
    review = any(s.severity != "low" for s in findings)
    if insufficient and not review:
        status = "inconclusive"
    elif score >= 75 and (critical or probability >= 0.85):
        status = "malicious"
    elif review or probability >= 0.7 or score >= 50:
        status = "suspicious"
    elif probability > 0.30 or findings:
        status = "inconclusive"
    else:
        status = "safe"
    bad, good = {
        "link": ("Phishing", "Legit"),
        "email": ("Fake", "Legit"),
        "doc": ("Phishing/Fake", "Legitimate"),
    }[kind]
    prediction = {
        "safe": good,
        "malicious": bad,
        "suspicious": "Suspicious",
        "inconclusive": "Inconclusive",
    }[status]
    verdict = {
        "safe": "No strong phishing signals were found in the submitted content.",
        "malicious": "Multiple signals indicate likely phishing.",
        "suspicious": "The assessment warrants independent verification.",
        "inconclusive": "The evidence is too limited or mixed for a reliable decision.",
    }[status]
    return Assessment(
        status=status,
        prediction=prediction,
        confidence=round(max(probability, 1 - probability), 3),
        model_prediction=bad if probability >= 0.5 else good,
        model_version=DETECTORS[kind].report["version"],
        risk_score=score,
        risk_level={
            "malicious": "HIGH",
            "suspicious": "MEDIUM",
            "safe": "LOW",
            "inconclusive": "UNKNOWN",
        }[status],
        verdict=verdict,
        warnings=[f.reason for f in findings],
        indicators=extra.pop("indicators", {}),
        findings=findings,
        **extra,
    )


def parse_host(raw: str, *, allow_local=False) -> str:
    host = raw.strip().lower().rstrip(".")
    if not host or len(host) > 253:
        raise ValueError("Invalid domain")
    if allow_local and host == "localhost":
        return host
    try:
        return str(ipaddress.ip_address(host))
    except ValueError:
        pass
    host = host.encode("idna").decode("ascii")
    if (
        len(host) > 253
        or "." not in host
        or host.split(".")[-1].isdigit()
        or any(
            not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", part)
            for part in host.split(".")
        )
    ):
        raise ValueError("Invalid domain")
    return host


def parse_address(value: str, embedded=False):
    raw = value.strip()
    if not raw or len(raw) > 4096 or raw.startswith("/") or re.search(r"[\s\\\x00-\x1f]", raw):
        raise ValueError("Invalid address")
    address = urlsplit(
        raw if re.match(r"^[a-z][a-z0-9+.-]*://", raw, re.IGNORECASE) else "https://" + raw
    )
    if (
        address.scheme not in ("https", "http")
        or not address.hostname
        or (address.username is not None and not embedded)
        or address.port == 0
    ):
        raise ValueError("Invalid web address")
    return address, parse_host(address.hostname, allow_local=True)


def link_checks(address, host, probability, *, page=None, page_findings=()):
    findings = []
    unusual = host == "localhost" or host.endswith((".test", ".invalid", ".example", ".local"))
    try:
        ipaddress.ip_address(host)
        unusual = True
        findings.append(
            evidence("Address", "The destination uses a numeric address instead of a domain.")
        )
    except ValueError:
        pass
    if address.username is not None:
        findings.append(
            evidence(
                "Address",
                "The URL contains text before an @ sign that obscures the destination.",
                "high",
            )
        )
    if "xn--" in host:
        findings.append(
            evidence(
                "Domain", "The domain uses internationalized characters. Check the spelling.", "low"
            )
        )
    if address.scheme == "http":
        findings.append(evidence("Transport", "This link uses unencrypted HTTP.", "low"))
    if host.count(".") >= 4:
        findings.append(evidence("Domain", "The hostname has several nested subdomains.", "low"))
    if normalize_domain(host) in {"bit.ly", "t.co", "tinyurl.com", "shorturl.at", "is.gd", "ow.ly"}:
        findings.append(evidence("Short link", "A shortened URL hides the final destination."))
    path = unquote(address.path + "?" + address.query).casefold()
    if re.search(r"(?:^|[?&])(?:url|next|redirect(?:_uri)?|return|target)=https?://", path):
        findings.append(
            evidence("Redirect", "The URL includes another destination in a redirect parameter.")
        )
    if re.search(r"\.(?:exe|scr|msi|cmd|bat|js|vbs|ps1|apk)(?:\?|$)", path):
        findings.append(
            evidence("Download", "The path points to an executable file or script.", "high")
        )
    if re.search(
        r"(?<![a-z])(verify|login|secure|update|password|signin|account)(?![a-z])", host
    ) and (host.count("-") >= 2 or re.search(r"verify|password|signin|login", path)):
        findings.append(
            evidence(
                "Domain", "Account-related wording appears in a complex hostname or sign-in path."
            )
        )
    if probability >= 0.7 and not unusual:
        findings.append(
            evidence(
                "Domain model", "The hostname resembles patterns in the phishing training set."
            )
        )
    if page is None:
        limits = [
            "Only the address was analyzed. No site was opened and no redirects were followed."
        ]
    else:
        findings.extend(page_findings)
        limits = [page.note]
    if unusual:
        limits.append("Local, reserved and numeric addresses have limited training coverage.")
    return assess(
        "link",
        probability,
        findings,
        insufficient=unusual or (page is not None and page.status != "checked"),
        hostname=host,
        limitations=limits,
        page=page,
    )


def check_addresses(parsed):
    hosts = list(dict.fromkeys(normalize_domain(host) for _, host in parsed))
    predictions = dict(zip(hosts, DETECTORS["link"].predict(hosts)))
    return [
        link_checks(address, host, predictions[normalize_domain(host)][0])
        for address, host in parsed
    ]


TERMS = {
    "urgency": r"urgent(?:ly)?|immediately|within (?:one|24) hours?|act now|final (?:notice|warning)|expires? today",
    "money": r"payment|transfer|rupees?|fee|deposit|refund|gift cards?|wire|cryptocurrency|prize|cash",
    "credentials": r"passwords?|credentials?|otp|one[- ]time (?:code|password)|pin|cvv|aadhaar|bank details|seed phrase",
    "threats": r"suspend(?:ed|sion)?|blocked|terminated|locked|arrest|legal action|penalty|compromised",
    "actions": r"click here|open attachment|enable macros|enter details|install|confirm identity|approve login",
}
MATCHERS = {
    key: re.compile(r"\b(?:" + pattern + r")\b", re.IGNORECASE) for key, pattern in TERMS.items()
}
ADDRESS = re.compile(r"https?://[^\s<>\"']+|(?<![\w@])www\.[^\s<>\"']+", re.IGNORECASE)


def text_checks(kind, text, *, sender=None, extra_links=(), extra_findings=(), **details):
    if len(text) > (MAX_MAIL if kind == "email" else MAX_TEXT):
        raise ValueError("Too much text")
    probability, features = DETECTORS[kind].predict([text])[0]
    findings = list(extra_findings)
    limitations = []
    # Do not treat a protective instruction as a request for secrets.
    sentences = re.split(r"(?<=[.!?])\s+|\n", text.casefold())
    active = " ".join(
        s
        for s in sentences
        if not re.search(
            r"\b(?:never|do not|don't|don’t|will not|no (?:additional )?(?:payment|fee))\b", s
        )
    )
    indicators = {
        k: list(dict.fromkeys(pattern.findall(active)))[:8] for k, pattern in MATCHERS.items()
    }
    if indicators["credentials"] and re.search(
        r"\b(?:share|submit|send|reply|enter|provide|confirm|forward|supply)\b.{0,55}\b(?:"
        + TERMS["credentials"]
        + r")\b",
        active,
    ):
        findings.append(
            evidence(
                "Sensitive information",
                "The message requests a secret or identity credential.",
                "high",
            )
        )
    if re.search(
        r"\b(?:pay|wire|send|transfer|buy)\b.{0,55}\b(?:fee|deposit|gift cards?|funds|money|payment|charge|rupees?)\b",
        active,
    ):
        findings.append(evidence("Payment", "The message directly asks for a payment or transfer."))
    if re.search(r"\b(?:enable macros|install remote access|share the session code)\b", active):
        findings.append(
            evidence("Software", "The content requests a risky software action.", "high")
        )
    if indicators["urgency"] and (
        indicators["threats"] or indicators["money"] or indicators["credentials"]
    ):
        findings.append(
            evidence(
                "Pressure",
                "Urgent language appears alongside a threat, a financial term or a credential.",
            )
        )
    links = []
    seen = set()
    for raw in [*extra_links, *ADDRESS.findall(text)]:
        url = raw.rstrip(".,;:!?)}")
        if url.endswith("]") and "[" not in url:
            url = url[:-1]
        if url in seen:
            continue
        if len(seen) >= MAX_LINKS:
            limitations.append(f"Only the first {MAX_LINKS} distinct links were checked.")
            break
        seen.add(url)
        try:
            links.append(parse_address(url, embedded=True))
        except (ValueError, UnicodeError):
            if "Some addresses could not be parsed." not in limitations:
                limitations.append("Some addresses could not be parsed.")
    results = check_addresses(links)
    summaries = [
        LinkSummary(hostname=r.hostname, status=r.status, risk_score=r.risk_score) for r in results
    ]
    flagged = list(
        dict.fromkeys(r.hostname for r in results if r.status in {"suspicious", "malicious"})
    )
    indicators["suspicious_urls"] = flagged
    if flagged:
        findings.append(
            evidence(
                "Embedded links",
                "One or more embedded links were flagged.",
                "high" if any(r.status == "malicious" for r in results) else "medium",
            )
        )
    elif any(r.status == "inconclusive" for r in results):
        limitations.append("At least one embedded destination could not be classified confidently.")
    if sender and links and all(domain_group(host) != domain_group(sender) for _, host in links):
        findings.append(
            evidence(
                "Domain mismatch", "All linked domains differ from the sender’s domain.", "low"
            )
        )
    if features < 3:
        limitations.append("Too little recognizable text for reliable model classification.")
    return assess(
        kind,
        probability,
        findings,
        insufficient=features < 3 or bool(limitations),
        sender_domain=sender,
        indicators=indicators,
        links=summaries,
        limitations=limitations,
        **details,
    )
