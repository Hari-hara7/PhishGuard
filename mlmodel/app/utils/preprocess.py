"""Normalization shared by training and inference."""

import re
import unicodedata

SECOND_LEVEL = {"co", "com", "net", "org", "gov", "ac", "edu"}


def domain_group(host: str) -> str:
    """Conservative grouping heuristic for common multi-part suffixes."""
    labels = host.lower().strip(".").split(".")
    depth = 3 if len(labels) >= 3 and len(labels[-1]) == 2 and labels[-2] in SECOND_LEVEL else 2
    return ".".join(labels[-depth:])


def normalize_domain(host: str) -> str:
    return host.lower().rstrip(".").removeprefix("www.")


def host_features(host: str) -> str:
    """Expose structural patterns alongside character n-grams, independent of URL scheme."""
    labels = host.split(".")
    digits = sum(c.isdigit() for c in host)
    longest = max(map(len, labels))
    markers = [
        f"@parts{min(len(labels), 5)}",
        f"@dash{min(host.count('-'), 4)}",
        f"@digits{min(digits, 5)}",
        f"@width{min(longest // 5, 7)}",
        f"@length{min(len(host) // 6, 8)}",
        f"@suffix{labels[-1]}",
    ]
    if len(labels) > 2:
        markers.append("@sub" + str(len(labels[0]) // 4))
    if re.search(r"[a-z][0-9]|[0-9][a-z]", host):
        markers.append("@mixed")
    return host + " " + " ".join(markers)


def preprocess_text(text: str) -> str:
    text = unicodedata.normalize("NFKC", text).casefold()
    text = re.sub(r"https?://\S+", " url_found ", text)
    text = re.sub(r"\d+", " number ", text)
    return " ".join(text.split())
