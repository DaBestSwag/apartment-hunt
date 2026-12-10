# Floor plan pass 2: anchored rebuild (brief for helpers)

Goal: rebuild `public/data/floorplans/<zpid>.json` for your assigned zpids with **higher, earned confidence**, by fitting the photos to real measurements. Read `scripts/FLOORPLAN-BRIEF.md` first: same JSON schema, same rules (write only your zpids' files, no git, validate JSON, no same-floor overlaps). Read the current file for each zpid too, since it holds pass-1 room ids, names and photo indices you can reuse.

## New inputs
- `public/data/anchors.json` → `[zpid]`:
  - `pluto` (NYC city lot data, feet): `bldgfront` (building width), `bldgdepth`, `lotfront`, `lotdepth`, `yardDepthFt`, `numfloors`, `unitsres`.
  - `zillow.description`.
  - `bigPhotos` (1536px versions, same order as extra.json photos). **Look at the big photos**, not the 768px ones.
- The sheet's notes (CSV link in the old brief), plus bed/bath counts.

## Method
1. **Outline from the lot data.**
   - Units per floor ≈ `unitsres / numfloors`, rounded.
   - Work out where the unit sits:
     - Its name: "R" = rear, "F" = front, "L"/"R" can also be left/right, "1" = ground floor, a Floor N address = level N.
     - The description, and photos: street-facing windows mean front, backyard door means rear.
   - Typical layouts:
     - Two units per floor: front/rear halves, each about `bldgdepth/2` deep. A ~4 ft hall/stair strip runs along one side.
     - One unit per floor: full floor-through, `bldgfront − ~3 ft` wide (stair hall), `bldgdepth − ~2 ft` deep.
   - Interior = exterior minus ~1 ft per outer wall. Rooms must tile this outline: room areas + halls ≈ unit area, within ±10%.
2. **Yard from the lot data.**
   - Backyard: `lotfront` wide × `yardDepthFt` deep, placed directly behind the building's rear wall in level-0 coordinates.
   - If the unit is a rear ground-floor unit, the yard touches it. Show the door if it's seen.
   - If the unit is a front unit or upstairs, still place the yard behind the building outline. Draw the full building rear wall with a `kind: "other"` "Rest of building" rectangle covering the gap, with `seen: false`, so the position is honest.
3. **Basement:** if the unit has one, use the same footprint as the unit above it (or the whole building if the description says full basement).
4. **Rooms:**
   - Assign each photo to a room. Size each room with **at least two independent references** from the photos: door 80×30–32 in, counters 36 in high and 25 in deep, queen bed 60×80 in, toilet ~28 in deep, radiators, outlets, tiles, window sizes.
   - Then snap the room to the outline. If the photo estimate and the outline disagree by more than 20%, trust the outline for total width and depth, and mention the conflict in `note`.
5. **Self-check before writing:**
   - The room count matches beds/baths.
   - The room total is ≈ unit area.
   - Every photo is assigned to a room or listed as unassigned in `note`.
   - Doors connect every room.
   - The yard sits behind the rear wall.

## Confidence (earned, write the reasons)
- Start at 0.15.
- +0.25 if the outline comes from PLUTO and the unit's position (front/rear/floor-through, which floor) is confirmed by photos or description.
- +0.1 if every bedroom and bathroom is photographed.
- +0.1 if most room sizes have 2+ references agreeing within 15%.
- +0.1 if room order/adjacency is visible through doorways in photos.
- −0.1 for heavy AI staging or a wide-angle lens that hides edges.
- Cap at 0.8.
- Add `"confidenceWhy": ["outline from city lot data (25×55 ft building, 2 units/floor, rear unit)", ...]` and `"anchors": { "bldg": "25×55", "lot": "25×100", "yard": "25×45" }`.

## Suspect lot data: don't use the lot numbers for these
- **466915621:** matched the corner lot at 187 Irving. Use the photos only, and say so.
- **2058236607:** lot is 581 m from the Zillow pin. Use the lot numbers only if the photos are consistent with a 25×40 ft building. Otherwise ignore them and say so.
- **2082455378:** a 7-floor, 27-unit building, not a row house. Use the 20 ft building front, and treat the unit as one of ~4 per floor.

## Report
Per zpid, one line each:
- old confidence → new confidence
- unit position
- outline used
- yard size
- the biggest remaining uncertainty

Delete your scratch photo folder when done.
