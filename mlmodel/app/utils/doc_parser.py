"""Bounded, in-memory text extraction. Do not launch viewers or retrieve remote content."""

from io import BytesIO
from threading import Lock
from zipfile import ZipFile

import pymupdf
from lxml import etree

from app.services.analysis import MAX_LINKS, MAX_TEXT

PDF_LOCK = Lock()


def pdf(data):
    if b"%PDF-" not in data[:1024]:
        raise ValueError("Invalid PDF")
    fragments, links = [], []
    size = 0
    with PDF_LOCK, pymupdf.open(stream=data, filetype="pdf") as doc:
        if doc.needs_pass or doc.page_count > 100:
            raise ValueError("Encrypted or oversized PDF")
        for page in doc:
            text = page.get_text()
            size += len(text)
            if size > MAX_TEXT:
                raise ValueError("Too much text")
            fragments.append(text)
            for link in page.get_links():
                uri = link.get("uri", "")
                if uri.lower().startswith(("http://", "https://")) and uri not in links:
                    links.append(uri)
                    if len(links) > MAX_LINKS:
                        break
    return "\n".join(fragments), links


def docx(data):
    with ZipFile(BytesIO(data)) as package:
        entries = package.infolist()
        if len(entries) > 1000 or sum(item.file_size for item in entries) > 32 * 1024 * 1024:
            raise ValueError("Oversized DOCX")
        if any(item.filename.lower().endswith("vbaproject.bin") for item in entries):
            raise ValueError("Macro-enabled documents are unsupported")
        parser = etree.XMLParser(resolve_entities=False, load_dtd=False, no_network=True)
        document = etree.fromstring(package.read("word/document.xml"), parser)
        if document.getroottree().docinfo.doctype:
            raise ValueError("Invalid document")
        text = "\n".join("".join(node.itertext()) for node in document.iter("{*}p"))
        links = []
        rels = "word/_rels/document.xml.rels"
        if rels in package.namelist():
            relationships = etree.fromstring(package.read(rels), parser)
            if relationships.getroottree().docinfo.doctype:
                raise ValueError("Invalid document relationships")
            used = {
                a.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id")
                for a in document.iter("{*}hyperlink")
            }
            for relationship in relationships:
                url = relationship.get("Target", "")
                if relationship.get("Id") in used and url.lower().startswith(
                    ("http://", "https://")
                ):
                    links.append(url)
        return text, links


def extract(data: bytes, ext: str):
    if ext == "pdf":
        return pdf(data)
    if ext == "docx":
        return docx(data)
    if b"\x00" in data:
        raise ValueError("Binary file")
    return data.decode("utf-8-sig"), []
