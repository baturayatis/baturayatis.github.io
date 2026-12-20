# İzlerim API — Cloudflare Workers

Read-only TMDB and optional OMDb gateway, separate from GitHub Pages. The public
browser code never receives these secrets. The personal watchlist stays local.

## Deployment
1. Use a Cloudflare Workers Free account. No domain or DNS change is required.
2. Deploy worker.mjs using the provided wrangler.toml (Wrangler >=4.36), or create
   a Worker named izlerim-api and paste the module in its editor.
3. Add TMDB_TOKEN as an encrypted Secret in Settings > Variables and Secrets.
   Use the existing TMDB read-access token or v3 API key. Optionally add OMDB_KEY.
   Do NOT commit or paste secrets in source code.
4. Configure RATE_LIMITER using the supplied binding; without it the Worker has
   a less effective temporary per-isolate limit. CORS is not authentication:
   the endpoint is public and must be monitored for quota/abuse.
5. Check the Worker URL with ?service=health; verify tmdb:true. This only verifies
   credentials are configured, not that they are valid. Verify a live TMDB
   configuration request from the İzlerim site before enabling publicly.
6. Set PUBLIC_API_URL in film/film-api.mjs to the deployed HTTPS Worker URL.
   Increment the app/shell cache version if needed and deploy through GitHub Pages.
7. Test with a clean browser and no locally configured keys. Search partial and
   original names, inspect detail, providers, episode/season and calendar flows.

Only approved read-only API routes and query parameters are accepted. The
worker forwards only to fixed TMDB/OMDb hosts; there is no arbitrary URL proxy,
account action, or personal data sync. A service failure falls back to existing
local keys if available. Do not opt into the paid plan without approval.
