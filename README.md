# Apartment Hunt — near MH Park

Personal dashboard for saved Zillow rentals near Maria Hernandez Park (Bushwick, Brooklyn). Static site in `public/`, with three views: List, Board, Map.

## How data works
- **Listings** come live from the published Google Sheet on every page load. Edit the sheet and the site updates automatically (Google caches the published CSV for up to about 5 minutes). Use the "+ Add listing" button to open the sheet.
- **Photos and map coordinates** come from `public/data/extra.json`, built ahead of time from Zillow. Listings newer than the last build show a "No photos" placeholder and are geocoded in the browser (Nominatim, cached in localStorage).
- **Board status and card order** are saved in your browser (localStorage) only.

## Refresh photos
```
npm run enrich
npm run deploy
```
`enrich` reads the sheet, fetches each Zillow page (about 1 per second), and merges the results into `public/data/extra.json` (failed listings keep their old entry). `deploy` publishes `public/` to Cloudflare (Worker `apartment-hunt`, static assets via `wrangler.jsonc`): https://apartment-hunt.evanhaacke.workers.dev

## Local preview
```
npx serve public -l 4321
```
