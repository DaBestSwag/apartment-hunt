// 14H Buy tab: puts Marketplace search results into the live list of finds (KV "buy.finds"). How a run works: scripts/BUY-SCAN.md
//   node scripts/buy-finds.mjs known              item numbers already saved, by search (so a run only photographs new ones)
//   node scripts/buy-finds.mjs check [n]          the n saved listings whose page was looked at longest ago
//   node scripts/buy-finds.mjs merge <file.json>  adds and updates, uploads the photo sheets, writes .buy-finds.json, prints the save command. --dry uploads nothing
// The file: { searches: [{ cat, jpg, cols, rows, from, items: ["<item number>|$price~title~town", ...] }], seen: [numbers], saved: [every number on Evan's Facebook saved page], pages: [{ no, w, d, a, lat, lng, gone }] }
//   items are in photo order (left to right, top to bottom); several searches can share one jpg (the same file counts once towards the 40 photos a day), `from` = the place of a search's first photo in it; pages = listing pages that were opened.
import fs from 'node:fs';

const SITE = process.env.BUY_SITE || 'https://apartment-hunt.evanhaacke.workers.dev', OUT = '.buy-finds.json', HOME = [40.707, -73.933];
const [cmd, arg] = process.argv.slice(2), dry = process.argv.includes('--dry'), now = Date.now();

