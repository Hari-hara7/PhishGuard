from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.services.analysis import MAX_URLS, Assessment, check_addresses, parse_address

router = APIRouter()


class LinkRequest(BaseModel):
    url: str = Field(min_length=1, max_length=4096)


class BatchRequest(BaseModel):
    urls: list[str] = Field(min_length=1, max_length=MAX_URLS)


class BatchRow(BaseModel):
    index: int
    result: Assessment | None = None
    error: str | None = None


@router.post("/", response_model=Assessment, response_model_exclude_none=True)
def predict_link_legitimacy(data: LinkRequest):
    try:
        parsed = parse_address(data.url)
    except ValueError:
        raise HTTPException(422, "Enter a valid HTTP or HTTPS address without credentials.")
    return check_addresses([parsed])[0]


@router.post("/batch/", response_model=list[BatchRow], response_model_exclude_none=True)
def predict_batch(data: BatchRequest):
    """Return one row per input in order. An invalid address does not discard other results."""
    rows, valid = [], []
    for index, url in enumerate(data.urls):
        row = BatchRow(index=index)
        try:
            valid.append((row, parse_address(url)))
        except ValueError:
            row.error = "Enter a valid HTTP or HTTPS URL without embedded credentials."
        rows.append(row)
    results = check_addresses([parsed for _, parsed in valid])
    for (row, _), result in zip(valid, results):
        row.result = result
    return rows
