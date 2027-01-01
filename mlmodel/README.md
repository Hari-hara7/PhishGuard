# PhishGuard analysis API

Run the following commands from `mlmodel` with Python 3.12 in a virtual environment. Trained artifacts are included. Only load joblib files from a source you trust.

```sh
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

Use [interactive API documentation](http://127.0.0.1:8000/docs) to inspect request and response schemas. The web app uses port 8000 by default. Set `NEXT_PUBLIC_SCAN_API_URL` before building the frontend to use a different API origin. Set `PHISHGUARD_ORIGINS` to a comma-separated list of allowed frontend origins to restrict browser access. The default wildcard allows cross-origin requests without credentials. This service has no built-in authentication or per-client quota. Configure access controls, request limits and monitoring at your hosting boundary before sharing it publicly.

## Endpoints

| Method and path | Input or response |
| --- | --- |
| GET /health | Loaded artifacts and API version. Startup requires working model and vectorizer pairs. |
| GET /models | Dataset counts, evaluation, versions and limits |
| POST /scan/link/ | JSON with a single `url` of up to 4,096 characters |
| POST /scan/link/page/ | Explicit single-page inspection. Same URL payload, plus a `page` summary in the response |
| POST /scan/link/batch/ | JSON with an array `urls` of 1 to 25 addresses. Each row carries its original zero-based index and a result or error. |
| POST /scan/email/ | JSON with `sender_domain` and `text_content` up to 100,000 characters |
| POST /scan/email/file/ | Multipart `file` with an EML message up to 2 MiB and 100 MIME parts. Requires a sender and readable body. |
| POST /scan/doc/ | Multipart `file` with PDF, DOCX or UTF-8 TXT up to 10 MiB and 10 to 250,000 readable characters. PDFs are limited to 100 pages. |

Send Content-Length with POST requests. Only the explicit page inspection endpoint contacts a website. The offline checks examine up to ten distinct web links per message or document. They do not authenticate senders, perform OCR, inspect attached file contents, or detect malware. Only upload files you have permission to share. The API does not save scan records. Multipart uploads may use temporary storage. Document responses include up to 5,000 characters of extracted text. The web app handles optional scan history separately.

## Optional website inspection

The scanner requests one public HTTPS page on port 443. It resolves IPv4 addresses once, rejects non-public answers and connects to a checked address with TLS hostname verification. The site can log the request path and the server's network address. Avoid private and one-time links. Queries, fragments, credentials and cookies are excluded. Redirects, scripts, linked resources and form submissions are skipped.

The service accepts up to 512 KiB of uncompressed HTML with an eight-second network timeout, at most three concurrent requests and twenty attempts per minute per worker. The response reports HTML form, sensitive field and link counts plus findings. The URL model itself is unchanged. The page status is `checked`, `limited` or `unavailable`. Incomplete checks can raise warnings but cannot produce a safe verdict.

Local clients can use the page check from localhost or loopback on ports 3000 and 3001. To disable it, set `PHISHGUARD_PAGE_CHECKS=0`. For deployed web clients configure `PHISHGUARD_PAGE_ORIGINS` with exact comma-separated origins and include them in your CORS configuration. Origin checks are not authentication. Before enabling public traffic, configure access control, per-client quotas and network egress restrictions at the hosting boundary. See the [OWASP SSRF prevention guidance](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html).

## Reading a result

Use `status` for the overall assessment. Possible values are `safe`, `inconclusive`, `suspicious` and `malicious`. The `prediction` field retains the original per-scanner labels for clear results and uses explicit labels for uncertain cases. The `model_prediction` and `confidence` fields refer to the binary classifier alone. Model scores are uncalibrated. The review score adds up to 70 points from the model plus 6, 20 or 45 for each low, medium or high contextual finding and caps the total at 100. It is a priority score. Context, limited inputs and mixed evidence can change the status. Review findings and limitations before acting.

## Rebuild models

```sh
python train/expand_text.py
python train/train.py
```

The first command regenerates the synthetic files. The second fits all three classifiers with seed 42, writes the model, vectorizer and report for each into `app/models`, and prints evaluation results. Run `python train/train.py email doc` to rebuild selected classifiers. Restart the service after replacing artifacts. The training data is excluded from the Docker image. See the [dataset notes](datasets/README.md) for data sources, licensing, evaluation and limitations.
