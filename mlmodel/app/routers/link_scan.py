from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field, StrictBool

from app.services.analysis import MAX_URLS, Assessment, check_addresses, parse_address
from app.services.page_check import assess_page
from app.services.public_page import permitted

router = APIRouter()


class LinkRequest(BaseModel):
    url: str = Field(min_length=1, max_length=4096)


class PageRequest(LinkRequest):
    render_javascript: StrictBool = False


class BatchRequest(BaseModel):
    urls: list[str] = Field(min_length=1, max_length=MAX_URLS)


class BatchRow(BaseModel):
    index: int
    result: Assessment | None = None
    error: str | None = None


def validated(data: LinkRequest):
    try:
        return parse_address(data.url)
    except ValueError:
        raise HTTPException(422, "Enter a valid HTTP or HTTPS address without credentials.")


@router.post("/", response_model=Assessment, response_model_exclude_none=True)
def predict_link_legitimacy(data: LinkRequest):
    return check_addresses([validated(data)])[0]


@router.post("/page/", response_model=Assessment, response_model_exclude_none=True)
async def inspect_page(data: PageRequest, request: Request):
    """Check a public HTTPS page, optionally rendering its JavaScript offline."""
    allowed = permitted(
        request.headers.get("origin"), request.client.host if request.client else None
    )
    return await assess_page(*validated(data), allowed=allowed, render_javascript=data.render_javascript)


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
