# Apartment Hunt — near MH Park

Personal dashboard for rentals near Maria Hernandez Park in Bushwick, Brooklyn.

## How data works
- **Listings** load from Cloudflare. Everyone with the site link can make shared edits. Use **+ Add listing** to paste a Zillow or StreetEasy link, review the details, and save to KV.
- **Photos and map coordinates** come from `public/data/extra.json` or the bot data. Listings without prebuilt coordinates are geocoded using Nominatim.
- **Listing edits, reviewed flags, adopted finds, board state, and places** sync through Cloudflare. View preferences stay on each device.

## Refresh photos
```
npm run enrich
npm run deploy
```
`enrich` reads the original list and the Cloudflare additions, fetches each Zillow page (about 1 per second), and merges the results into `public/data/extra.json` (failed listings keep their old entry). `deploy` publishes the Worker and static assets to [Apartment Hunt](https://apartment-hunt.evanhaacke.workers.dev).

## Local preview
```
npx.cmd wrangler dev --port 8799 --ip 127.0.0.1
```