/* search name -> [group on the site, titles to skip, titles that must match] */
const RULES = {
  sectional: ['sectional', /outdoor|patio|coffee table|pillow|cover|dog|pet/i], outsectional: ['outdoor'], outsofa: ['outdoor'],
  coffee: ['coffee', /dining|side table|end table$|console|lamp|^table$/i], outcoffee: ['outcoffee', /high top|hight top|dining|chairs/i], plasticside: ['outcoffee', /dining|lamp|chairs|nightstand|bedside|folding table/i, /plastic|outdoor|patio|resin|adirondack|wicker/i],
  console: ['console', /tv|media|bicycle|litter|nightstand|bench|desk only|shoe/i], kitchencart: ['kitchencart', /bar ?cart|barcart|grocery|shopping|laundry|serving|tier|utility cart|organizer|coffee cart|storage cart|cabinet|stools|chairs/i],
  steeltable: ['kitchencart', /shel(f|ves|ving)(?!.*table)|\bpan\b|hook|drawer for|steam|refrig|freezer|ice bin|mixer|warmer|sink|bins|cutting|knock|bedside|coffee table|chair|wall|camp|bench|side table|sneeze|cold prep|sandwich|caf[eé]|bar table|drop/i, /table|cart|island|counter|station|prep/i],
  foldtable: ['foldtable', /\brent\b|desk|tray|picnic|dining|chair|kids|mahjong|game|bistro|lap |dj |cocktail|stage|round|circle|ice table|drop leaf|side table|stainless|coffee|knoll|wooden|gateleg|vintage/i],
  dintable: ['dintable', /coffee|side table|console|pool|chairs? only|cloth|runner|lamp|conference/i], dinchair: ['dinchair', /table|high chair|office|gaming|rocking|cushion|cover|armchairs/i],
  desk: ['desk', /chair|lamp|mat\b|organizer|reception|standing desk converter|riser/i], foldchair: ['foldchair', /table|camp|lounge|zero gravity|beach|rocking|rent/i],
  queenbed: ['queenbed', /\b(twin|full|king|cal|crib|bunk|sofa|sheet|sheets|comforter|picture|photo|dog)\b/i], dresser: ['dresser', /night ?stand|ice chest|chest of toys|tool|knob|doll|jewel/i], wallshelf: ['wallshelf', /book ?case|stainless|garage|shoe/i],
  tv65: ['tv65', /stand|mount|console|remote|box only|broken|cracked|parts|unit|cabinet|table/i, /6[0-9]|7[0-5]/], foosball: ['foosball', /cleat|jersey|shoes|helmet|card/i, /foos|football table|soccer table|game table/i], hoop: ['hoop', /shoes|jersey|laundry|earring|mini|toddler|little ti[ck]|door|arcade|pop-a-shot|hula|chair|ottoman|ball net|\bnet\b(?!.*hoop)/i, /hoop|basketball (goal|stand|system)/i],
  arcade: ['arcade', /pac[- ]?man|galaga|asteroid|centipede|space invaders|pong|counter[- ]?(cade|top)|mini\b|\bicade|artwork|art kit|marquees?$|mariques|kickplate|side panels|(?<!with |w\/ ?|\+ ?|& ?)\bstools?$|stick(?!er)|controller|game card|gamestation|led light|pool table|pedestal|made to order|nintendo switch|\bnes\b|stolen|builds|modding|console/i, /arcade|multicade|street fighter|mortal kombat|nba jam|tekken|marvel|turtles|simpsons|x-?men/i],
  arcade1up: ['arcade', /pac[- ]?man|galaga|asteroid|centipede|space invaders|pong|counter[- ]?(cade|top)|mini\b|artwork|art kit|marquees?$|mariques|side panels|(?<!with |w\/ ?|\+ ?|& ?)\bstools?$|stick(?!er)|controller|game card|gamestation|led light|pool table|pedestal|made to order|stolen|builds|modding|console/i, /arcade|1 ?up/i],
  grill: ['grill', /cover|griddle|charcoal|indoor|electric|tank|tool|george|utensil/i], firepit: ['firepit', /place|extingu|wood$|stick|tv|alarm|table ?top|works|cover|screen/i, /pit|bonfire|fire table|fire bowl|solo stove|chiminea/i], cooler: ['cooler', /\brent\b|wine|laptop|cpu|air cooler|water cooler|swamp|evaporative|fan|beverage cooler|bag|backpack|mug|tumbler/i],
  minifridge: ['minifridge', /wine|beauty|skin ?care|minecraft|\b[1-9]\d?\s?l\b|portable|car ref|12v|cabinet|merchandiser|display|shelf|vintage|beverage|built-in|turbo|drink ref|fireball|commercial/i], microwave: ['microwave', /stand|cart|shelf|over the range|over-the-range|cabinet|rack/i], airfryer: ['airfryer', /liner|accessor/i],
  dishwasher: ['dishwasher', /rack|panel|dish soap/i, /counter|portable|compact|mini|table ?top/i], projector: ['projector', /screen|mount|stand|slide|headlight|star|galaxy|night light|overhead/i], screen: ['screen', /monitor|room|sunscreen|privacy|tv|window|door|phone|ipad|laptop|divider/i, /project/i],
  partyspeaker: ['partyspeaker', /stand|bookshelf|car |headphone|soundbar/i, /party|speaker/i], induction: ['induction', /pan\b|pans|gas range|cookware|pot /i], floorlamp: ['floorlamp', /table lamp|desk lamp|night|heat|ceiling|salt|shade|mushroom/i, /lamp|light/i], sconce: ['sconce', /candle|table|floor/i],
  hamper: ['hamper', /detergent|bag only|machine|washer|gift|laundry cent/i, /hamper|laundry|basket|sorter/i], dishrack: ['dishrack', /shoe|washer|wine|dishes|coat|garment|cloth|food warm/i, /dish|drain|dry|sink/i], trashcan: ['trashcan', /storage bin|bag|recycl.*truck|litter/i, /trash|garbage|waste|simplehuman/i], spicerack: ['spicerack', /girls/i, /rack|organi|shel|cabinet|carousel|spinning|rotat/i], panrack: ['panrack', /plant|flower|instant|shoe|coat|spice|dish|garment|cloth|equipment|amp|pants?\b|towel|wine|bike|ceramic pot/i, /\bpots?\b|\bpans?\b|cookware|utensil/i],
};
/* When Facebook runs out of real results it fills the page with unrelated things. Groups without a "must match" above need one of these words in the title. */
const MUST = {
  sectional: /sectional|couch|sofa|l[- ]?shape|love ?seat|chaise|seater|modular/i, coffee: /coffee|table/i, outcoffee: /table|storage/i, console: /table|console|entry/i, kitchencart: /island|cart|table|counter|butcher|station|trolley/i, foldtable: /table/i, dintable: /table|dining/i,
  dinchair: /chair|stool|seat/i, desk: /desk|table|workstation/i, foldchair: /chair/i, queenbed: /bed|queen|frame|headboard/i, dresser: /dresser|drawer|chest|bureau|armoire/i, wallshelf: /shel|ledge/i, tv65: /tv|tele|samsung|\blg\b|sony|tcl|hisense|vizio|roku|[oq]led/i, grill: /grill|bbq|barbe|weber|broil/i,
  cooler: /cooler|yeti|ice ?chest|igloo|coleman|rtic/i, minifridge: /fridge|refrig|freezer|mini ?bar/i, microwave: /microwave/i, airfryer: /fry/i, projector: /project|short throw/i, induction: /induction|cook ?top|burner|stove|hot ?plate/i, floorlamp: /lamp|light/i, sconce: /sconce|wall[- ](light|lamp)|light fixture/i,
};
const SKIP = /\b(iso|wanted|looking for|sold|for rent|rental)\b/i;
/* Sizes sellers put in the title: "48 x 24", 84", 8 ft. Only where a number like that is the size of the thing. */
const NO_SIZE = new Set(['dinchair', 'foldchair', 'minifridge', 'microwave', 'airfryer', 'cooler', 'dishwasher', 'projector', 'partyspeaker', 'induction', 'floorlamp', 'sconce', 'hamper', 'trashcan', 'spicerack', 'queenbed', 'hoop', 'arcade']); // arcade: "60 in 1" is a number of games
export function sizeOf(title, group) {
  if (NO_SIZE.has(group)) return {};
  const t = String(title).replace(/[”″“]|''/g, '"'), num = (x) => +x, one = t.match(/(\d{2,3}(?:\.\d+)?)\s*-?\s*(?:"|in\b|inch)/i);
  if (group === 'tv65') { const m = t.match(/\b(6\d|7[0-5])\b/); return m ? { w: Math.round(m[1] * 0.8716) } : {}; } // width of a 16:9 screen
  if (group === 'screen') { const m = t.match(/\b(\d{2,3})\b/); return m && m[1] >= 60 && m[1] <= 200 ? { w: Math.round(m[1] * 0.8716) } : {}; }
  const two = t.match(/(\d{2,3}(?:\.\d+)?)\s*(?:"|in(?:ch(?:es)?)?\b)?\s*[WLD]?\s*(?:x|×|by|\/|\*)\s*(\d{2,3}(?:\.\d+)?)/i);
  if (two && num(two[1]) >= 10 && num(two[1]) <= 160 && num(two[2]) >= 10 && num(two[2]) <= 120) return { w: Math.max(num(two[1]), num(two[2])), d: Math.min(num(two[1]), num(two[2])) };
  if (one && num(one[1]) >= 12 && num(one[1]) <= 160) return { w: num(one[1]) };
  const f = t.match(/\b(\d{1,2}(?:\.\d)?)\s*-?\s*(?:ft|foot|feet)\b/i); if (f && f[1] >= 2 && f[1] <= 12) return { w: num(f[1]) * 12 };
  return {};
}
/* A listing Evan saved on Facebook comes without a search, so its title has to say what it is. Order matters; a word a group's own rules are too loose about is asked for here. */
const SAVED = [['outsectional'], ['arcade'], ['foosball'], ['hoop'], ['firepit'], ['grill'], ['cooler'], ['minifridge'], ['microwave'], ['airfryer'], ['dishwasher', /dish/i], ['induction', /induction|cook ?top|hot ?plate/i], ['screen', /projector screen/i], ['projector'], ['partyspeaker', /party/i], ['outcoffee', /(?=.*(?:outdoor|patio))(?=.*table)/i], ['plasticside'], ['coffee', /coffee/i], ['console', /console|entry/i], ['kitchencart', /island|\bcart\b|butcher(?!.*(?:holder|knife))/i], ['steeltable', /steel/i],
  ['foldchair', /fold/i], ['foldtable', /fold|plastic/i], ['dinchair', /dining|kitchen/i], ['dintable', /dining|kitchen/i], ['desk', /desk|workstation/i], ['queenbed', /queen/i], ['dresser'], ['wallshelf', /wall|float/i], ['floorlamp', /floor ?(lamp|light)|standing lamp/i], ['sconce'], ['hamper', /hamper|laundry/i], ['dishrack', /dish/i], ['trashcan'], ['spicerack', /spice/i], ['panrack', /rack/i]];
/* He also saves vans and film gear for work. The site is public and about the apartment, so those stay out. */
const NOT_HOME = /\b(van|vans|transit|sprinter|promaster|freightliner|e250|lift ?gate|tommy|passenger|generator|predator|ecoflow|power station|scooter|apple watch|air ?pods?|wf 1000\w*|headphones|shopify|mac mini|western digital|stanley powerit|camera|lens|lenses|cine|cinema lenses|primes?|panchro|zeiss|lomo|leica|arri|sigma|sony gm|nisi|dzofilm|7artisans|blackmagic|davinci|steadicam|steadimate|ready rig|smallhd|teradek|tilta|smallrig|small rig|nucleus|matte ?box|aputure|godox|nanlight|astera|fresnel|solarspot|mole richardson|c[- ]?stands?|avenger|matthews|butterfly|pipe clamps|duvetyne|scrim|stingers|rags|pelican|nanuk|o.?connor|hand truck|studio share|space for rent|\d+mah|soulcycle)\b/i;
export function place(cat, title) { // the group a found title belongs in, or '' to leave it out
  if (cat === 'saved') { if (NOT_HOME.test(title) || SKIP.test(title)) return ''; if (/\b[6-8]\d\b/.test(title) && /\btv\b|qled|oled|\bx90/i.test(title)) return 'tv65'; for (const [k, need] of SAVED) { const c = (!need || need.test(title)) && place(k, title); if (c) return c; } return 'other'; }
  const r = RULES[cat]; if (!r || SKIP.test(title) || (r[1] && r[1].test(title)) || (r[2] ? !r[2].test(title) : MUST[r[0]] && !MUST[r[0]].test(title))) return '';
  if (r[0] !== 'outdoor') return r[0];
  if (!/outdoor|outside|patio|garden|yard|deck|balcony|porch|rooftop|terrace|wicker|rattan|\bteak|resin|lawn|bamboo|alumin/i.test(title)) return place('sectional', title); // an indoor couch in the outdoor results
  if (/umbrella|rug|heater|swing|chaise|loung|dining|bar set|bistro|rocking|one seater|chairs? -|chairs?\)|cushion covers/i.test(title)) return '';
  return /sectional|l[- ]?shape|modul|corner|\bset\b|furniture/i.test(title) ? 'outsectional' : /couch|sofa|love ?seat|bench/i.test(title) ? 'outsofa' : '';
}
const price = (p) => (/^free/i.test(p) ? 0 : /\d/.test(p) ? Math.round(+p.replace(/[^\d.]/g, '')) : '');
const live = async () => { const r = await fetch(SITE + '/api/buy-finds'); if (!r.ok) throw new Error('site says ' + r.status); return r.json(); };

if (cmd === 'known') { const l = (await live()).list, by = {}; for (const f of l) (by[f.c] ||= []).push(f.no); console.log(JSON.stringify(by)); }
else if (cmd === 'check') { const l = (await live()).list.filter((f) => !f.gone).sort((a, b) => (a.page || 0) - (b.page || 0) || (a.seen || 0) - (b.seen || 0)); console.log(l.slice(0, +arg || 40).map((f) => f.no).join('\n')); }
else if (cmd === 'merge') {
  const file = JSON.parse(fs.readFileSync(arg, 'utf8')), all = await live(), at = new Map(all.list.map((f) => [f.no, f])), n = { new: 0, again: 0, skipped: 0, gone: 0, saved: 0, unsaved: 0 };
  if (!dry && fs.existsSync(OUT)) fs.copyFileSync(OUT, OUT + '.old');
  for (const s of file.searches || []) {
    let sheet = -1; const fresh = [];
    s.items.forEach((line, i) => {
      const m = line.match(/^(\d{8,20})\|([^~]*)~(.*)~([^~]*)$/s); if (!m) return; const [, no, p, title, a] = m, c = place(s.cat, title.trim()); if (!c) { n.skipped++; return; }
      const was = at.get(no); if (was) { was.p = price(p); was.seen = now; delete was.gone; n.again++; if (was.i) return; fresh.push([was, i + (s.from || 0)]); return; }
      const f = { no, c, n: title.trim(), p: price(p), a: a.trim(), ...sizeOf(title, c), seen: now }; at.set(no, f); fresh.push([f, i + (s.from || 0)]); n.new++;
    });
    if (!fresh.length || !s.jpg) continue;
    let id = 'dry'; if (!dry) { const r = await fetch(SITE + '/api/photo', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: fs.readFileSync(s.jpg) }), j = await r.json(); if (!r.ok) { console.log('no photos for', s.cat, j.error); continue; } id = j.id; }
    sheet = all.sheets.findIndex((x) => x.id === id); if (sheet < 0 || dry) sheet = all.sheets.push({ id, c: s.cols, r: s.rows }) - 1; for (const [f, i] of fresh) f.i = [sheet, i];
  }
  for (const no of file.seen || []) { const f = at.get(String(no)); if (f) { f.seen = now; delete f.gone; } }
  if (file.saved?.length) { // the whole saved page: what isn't on it any more was unsaved
    const on = new Set(file.saved.map(String)), had = [...at.values()].filter((f) => f.sv);
    if (had.length > 5 && had.filter((f) => on.has(f.no)).length < had.length / 2) console.log('SAVES LEFT ALONE: more than half of them are missing from the saved page, so it was probably not read to the end');
    else for (const f of at.values()) if (on.has(f.no)) { if (!f.sv) n.saved++; f.sv = 1; } else if (f.sv) { delete f.sv; n.unsaved++; }
  }
  for (const g of file.pages || []) {
    const f = at.get(String(g.no)); if (!f) continue; f.page = now; if (g.gone) { if (!f.gone) n.gone++; f.gone = 1; continue; } delete f.gone; f.seen = now;
    if (+g.w >= 5) { f.w = +g.w; if (+g.d >= 5) f.d = +g.d; else delete f.d; } if (g.a) f.a = g.a;
    if (+g.lat && +g.lng) f.mi = Math.round(Math.hypot((g.lat - HOME[0]) * 69, (g.lng - HOME[1]) * 52.3) * 10) / 10;
  }
  all.list = [...at.values()]; all.t = now; fs.writeFileSync(OUT, JSON.stringify(all)); const by = {}; for (const f of all.list) by[f.c] = (by[f.c] || 0) + 1;
  console.log(n, 'total', all.list.length, 'with a size', all.list.filter((f) => f.w).length, 'KB', Math.round(fs.statSync(OUT).size / 1024)); console.log(by); console.log('towns', [...new Set(all.list.map((f) => f.a))].sort().join(' | '));
  console.log(`Save it: npx wrangler kv key put buy.finds --path ${OUT} --binding STATE --remote`);
}
