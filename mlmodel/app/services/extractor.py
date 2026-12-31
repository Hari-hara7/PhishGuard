"""Parse exported email without rendering HTML or opening attachments."""

from email import policy
from email.parser import BytesParser
from email.utils import parseaddr

from lxml import html

from app.services.analysis import MAX_MAIL, evidence, parse_address, parse_host
from app.utils.preprocess import domain_group


def sender_domain(value):
    address = parseaddr(str(value))[1]
    if "@" not in address:
        raise ValueError("No valid sender")
    return parse_host(address.rsplit("@", 1)[-1])


def read_email(data):
    message = BytesParser(policy=policy.default).parsebytes(data)
    sender = sender_domain(message.get("From", ""))
    findings, links, parts = [], [], []
    attachments = 0
    disguised_link = False
    if message.get("Reply-To"):
        reply = sender_domain(message["Reply-To"])
        if domain_group(reply) != domain_group(sender):
            findings.append(
                evidence("Reply address", "Replies go to a different domain from the sender.")
            )
    for n, part in enumerate(message.walk()):
        if n >= 100:
            raise ValueError("Too many message parts")
        name = part.get_filename()
        if part.get_content_type() == "message/rfc822":
            raise ValueError("Nested email not supported")
        if part.is_attachment() or name:
            attachments += 1
            if name and name.lower().endswith(
                (".exe", ".js", ".cmd", ".scr", ".vbs", ".bat", ".docm", ".xlsm", ".msi")
            ):
                findings.append(
                    evidence(
                        "Attachment",
                        "An attachment name indicates a script, executable or macro-enabled file.",
                        "high",
                    )
                )
            continue
        if part.is_multipart() or part.get_content_type() not in ("text/plain", "text/html"):
            continue
        value = part.get_content()
        if part.get_content_type() == "text/html" and value.strip():
            root = html.fromstring(value, parser=html.HTMLParser(no_network=True))
            for node in root.xpath("//script|//style|//noscript"):
                node.drop_tree()
            for anchor in root.xpath("//a[@href]"):
                destination = anchor.get("href").strip()
                if not destination.lower().startswith(("https://", "http://")):
                    continue
                links.append(destination)
                visible = anchor.text_content().strip()
                if disguised_link or not visible.lower().startswith(
                    ("https://", "http://", "www.")
                ):
                    continue
                try:
                    shown = parse_address(visible)[1]
                    actual = parse_address(destination, embedded=True)[1]
                except ValueError:
                    continue
                if domain_group(shown) != domain_group(actual):
                    disguised_link = True
                    findings.append(
                        evidence(
                            "Link mismatch",
                            "A displayed web address points to a different domain.",
                            "high",
                        )
                    )
            value = " ".join(root.itertext())
        parts.append(" ".join(value.split()))
    body = "\n".join(dict.fromkeys(parts)).strip()
    text = (str(message.get("Subject", "")) + "\n" + body).strip()
    if not body or len(text) > MAX_MAIL:
        raise ValueError("Unreadable email body")
    return text, sender, links, findings, attachments
