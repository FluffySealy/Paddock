# Paddock Race Day
A personal horse-racing information dashboard. The GitHub Pages frontend contains no provider credentials, no private data and no real wagering flow. The Cloudflare Worker backend authenticates the owner and proxies the live odds/form APIs. The current ChatGPT-hosted Paddock stays separate.

## Deploy (GitHub Pages + Cloudflare Worker)
- A private GitHub repository needs a GitHub plan supporting Pages from private source (Pro/Team/Enterprise). On GitHub Free, Pages requires a public repository. The output website is normally public even from a private repo.
- Make a Cloudflare Workers account on the free plan; create a D1 database named paddock. Copy wrangler.toml.example to wrangler.toml, supply the database ID and your exact HTTPS GitHub Pages origin (for example https://yourname.github.io, without the repository path).
- Set Worker secrets PADDOCK_ENCRYPTION_KEY (32 random bytes base64) and PADDOCK_ACCESS_TOKEN (unique random passphrase, at least 32 characters) with Wrangler secret put. Do not paste them into repository files, GitHub issues, or the public build. Do not reuse your GitHub password. Keep the token in your own password manager.
- Apply the SQL migrations in drizzle to D1, then deploy worker/standalone.js. The worker accepts only requests authenticated with the owner token and the configured Pages origin; it ignores any supplied upstream identity header. No provider key is sent to the frontend.
- Set the repository **variable** PADDOCK_API_URL to the Worker HTTPS origin. Enable Pages with GitHub Actions; trigger the Publish Paddock frontend workflow. The workflow refuses to deploy until an API URL is configured. The URL is public configuration, not a secret.
- Visit your Pages URL, unlock the API with your Paddock access passphrase, and use Settings to connect your own PropLine and FormFav keys. Both credentials are encrypted in your private database, never committed to GitHub. Free licensing is personal; do not share authenticated data or the passphrase.
- **GitHub Secrets deployment (recommended if you want everything managed in GitHub):** Set repository variable PADDOCK_D1_ID to the Cloudflare D1 database UUID. Add Actions secrets CLOUDFLARE_API_TOKEN (Workers Scripts Edit and D1 Edit scoped to your own account), CLOUDFLARE_ACCOUNT_ID, PADDOCK_ACCESS_TOKEN (random at least 32 characters), PADDOCK_ENCRYPTION_KEY (32 random bytes base64), PROPLINE_API_KEY and FORMFAV_API_KEY. Authorize the manual Deploy authenticated Paddock API workflow. It applies migrations and uploads the runtime secrets to Cloudflare using the official Wrangler action. The Pages workflow receives only the public backend URL. After deployment, unlock the Pages frontend and click Settings → Use deployed keys to verify and activate the keys. Never expose the access passphrase or data-provider credentials to the public frontend or repository. Rotating the encryption key invalidates existing encrypted connections; keep it stable.

## Checks
node scripts/test.mjs
node scripts/intelligence-test.mjs
node scripts/horace-test.mjs
node scripts/standalone-test.mjs
The app uses real pre-race quotes and provider form where available, labels absent and stale data, and calculates conditional returns only.
