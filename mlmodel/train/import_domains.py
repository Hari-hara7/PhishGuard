"""Prepare PhiUSIIL offline. Accept a local UCI archive, never contact a listed site."""

import csv
import gzip
import io
import re
import sys
from collections import defaultdict
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

OUTPUT = Path(__file__).resolve().parents[1] / "datasets" / "phiusiil_domains.csv.gz"


def extract(path: str) -> None:
    labels = defaultdict(set)
    with (
        ZipFile(path) as archive,
        archive.open("PhiUSIIL_Phishing_URL_Dataset.csv") as stream,
    ):
        for row in csv.DictReader(io.TextIOWrapper(stream, encoding="utf-8-sig")):
            host = (urlsplit(row["URL"]).hostname or "").removeprefix("www.").rstrip(".")
            if row["label"] not in {"0", "1"}:
                raise ValueError("Unexpected label")
            if len(host) <= 253 and re.fullmatch(r"[a-z0-9][a-z0-9.-]*\.[a-z0-9-]+", host):
                labels[host].add(row["label"])

    with gzip.GzipFile(filename=str(OUTPUT), mode="wb", mtime=0) as out:
        out.write(b"domain,label\n")
        count = 0
        for host, values in sorted(labels.items()):
            if len(values) != 1:
                continue
            # Keep addresses inert and omit paths, query strings, credentials and fragments.
            out.write(f"{host.replace('.', '[.]')},{next(iter(values))}\n".encode("ascii"))
            count += 1
    print(f"Retained {count:,} distinct domains, excluded {len(labels) - count:,} conflicts")


if __name__ == "__main__":
    extract(sys.argv[1])
