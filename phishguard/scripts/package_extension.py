"""Rebuild the two extension downloads with only the required runtime files."""

from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
archive = root / "extension-build.zip"
assets = [
    "manifest.json", "rules.json", "popup.html", "popup.css", "popup.js",
    "background.js", "content-gmail.js", "favicon.ico",
    "Geist.woff2", "GeistMono.woff2", "Geist-LICENSE.txt",
]
paths = [root / "extension-build" / asset for asset in assets]
for path in paths:
    if not path.is_file():
        raise FileNotFoundError(path)

with ZipFile(archive, "w", compression=ZIP_DEFLATED) as bundle:
    for path in paths:
        bundle.write(path, path.relative_to(root))
copyfile(archive, root / "public" / "assets" / "phishguard.zip")
