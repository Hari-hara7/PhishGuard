# Account settings and Firestore

The web app uses Firebase Authentication and Firestore. The Python scan API runs separately. A working scan endpoint does not verify account access.

## Storage

- Each signed-in user can access their own `users/{uid}/settings/preferences` document. Access to a parent document does not extend to its [subcollections](https://firebase.google.com/docs/firestore/security/rules-structure#hierarchical_data).
- If older rules deny the settings document while allowing the owner to access `users/{uid}`, the app merges a `phishguardPreferences` field into the owner's document. Other profile fields are preserved. The dedicated settings document takes priority when present.
- The two history collections are `users/{uid}/scans` and `users/{uid}/email_scans`. The client checks both history and private scanning preferences before recording results. Document history stays on the device.
- When account preferences are unreachable, the editor uses the current user's browser settings with cloud sync disabled. If no preferences were saved here, history starts paused. A device-only edit stays in this browser until the user selects **Load account settings**. Loading account settings replaces device choices without uploading them.

## Configuration

1. Enable the intended sign-in providers and authorize the web app domain in the Firebase console. Check that the project in `lib/firebase.ts` matches the database.
2. Compare the active rules with `firestore.rules`. Keep owner checks on user data and the explicit rule for `settings/preferences`. Preserve any unrelated production rules.
3. Test against the Auth and Firestore emulators on ports 9099 and 8080 with `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` and project `demo-phishguard`. Leave this flag unset for production.
4. After reviewing changes, an authorized project maintainer can publish the rules with `firebase deploy --only firestore:rules --project phisquard` from this directory. This replaces the active rules for the default database.

## Verification

Sign in, change Compact layout, save and reload Settings. Enable scan history, scan a test URL and check its history after reloading. Enable Private scanning and confirm another scan adds no record. Switch accounts and verify the second account has its own settings and history.