# Apartment Hunt

Public site from the "Me" tab of the Zillow Saves sheet. Static files in `public/`, Cloudflare Worker in `src/worker.js`.

## Deploy

`/ship` deploys: after the push lands, run `npx.cmd wrangler deploy`, then check https://apartment-hunt.evanhaacke.workers.dev answers 200.

- Never commit `scratch-aerial/`.
- The daily bot scan (`scripts/BOT-SCAN.md`) writes to Cloudflare KV and the sheet only; it never deploys.
