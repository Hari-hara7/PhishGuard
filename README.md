# PhishGuard

[![Next.js 15.5.31](https://img.shields.io/badge/Next.js-15.5.31-2563eb?style=flat-square)](phishguard/package.json)
[![Python 3.12](https://img.shields.io/badge/Python-3.12-2563eb?style=flat-square)](mlmodel/Dockerfile)
[![scikit-learn 1.7.1](https://img.shields.io/badge/scikit--learn-1.7.1-2563eb?style=flat-square)](mlmodel/requirements.txt)
[![Chrome Manifest V3](https://img.shields.io/badge/Chrome-Manifest_V3-2563eb?style=flat-square)](phishguard/extension-build/manifest.json)
[![License, all rights reserved](https://img.shields.io/badge/License-All_rights_reserved-475569?style=flat-square)](LICENSE)

PhishGuard checks links, emails, and documents for signs of phishing. Each result explains what the scanner found and what it couldn’t verify.

The [sample internship offer](test_documents/PHISHING_TEST_1.txt) gives the applicant 24 hours to pay a ₹2,999 registration fee and asks for bank details. The document scanner flags the payment request, the deadline, and a suspicious link. You can review all three without opening the link.

[Run locally](#run-locally) · [API reference](mlmodel/README.md#endpoints) · [Model evaluation](mlmodel/datasets/README.md#evaluation) · [Chrome extension](phishguard/README.md#checks-and-packaging)

## What you can check

| Input | What PhishGuard checks |
| --- | --- |
| URL | Check the hostname, path, and redirect parameters. You can also inspect the public page for misleading links and risky forms. |
| Batch of URLs | Paste up to 25 addresses or import a text file. Filter results, retry failed checks, or export a CSV that omits URL paths and queries. |
| Email | Paste the sender and message, or upload an `.eml` file up to 2 MB. With an email file, PhishGuard also compares the sender and reply addresses and checks attachment names. |
| Document | Upload a PDF, DOCX, or TXT file up to 10 MB. Review the extracted text and embedded links alongside the findings. |

The [Chrome extension](phishguard/README.md#checks-and-packaging) lets you send the current URL or a message from Gmail to the scanner.

## Run locally

You’ll need **Node.js 24** and **Python 3.12**. All three trained models are included. Open two terminals in the repository root.

### 1. Start the API

In the first terminal, create a virtual environment.

```sh
cd mlmodel
python -m venv .venv
```

Activate it with `.\.venv\Scripts\Activate.ps1` in PowerShell or `source .venv/bin/activate` on macOS and Linux. Then install the dependencies and start FastAPI.

```sh
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

The [health endpoint](http://127.0.0.1:8000/health) lists the loaded models. You can also try individual requests in the [interactive API docs](http://127.0.0.1:8000/docs).

### 2. Start the web app

In the second terminal, run the Next.js app.

```sh
cd phishguard
npm ci
npm run dev
```

Open [PhishGuard](http://localhost:3000). For a first scan, open the [document scanner](http://localhost:3000/doc/) and upload the sample offer above. Compare its findings with the [sample internship certificate](test_documents/LEGITIMATE_TEST_1.txt).

## When does PhishGuard visit a site?

By default, PhishGuard checks the address without visiting the site. Turn on **Check website content** to inspect a public HTTPS page. The site can log that request, so leave this off for private or one-time links.

If a site builds its forms with JavaScript, leave **Render JavaScript** on. PhishGuard can fetch scripts from the same site and run them in an isolated, offline browser. Pages that depend on a login or a live data feed may still be incomplete. See [browser setup and limits](mlmodel/README.md#optional-website-inspection).

## Reading a result

The risk score helps you decide what to review first. A score of 80 doesn’t mean an 80% chance of phishing. Check the findings and scan limits before acting. For example, PhishGuard can flag a suspicious attachment name, but it doesn’t open the attachment or read text inside images.

The [model reports](http://localhost:3000/models/) show false alarms and missed cases for each classifier. The [dataset notes](mlmodel/datasets/README.md) explain where the examples came from and how they were split for testing.

## Accounts and privacy

You can scan without signing in. The app sends scan inputs to the configured FastAPI service. New history entries leave out URL queries, email bodies, and document contents. Signed-in users can pause history or change sync preferences in [Settings](http://localhost:3000/settings/).

For development, see [Firebase setup](phishguard/FIREBASE_SETUP.md), [web app tests and builds](phishguard/README.md#checks-and-packaging), and [model training](mlmodel/README.md#rebuild-models).

## License

Copyright 2025 Hariharanath. All rights reserved. See [LICENSE](LICENSE) for the terms and contact details.
