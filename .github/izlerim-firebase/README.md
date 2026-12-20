# İzlerim bulut kütüphanesi

Firebase project: izlerim-35e0a. Spark (no-cost), Firestore Standard, europe-west3 (Frankfurt), Google Authentication. Analytics and paid backups are disabled. GitHub Pages remains the app host; the existing Cloudflare Worker remains the TMDB proxy.

- Authorized domain: baturayatis.github.io. When moving to a custom domain, authorize the new domain in Firebase Authentication settings and update the TMDB Worker origin allowlist.
- Deploy `firestore.rules` to the default Firestore database before exposing the client.
- The public Firebase web config is not an admin credential. Never expose a service-account key or OAuth client secret.
- Guest lists remain in localStorage; explicit account import merges existing records without deleting the original guest copy. Signed-in accounts use separate local keys and per-entry cloud documents in `users/{uid}/library/{entryId}`.
- Updates are queued locally and committed with transactions; independently edited fields/episodes merge, explicit deletions produce tombstones, and a cloud sync status indicates pending writes. Same-field simultaneous edits resolve by commit order. A device must reconnect and confirm sync before its browser data is cleared.
- Rules simulator verified unauthenticated and different UID reads denied, same UID read allowed. Automated sync tests use a fake SDK; live sign-in should be tested separately.
- On Spark, Firestore has limited daily operations/storage; if quotas are exceeded the app retains pending writes and reports a sync problem. Do not add a billing account without the owner's explicit approval.
