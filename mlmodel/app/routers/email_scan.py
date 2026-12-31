from fastapi import APIRouter, HTTPException, UploadFile
from pydantic import BaseModel, Field

from app.services.analysis import MAX_EML, MAX_MAIL, Assessment, parse_host, text_checks
from app.services.extractor import read_email

router = APIRouter()


class EmailRequest(BaseModel):
    text_content: str = Field(min_length=1, max_length=MAX_MAIL)
    sender_domain: str = Field(min_length=1, max_length=253)


@router.post("/", response_model=Assessment, response_model_exclude_none=True)
def predict_email(data: EmailRequest):
    try:
        sender = parse_host(data.sender_domain)
    except ValueError:
        raise HTTPException(422, "Enter a valid sender domain.")
    if not data.text_content.strip():
        raise HTTPException(422, "Paste the email content first.")
    return text_checks("email", data.text_content, sender=sender)


@router.post("/file/", response_model=Assessment, response_model_exclude_none=True)
def scan_email_file(file: UploadFile):
    if not (file.filename or "").lower().endswith(".eml"):
        raise HTTPException(400, "Use an .eml email export.")
    raw = file.file.read(MAX_EML + 1)
    if len(raw) > MAX_EML:
        raise HTTPException(413, "Email exports must be 2 MB or smaller.")
    try:
        text, sender, links, findings, count = read_email(raw)
    except Exception:  # noqa: BLE001 - isolate MIME, charset and HTML parser errors at this boundary
        raise HTTPException(400, "Choose a readable .eml file with a sender and message body.")
    result = text_checks(
        "email",
        text,
        sender=sender,
        extra_links=links,
        extra_findings=findings,
        attachment_count=count,
    )
    if count:
        result.limitations.append(
            "Only attachment names were checked. Attachment contents were not scanned."
        )
    result.limitations.append(
        "Sender authentication and message delivery records were not verified."
    )
    return result
