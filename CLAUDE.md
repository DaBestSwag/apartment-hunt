# Apartment Hunt

Public apartment listings site. The original list is in `public/data/listings.csv`. New listings, listing edits, and bot finds are stored in Cloudflare KV. Static files are in `public/` and the Worker is in `src/worker.js`.

## Deploy

`/ship` deploys: after the push lands, run `npx.cmd wrangler deploy`, then check https://apartment-hunt.evanhaacke.workers.dev answers 200.

- Never commit `scratch-aerial/`.
- The daily bot scan (`scripts/BOT-SCAN.md`) writes to Cloudflare KV.
