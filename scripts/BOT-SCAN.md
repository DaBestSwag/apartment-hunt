# Daily bot scan (4pm)

Finds new Zillow rentals that match Evan's filters, judges the yard from each listing's **own** text and photos, and puts the Yes/Maybe ones on the site's map as square pins. Run from `C:\Users\Owner\apartment-hunt`.

## Where things live

| What | Where |
|---|---|
| Site's bot finds (square pins) | Cloudflare KV key `bot` (namespace binding `STATE`), served at `https://apartment-hunt.evanhaacke.workers.dev/api/bot` |
| Floor plan per find | KV key `fp:<zpid>`, served at `/api/fp/<zpid>` |
| Every listing already judged (incl. No) | KV key `bot.seen`: `{ "<zpid>": { "v": "Yes|Maybe|No", "d": "YYYY-MM-DD" } }` |
| Evan's synced edits | `https://apartment-hunt.evanhaacke.workers.dev/api/state` → `data.edits["<zpid>"].mine === true` means "Add to my list" was clicked |
| Sheet | Google Sheet `1JYf_h9FctLEDIurvHLJf-v7VQvKTgfW0L7_O4roSfXk`: tab **Me** (Evan's list) and tab **Bot Added** |

Sheet columns, both tabs: `Link | Address | Price | Rooms | Bathroom | mi - MH | Yard | Basement | Notes`, and Bot Added also has J `Why (Maybe / changed)`. Price like `$3,299/mo`, Yard/Basement exactly `Yes` / `Maybe` / `No`.

KV commands (wrangler is already logged in on this PC; nothing needs a key):
```
npx.cmd wrangler kv key get bot --binding STATE --remote
npx.cmd wrangler kv key get bot.seen --binding STATE --remote
npx.cmd wrangler kv key put bot --path <file.json> --binding STATE --remote
npx.cmd wrangler kv key put bot.seen --path <file.json> --binding STATE --remote
```
A missing key prints "Value not found": treat it as `[]` / `{}`. Write JSON files to the scratchpad, never into the repo.

`bot` entry shape (the site reads exactly these):
```
{ "zpid": "466867575", "link": "https://www.zillow.com/homedetails/466867575_zpid/", "address": "294 Harman St #1RREAR, Brooklyn, NY 11237",
  "price": 3299, "beds": 2, "baths": 1, "mi": 0.41, "yard": "Yes", "basement": "No",
  "why": "Listing says: \"shared courtyard\"", "lat": 40.69, "lng": -73.91, "photos": ["<32-hex hash>", ...], "added": "2026-12-10" }
```

## Filters (Evan's)

Rentals only, 2+ bedrooms, up to $4,600/month, within about 1.5 walking miles of Maria Hernandez Park (Bushwick). Zillow's own yard filter stays **off** (it misses yards agents didn't tag). Building cards (several units on one card) are not added; list them in the report.

## Steps

1. **Read state.** Get KV `bot`, `bot.seen`, `/api/state`; read both sheet tabs (A:J).
2. **Skip dismissed finds:** `edits[zpid].dismissed === true` means Evan hid it; never move it, and drop it from KV `bot`.
3. **Move "Add to my list" picks into the sheet.** For each zpid where `edits[zpid].mine === true` and the zpid is not already in the **Me** tab: append a row to **Me** (Notes = the Bot Added Notes/Why, prefixed `From bot scan:`), delete its row from **Bot Added** (bottom-up if several). **Keep** its KV `bot` entry and `fp:<zpid>`: the site uses them for that listing's photos, map position and floor plan. The site already shows it as Evan's; this just makes the sheet match. Never touch other Me rows.
4. **Search.** Open a Zillow page in a browser (chrome-devtools first; if its browser is locked by another session, use claude-in-chrome in a new tab). Set `window.__skip = new Set([...])` to every zpid in the Me tab, every zpid in KV `bot.seen`, and every zpid already in KV `bot`. Do NOT skip Bot Added zpids (Yes/Maybe rows) that are missing from KV `bot`: they need coordinates and photos backfilled (the first run backfills the ~48 rows from the first scan). Bot Added rows with a building link (`/b/...`, no zpid) can't be pins; leave them in the sheet. Then paste `scripts/bot-scan.js` with the JavaScript tool and poll `window.__scan.status` until `done`. If `errors` say blocked/CAPTCHA, stop, report it, and change nothing.
   - **StreetEasy search (second source, after the Zillow search).** StreetEasy can filter on "private outdoor space", which Zillow can't.
     - For each of `bushwick`, `bedford-stuyvesant`, `ridgewood`, `east-williamsburg`: open `https://streeteasy.com/for-rent/<area>/price:-4600%7Cbeds%3E=2%7Camenities:private_outdoor_space` in a browser tab. More pages: add `?page=2`, `?page=3`… until a page has no listings (14 per page). Wait 4 seconds per page.
     - A listing = a link whose path is `/building/<slug>/<unit>` (ignore bare `/building/<slug>` links, they are ads and footers). Read each card's address, price, beds.
     - Skip any whose address + unit is already in the Me tab, Bot Added, or KV `bot` (compare number, street name and unit, ignoring case and punctuation).
     - For the rest, find the same address in today's Zillow results (or search Zillow for the address) to get its zpid, then judge it in step 5 like any other item even if `bot.seen` says `No`: StreetEasy's tag is new evidence. Its `why` starts `StreetEasy says: "Private outdoor space, …"`.
     - No Zillow match → don't add it (the site is keyed by zpid). List it in the report as "StreetEasy only: <address>, <price>, <StreetEasy link>".
     - Drop anything outside the 1.5 mile limit, same as Zillow finds.
     - Same StreetEasy rules as below: real page loads only, never `fetch()`, stop on a CAPTCHA and say so.
