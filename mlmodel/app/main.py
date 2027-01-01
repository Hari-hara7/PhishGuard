import os

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.routers import doc_scan, email_scan, link_scan
from app.services.analysis import MAX_EML, MAX_FILE, MAX_MAIL, MAX_URLS
from app.services.models import DETECTORS

app = FastAPI(
    title="PhishGuard analysis API",
    description="URL, email and document assessments with optional public HTTPS page checks",
    version="3.2.0",
)


@app.middleware("http")
async def request_limits(request: Request, call_next):
    if request.method == "POST":
        path = request.url.path.rstrip("/")
        limit = {"/scan/doc": MAX_FILE + 65536, "/scan/email/file": MAX_EML + 65536}.get(
            path, 1024 * 1024
        )
        length = request.headers.get("content-length", "")
        # Require a bounded body before multipart processing can spool any upload.
        if not length.isdecimal() or len(length) > 12:
            return JSONResponse({"detail": "Provide a valid Content-Length."}, status_code=411)
        if int(length) > limit:
            return JSONResponse({"detail": "Request exceeds the size limit."}, status_code=413)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.exception_handler(RequestValidationError)
async def invalid_input(request: Request, exc: RequestValidationError):
    # FastAPI's default validation detail can include the submitted text.
    return JSONResponse({"detail": "Check required fields and input limits."}, status_code=422)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[item.strip() for item in os.getenv("PHISHGUARD_ORIGINS", "*").split(",")],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(email_scan.router, prefix="/scan/email", tags=["Email"])
app.include_router(link_scan.router, prefix="/scan/link", tags=["URL"])
app.include_router(doc_scan.router, prefix="/scan/doc", tags=["Document"])


@app.get("/")
def read_root():
    return {"message": "PhishGuard API is running", "version": app.version}


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "version": app.version,
        "models_loaded": [
            f"{kind}_{part}.pkl" for kind in DETECTORS for part in ("model", "vectorizer")
        ],
    }


@app.get("/models")
def models():
    return {
        "version": app.version,
        "models": [d.report for d in DETECTORS.values()],
        "limits": {
            "batch": MAX_URLS,
            "email_chars": MAX_MAIL,
            "file_bytes": MAX_FILE,
            "eml_bytes": MAX_EML,
        },
    }
