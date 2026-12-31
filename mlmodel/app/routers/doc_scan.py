from pathlib import Path

from fastapi import APIRouter, HTTPException, UploadFile

from app.services.analysis import MAX_FILE, MAX_TEXT, Assessment, text_checks
from app.utils.doc_parser import extract

router = APIRouter()


@router.post("/", response_model=Assessment, response_model_exclude_none=True)
def predict_doc(file: UploadFile):
    name = Path((file.filename or "").replace("\\", "/")).name
    extension = Path(name).suffix.lower().lstrip(".")
    if extension not in {"pdf", "docx", "txt"}:
        raise HTTPException(400, "Choose a PDF, DOCX or UTF-8 text file.")
    content = file.file.read(MAX_FILE + 1)
    if len(content) > MAX_FILE:
        raise HTTPException(413, "Documents must be 10 MB or smaller.")
    try:
        text, links = extract(content, extension)
    except Exception:  # noqa: BLE001 - isolate PDF, ZIP and XML parser errors at this boundary
        raise HTTPException(
            400,
            "File unreadable. Use an unencrypted document of up to 100 PDF pages or UTF-8 text.",
        )
    text = text.strip()
    if len(text) < 10:
        raise HTTPException(
            400,
            "Include at least 10 readable characters. Image-only files require text extraction first.",
        )
    if len(text) > MAX_TEXT:
        raise HTTPException(
            413, "The text exceeds 250,000 characters. Split the document and try again."
        )
    return text_checks("doc", text, extra_links=links, filename=name, extracted_text=text[:5000])
