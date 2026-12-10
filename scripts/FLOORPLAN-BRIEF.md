# Floor plan sweep: brief for helpers

Goal: for each listing (Zillow zpid) you're given, produce `public/data/floorplans/<zpid>.json` in C:\Users\Owner\apartment-hunt.

## Steps per listing
1. Photo hashes are in `public/data/extra.json` → `[zpid].photos` (in order, index 0 = first). Image URL: `https://photos.zillowstatic.com/fp/<hash>-cc_ft_768.webp`.
   Download each to a scratch folder of your own (e.g. your temp/scratchpad dir, `fp-<zpid>/<index>.webp`) with curl/PowerShell, then **look at every photo with the Read tool**. Don't skip photos.
2. **Does the listing already include a floor plan image?** (a drawn plan/blueprint/diagram among the photos). If yes → write `{ "zpid", "source": "listing", "photoIndex": <index> }` and stop for that listing.
3. Otherwise, **build an estimated plan from the photos**, the way Shot Planner does it (read `C:\Users\Owner\shot-planner\src\lib\photoRooms\prompt.ts` once for its method). Key ideas:
   - Identify each distinct room/space shown (photos of the same room from different angles = one room). Include yard/patio (outdoor) and basement if shown.
   - Estimate sizes from known references: interior door ≈ 80 in tall × 30–32 in wide, kitchen counter 36 in high / 25 in deep, standard bed (queen 60×80 in), toilet ~28 in deep, floor tiles, radiator, outlets ~12 in above floor.
   - Infer adjacency from what's visible through doorways / continuous floors / matching walls. Typical Brooklyn railroad / floor-through layouts are long and narrow (~18–22 ft wide buildings).
   - Also use the listing's bed/bath count (in the sheet: `https://docs.google.com/spreadsheets/d/e/2PACX-1vS0bCbNHwNL_ahOEH1tlMmiJ5dE4_KgdLTGcgEqFV-K-hCmipzRMgFnuUY0jAAuXpb-HKH22wOUP5Lu/pub?gid=1976365824&single=true&output=csv`, match by `<zpid>_zpid` in the Link column) so the plan has the right number of bedrooms/bathrooms even if a room wasn't photographed (mark those `"seen": false`).
4. Write JSON (feet, axis-aligned rectangles, origin top-left, x → right, y → down; rooms on the same floor must not overlap and should share walls where they connect):

```json
{
  "zpid": "123",
  "source": "ai",
  "confidence": 0.45,
  "note": "One line: biggest uncertainty, e.g. 'Bedroom 2 not photographed; size guessed'",
  "floors": [
    { "level": 0, "label": "Apartment",
      "rooms": [
        { "name": "Living room", "kind": "living", "x": 0, "y": 0, "w": 14, "d": 12, "seen": true, "photos": [0, 3] },
        { "name": "Kitchen", "kind": "kitchen", "x": 14, "y": 0, "w": 8, "d": 10, "seen": true, "photos": [4] }
      ],
      "doors":   [ { "x": 14, "y": 5, "len": 3, "dir": "v" } ],
      "windows": [ { "x": 2, "y": 0, "len": 4, "dir": "h" } ]
    },
    { "level": -1, "label": "Basement", "rooms": [ ... ], "doors": [], "windows": [] }
  ],
  "outdoor": [ { "name": "Backyard", "kind": "yard", "x": 0, "y": 30, "w": 20, "d": 18, "seen": true, "photos": [9] } ]
}
```
   - `kind`: living | bedroom | kitchen | bath | dining | hall | closet | laundry | basement | yard | patio | other.
   - `outdoor` uses the level-0 coordinate system (place the yard behind the unit, touching the wall it opens from).
   - doors/windows: a segment on a wall; `dir` "h" = along a horizontal wall (x..x+len at y), "v" = along a vertical wall (y..y+len at x).
   - `photos`: indices of photos showing that room (used later to link plan ↔ photos).
   - Be honest: `confidence` 0.2–0.4 is normal for photo-only guesses; never claim more than 0.7.

## Rules
- Write ONLY `public/data/floorplans/<zpid>.json` for your assigned zpids. Don't touch any other project file. No git commands.
- Validate each file parses (`node -e "JSON.parse(require('fs').readFileSync(f))"`) and that same-floor rooms don't overlap.
- Delete your scratch photo folder when done.
- Report: per zpid → source (listing/ai), room count, confidence, one-line note. Plus any listing you couldn't do and why.