5. **Judge each new item** (`window.__scan.items`), cheapest first:
   - Text: does `desc` mention a backyard, yard, garden, patio, courtyard or private outdoor space?
   - Photos: look at the listing's own `photos` only (render a contact sheet in the tab with `https://photos.zillowstatic.com/fp/<hash>-cc_ft_384.webp`, about 12 per screen, and take a screenshot). Never use photos scraped from elsewhere on the page.
   - Verdict: **Yes** = a yard/patio/garden this unit can use (ground floor, duplex, or the text says private or shared yard). **Maybe** = outdoor space seen but access unclear (upper floor, roof-only text is **No**). **No** = nothing. **Shared yard: never say "shared" without the reason.** If the listing says the yard is shared, `why` and the sheet's Notes must carry the listing's exact words (`Listing says: "access to shared big yard (only 3 units)"`). If no listing text says it and it is your guess, write that it is a guess and what from (`Shared is my guess: photo 6 shows one yard behind a 3-unit building; the listing text doesn't say`). Write `why` as a short quote or photo note, e.g. `Photo 8 shows a fenced yard` or `Listing says: "private backyard"`.
   - **StreetEasy second look, for every Yes/Maybe (and any No whose text hints at outdoor space).** StreetEasy carries the same photos as Zillow, but its listing page has a field Zillow lacks that says outright whether outdoor space is private or shared.
     - Open `https://streeteasy.com/building/<number>-<street>-<street|avenue|place>-brooklyn` (Ridgewood: `-ridgewood`, then `-queens`) in the browser, follow the unit's link, wait 3 seconds, and read the text between "Home features" and "About the building". Click "Show full description" first and read that too.
     - "Private outdoor space" (often with Garden / Terrace / Patio) → Yard `Yes`, private. "Shared outdoor space" (Courtyard, Roof deck, Garden) → shared; a roof deck alone is still `No`. Nothing listed → keep the Zillow verdict.
     - Put it in `why` and the sheet's Notes after the Zillow reason: `StreetEasy says: "Private outdoor space, Garden"`. If Zillow and StreetEasy disagree, verdict `Maybe` and both quotes.
     - Real page loads only, one at a time. Never `fetch()` StreetEasy from a script (it answers 403). On a CAPTCHA or "Press & Hold" page: stop the StreetEasy part, keep the Zillow verdicts, and say so in the report. No StreetEasy page for the address is normal; skip it.
   - Basement: `Yes` only if text or photos show one; otherwise `No`.
   - Backfilled Bot Added rows keep the sheet's Yard/Basement/Why; only add lat, lng, photos.
6. **Write.**
   - KV `bot`: existing entries + new Yes/Maybe entries + backfilled ones. Drop an entry whose zpid is no longer in today's search results **only if** the search returned at least 100 listings (otherwise the search may have been cut short). Never drop an entry whose zpid is in the **Me** tab (step 3 keeps those for photos and floor plan; they are skipped by the search on purpose).
   - KV `bot.seen`: add every judged zpid with its verdict.
   - Sheet **Bot Added**: append new Yes/Maybe rows in the same format (mi as a number with two decimals, Notes starts `BOT ADDED <date> |`).
7. **Floor plans: every find gets one, no exceptions.** For each zpid in KV `bot` with no KV `fp:<zpid>` yet (`npx.cmd wrangler kv key get fp:<zpid> --binding STATE --remote` says "Value not found"):
   - Run `node scripts/anchors.mjs --bot <scratch>/bot-anchors.json` for city lot data (PLUTO) and 1536px photo URLs.
   - Build the plan exactly as `scripts/FLOORPLAN-BRIEF.md` + `scripts/FLOORPLAN-BRIEF-v2.md` describe (look at every photo, earned confidence, `confidenceWhy`). Photo indexes refer to that entry's `photos` array in KV `bot`. A drawn floor plan among the photos → `{"zpid","source":"listing","photoIndex":N}`. Thin evidence still gets a low-confidence plan, never none.
   - Check it renders with `renderPlan` from `public/floorplan.js`, then `npx.cmd wrangler kv key put fp:<zpid> --path <file> --binding STATE --remote`. The site reads it at `/api/fp/<zpid>`; no deploy.
   - Many new finds: split them across helpers (about 6 each), output to the scratchpad only.
8. **Check.** `curl https://apartment-hunt.evanhaacke.workers.dev/api/bot` returns the new count. Close every browser tab you opened.
9. **Report** with a phone notification (one line, under 200 characters): new finds by verdict, how many moved to Evan's list, anything blocked. If nothing new, say so.

## Rules

- No git commits, pushes or deploys: everything goes through KV and the sheet, so the site updates without a deploy.
- Never delete Me tab rows. Never write `state` / `state.prev` KV keys (those are Evan's synced edits).
- No paid Anthropic API calls; judge photos yourself.
- Don't open listings in Evan's logged-in Zillow account beyond reading public pages.
