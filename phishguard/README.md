# PhishGuard web app

Run `npm ci` and `npm run dev` in this directory. The app and Chrome extension use [localhost on port 3000](http://localhost:3000).

## Scan service

Run the Python API from `../mlmodel` with its dependencies installed. Use scikit-learn 1.7.1 to match the bundled models.

```sh
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Set `NEXT_PUBLIC_SCAN_API_URL` to the service origin before building for another environment. For Docker, pass it as a build argument. Use the [API guide](../mlmodel/README.md) for single and batch URLs, email text, EML files, document scans and model reports. The combined scanner uses local pattern checks.

## Accounts and data

The app uses Firebase Authentication and Firestore. Configure the Google and anonymous sign-in providers and the app’s authorized domains. Review and deploy `firestore.rules` with the app. Keep the administrator UID in `lib/navigation.ts` and the rules in sync. Reports and discussions are visible to signed-in members. The extension can read explicitly published blocklist domains.

To test locally, start Firebase Auth and Firestore emulators for the `demo-phishguard` project on ports 9099 and 8080. Set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` for the test server only. Omit it from production builds.

New history records omit URL queries, fragments, message bodies and document contents. Existing records are left intact. The dashboard excludes legacy entries from scan statistics. Local history keeps the last ten entries per tool. Signed-in users can pause history and control sync in Settings.

## Checks and packaging

- `npm run typecheck` checks TypeScript.
- `npm run lint` checks the app with ESLint.
- `npm test` exercises input, response and preference handling with Node 22.6 or later.
- `npm run build` exports the static site to `out/`. Use `npm start` to serve the export on port 3000 or `npm start -- --listen 3001` to run alongside the development server. Static hosting providers should use `phishguard` as the project root and `out` as the output directory.
- Run `python scripts/package_extension.py` after editing the extension and before building the site. This refreshes both ZIP files using the current manifest and runtime assets.

Load the extracted folder containing `manifest.json` through Chrome’s **Load unpacked** action. The optional Gemini integration uses Chrome session storage. Never embed a provider key in the extension bundle.
