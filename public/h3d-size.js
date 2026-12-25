// Reads furniture sizes out of text: used by the 3D tab (pasted sizes) and by the Worker (product links). Results are in inches.
const IN = { '"': 1, in: 1, cm: 1 / 2.54, mm: 1 / 25.4, ft: 12, "'": 12, m: 39.3701 };
const FR = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅓': '1/3', '⅔': '2/3' };
const clean = (t) => String(t || '')
  .replace(/&quot;|&#34;|&#x22;|\\"|\\u0022/gi, '"').replace(/&#39;|&#x27;|&apos;/gi, "'").replace(/&nbsp;|\u00a0/gi, ' ')
  .replace(/[”“″]|''|’’/g, '"').replace(/[’′]/g, "'").replace(/[×✕]/g, 'x')
  .replace(/[½¼¾⅛⅜⅝⅞⅓⅔]/g, (c) => ' ' + FR[c])
  .replace(/(\d+)[\s-]+(\d)\/(\d{1,2})(?!\d)/g, (_, a, b, c) => String(+a + b / c))
  .replace(/(\d+(?:\.\d+)?)\s*(?:'|ft\.?|feet)\s*(\d+(?:\.\d+)?)\s*(?:"|in(?:ches|\.)?)/gi, (_, f, i) => `${f * 12 + +i}"`)
  .replace(/\s+/g, ' ')
  .replace(/\b(?:box|boxed|package|packaged|packaging|shipping|carton) (?:dimensions?|size)\b.{0,60}/gi, ' '); // the box it ships in isn't the furniture
const NUM = '(\\d{1,4}(?:\\.\\d+)?)\\s*("|inches|inch|in\\.?(?![a-z])|cm|mm|feet|ft\\.?|\')?';
const LAB = '(width|wide|depth|deep|height|high|tall|length|long|diameter|dia\\.?|w|d|h|l)';
const SEP = '\\s*(?:x|,|by|/|\\||;)?\\s*';
const unit = (u) => { u = (u || '').toLowerCase().replace('.', ''); return u.startsWith('in') ? 'in' : u === 'feet' ? 'ft' : u; };
const key = (l) => { l = l.toLowerCase(); return l.startsWith('dia') ? 'o' : l === 'wide' ? 'w' : l === 'tall' ? 'h' : l[0]; };

/* TVs and projector screens are sold by the diagonal of the picture: '65 in tv' -> 65. soldDims turns that into the real size (16:9 picture plus the frame). */
export const soldDims = (n, s = 'tv') => { const e = s === 'screen' ? [5, 5] : s === 'tvstandup' ? [0.5, 5.4] : [0.5, 0.9]; // a monitor also stands about 4.5 inches up on its foot
  return { w: Math.round((n * 0.8716 + e[0]) * 2) / 2, h: Math.round((n * 0.4903 + e[1]) * 2) / 2, d: s === 'tvstandup' ? 8 : 3 }; };
export const soldAs = (o) => Math.round((o.w - (o.s === 'screen' ? 5 : 0.5)) / 0.8716);
export function readSold(text) {
  const t = clean(text), s = /projector|projection/i.test(t) && !/stand|mount|tripod|table|shelf|\bmini\b|lumen/i.test(t) ? 'screen' : /\btvs?\b|television/i.test(t) ? 'tv' : /\bmonitors?\b/i.test(t) && !/wide|stand|arm|mount|desk/i.test(t) ? 'tvstandup' : ''; if (!s) return null;
  const n = +(t.match(/(?:^|[^\d.])(\d{2,3}(?:\.\d)?)(?![\d.])/) || [])[1]; return n >= 15 && n <= (s === 'tv' ? 120 : 300) ? { n, s, ...soldDims(n, s) } : null;
}

/* parseSize('84"W x 38"D x 33"H') -> { w, d, h, sure } in inches, or null. type helps with "length" (a bed is long front to back, a table side to side). */
export function parseSize(text, type = '') {
  const all = clean(text), from = all.search(/overall (?:product )?dimensions|product dimensions|assembled (?:product )?dimensions|\boverall\b/i);
  for (const t of from > 0 ? [all.slice(from, from + 600), all] : [all]) {
    const r = read(t, type);
    if (r) return r;
  }
  return null;
}
/* A whole web page: only believe a size that starts right after a "Dimensions" / "Measurements" heading. Pages are full of other products' numbers. */
export function parsePage(text, type = '') {
  const all = clean(text);
  for (const m of all.matchAll(/\b(?:measurements?|dimensions?(?: \([a-z. ]+\))?|overall)\b/gi)) {
    const near = all.slice(m.index + m[0].length, m.index + 320).split(/\b(?:packaging|packages?|reviews?|weight|shipping)\b/i)[0];
    if (!/\d/.test(near.slice(0, 45))) continue;
    const r = read(near, type);
    if (r) return r;
  }
  return null;
}
function read(t, type) {
  const one = `${NUM}\\s*\\(?${LAB}\\b\\)?`, two = `\\b${LAB}\\s*[:=]?\\s*${NUM}`;
  const chain = (src, n, l, u) => {
    const m = new RegExp(`${src}${SEP}${src}(?:${SEP}${src})?`, 'i').exec(t);
    if (!m) return null;
    const got = [];
    for (let i = 1; i + 2 < m.length + 1; i += 3) if (m[i + n]) got.push([key(m[i + l]), +m[i + n], unit(m[i + u])]);
    if (new Set(got.map((g) => g[0])).size !== got.length) return null;
    got.at = m.index;
    return got;
  };
  const labelled = () => [['w', 'width'], ['d', 'depth'], ['h', 'height'], ['l', 'length'], ['o', 'diameter']].flatMap(([k, words]) => { // "Width: 89 3/4" ... Depth: 37"" anywhere in the text, but not "Seat width"
    const m = new RegExp(`(?<!(?:seat|arm|leg|package|box|back|bed|drawer|clearance|cushion|shipping|min\\.?|under furniture)\\s)\\b${words}\\b["\\s:=>,a-z{}/<-]{0,40}?${NUM}`, 'i').exec(t);
    return m ? [[k, +m[1], unit(m[2])]] : [];
  });
  const a = chain(one, 0, 2, 1), b = chain(two, 1, 0, 2); // 84" W ... or W 84" ...: whichever starts first is how this text is written
  let got = a && b ? (b.at < a.at ? b : a) : a || b, sure = true;
  if (got && got === b && got.length < 3) got = [...got, ...labelled().filter(([k]) => !got.some((g) => g[0] === k))];
  if (!got) { got = labelled(); if (got.length < 2) got = null; }
  if (!got) { // plain "84 x 38 x 33 in"
    const m = new RegExp(`${NUM}\\s*x\\s*${NUM}(?:\\s*x\\s*${NUM})?`, 'i').exec(t);
    if (!m) return null;
    got = [['w', +m[1], unit(m[2])], ['d', +m[3], unit(m[4])]];
    if (m[5]) got.push(['h', +m[5], unit(m[6])]);
    sure = false;
  }
  const u0 = got.map((g) => g[2]).filter(Boolean).pop();
  if (!u0 && !sure) return null; // bare numbers with no unit are too often something else
  const s = {};
  for (const [k, v, u] of got) s[k] = Math.round(v * (IN[u || u0 || 'in'] || 1) * 4) / 4;
  if (s.o) { s.w ??= s.o; s.d ??= s.o; }
  if (s.l) {
    if (s.w == null) s.w = s.l;
    else if (s.d == null) { if (/bed|rug|mattress/i.test(type)) s.d = s.l; else { s.d = s.w; s.w = s.l; } }
  }
  const ok = (v) => v == null || (v >= 0.5 && v <= 400);
  if (!ok(s.w) || !ok(s.d) || !ok(s.h) || [s.w, s.d, s.h].filter((v) => v != null).length < 2) return null;
  return { w: s.w ?? null, d: s.d ?? null, h: s.h ?? null, sure };
}

/* One typed length: 84, 84", 7', 7'2", 210 cm -> inches (null when it isn't one). */
export function parseLen(v) {
  const m = new RegExp(`^${NUM}$`, 'i').exec(clean(v).trim());
  return m ? Math.round(+m[1] * (IN[unit(m[2]) || 'in'] || 1) * 4) / 4 : null;
}

/* What a product probably is, from its name -> a template shape in h3d-furniture.js */
export function guessShape(name) {
  const n = String(name || '').toLowerCase();
  const rules = [[/\bdj\b(?!.*(?:table\b|booth|stand|light|speaker)).*(?:decks?|turntables?|controller|mixer|set)|turntables?.*\bdj\b/, 'djdeck'], [/pendant|hanging (?:lamp|light)/, 'pendant'], [/ceiling (?:lamp|light)|flush.?mount|overhead light/, 'ceillight'], [/behind.*(?:couch|sofa)|(?:sofa|couch) table/, 'sofatable'], [/\bremotes?\b/, 'remote'], [/\bpills?\b|medications?\b|\bmedicines?\b(?! cabinet)|\bmeds\b|prescription|vitamins?\b/, 'meds'], [/toilet paper.*(?:stand|holder)/, 'tpstand'], [/^safe$/, 'safe'], [/(?:kiddie|kids?|wading|paddling|baby|toddler)(?:'s)? (?:\w+ )?pool\b(?! table)/, 'kiddiepool'], [/teddy|stuffed (?:bear|animal)|plush(?:ie)?\b/, 'teddy'], ...[['horn|devil', 'horn'], ['wing', 'wing'], ['party', 'party'], ['wizard', 'wizard'], ['king\\b', 'king'], ['chubby|fat\\b', 'fat'], ['baby', 'baby'], ['one.eye|cyclops', 'eye'], ['', '']].map(([a, b]) => [new RegExp(`^(?=.*(?:${a})).*(?:gremlin|goblin)`), 'gremlin' + b]), [/\bbongs?\b|water pipe/, 'bong'], [/(?:weed|glass|smoking|tobacco|spoon) pipe/, 'weedpipe'], [/\bjoint$|^pre.?roll$/, 'joint'], [/\bjoints$|pre.?rolls?\b/, 'joints'], [/ash ?tray/, 'ashtray'], [/^(?!.*(?:tumbler|outdoor|gallon)).*compost(?:er|ing)?\b.*(?:bin|pail|bucket|caddy|can)?/, 'compost'], [/^(?!.*(?:\bpots?\b|cracker|\bbib)).*lobster/, 'lobster'], [/hard ?hat|safety helmet/, 'hardhat'], [/pizza box/, 'pizza'], [/(?:stack|set) of towels/, 'towels'], [/^(?!.*(?:chocolate|frother|steamer|crate)).*\bmilk$/, 'milk'], [/^eggs$|dozen eggs|egg carton/, 'eggs'], [/liquor bottle|whiske?y|vodka|tequila/, 'liquor'], [/(?:case|pack) of water|water bottles? case|bottled water/, 'watercase'], [/soda.*pack|pack.*soda/, 'sodabox'], [/microphone/, 'micstand'], [/photo wall|gallery wall|picture frames/, 'gallery'], [/toilet paper|bath tissue/, 'tproll'], [/plunger/, 'plunger'], [/toilet brush/, 'toiletbrush'], [/over.the.toilet|above toilet/, 'overtoilet'], [/towel (?:bar|rail|rack|ring)/, 'towelbar'], [/(?:bath|hand|beach) towels?/, 'towels'], [/tooth ?brush/, 'brushcup'], [/shampoo|conditioner bottle|body wash/, 'toiletries'], [/hand soap|soap dispenser/, 'soappump'], [/medicine cabinet/, 'medcabinet'], [/bathroom scale|body weight scale|smart scale/, 'scale'], [/shower curtain/, 'showercurtain'], [/bath ?mat|door ?mat/, 'rug'], [/robot(?:ic)? vac|roomba/, 'robovac'], [/^(?!.*(?:sealer|bag|insulated)).*vacuum/, 'stickvac'], [/\bbroom\b|dust ?pan/, 'broom'], [/\bmop\b/, 'mopbucket'], [/laundry detergent/, 'detergent'], [/(?:cleaning|cleaner|all.purpose) spray|spray cleaner/, 'spray'], [/ironing board/, 'ironing'], [/step ?(?:ladder|stool)|folding ladder/, 'stepladder'], [/fire extinguisher/, 'extinguisher'], [/tool ?box/, 'toolbox'], [/(?:moving|cardboard) box/, 'movingbox'], [/recycling|recycle bin/, 'bin'], [/(?:table|bedside|nightstand) lamp/, 'tablelamp'], [/(?:desk|reading|task) lamp/, 'desklamp'], [/(?:picture|photo) frame|poster|wall art|canvas (?:print|art)|framed (?:print|art)/, 'frame'], [/alarm clock/, 'alarmclock'], [/wall clock/, 'clock'], [/curtains?\b|drapes/, 'curtains'], [/\bblinds\b|window shade/, 'blinds'], [/\bvase\b/, 'vase'], [/\bcandles?\b/, 'candles'], [/white ?board|dry erase|cork ?board|bulletin board/, 'whiteboard'], [/pegboard/, 'pegboard'], [/neon (?:sign|light)/, 'neon'], [/disco|party light/, 'partylight'], [/box fan/, 'boxfan'], [/tower fan/, 'towerfan'], [/(?:pedestal|standing|stand|oscillating|floor) fan/, 'standfan'], [/space heater/, 'heater'], [/window (?:ac\b|air condition|a\/c)/, 'windowac'], [/air purifier/, 'purifier'], [/dehumidifier/, 'dehumidifier'], [/humidifier/, 'humidifier'], [/water (?:cooler|dispenser)/, 'watercooler'], [/controller|gamepad/, 'gamepad'], [/^(?!.*(?:stand|table|case)).*(?:playstation|\bps5\b|\bps4\b|xbox|game console|nintendo switch)/, 'gameconsole'], [/gaming pc|desktop (?:pc|computer|tower)|pc tower/, 'pc'], [/\brouter\b(?!.*\bbit)/, 'router'], [/^(?!.*(?:stand|cart|table)).*printer/, 'printer'], [/power strip|surge protector/, 'powerstrip'], [/headphones?/, 'headphones'], [/record player|turntable/, 'turntable'], [/mic(?:rophone)? stand/, 'micstand'], [/guitar amp/, 'guitaramp'], [/guitar/, 'guitar'], [/(?:digital|electric) piano|piano keyboard|keyboard piano|\d+.key keyboard/, 'piano'], [/tripod/, 'tripod'], [/softbox/, 'softbox'], [/suitcase|luggage/, 'suitcase'], [/backpack/, 'backpack'], [/storage trunk|steamer trunk|foot ?locker/, 'trunk'], [/fil(?:e|ing) cabinet/, 'filecab'], [/\bsafe\b.*(?:lock|box|digital|fireproof|home)|(?:home|fireproof|digital) safe\b/, 'safe'], [/(?:coat|wall|key|towel) hooks?/, 'hooks'], [/coat (?:rack|tree|stand)|hall tree/, 'coattree'], [/umbrella (?:stand|holder)/, 'umbrellastand'], [/(?:bar|counter).{0,12}(?:stools?|chairs?).*back(?!less)|bar chair/, 'barchair'], [/bean ?bag/, 'beanbag'], [/floor (?:cushion|pillow)|meditation cushion/, 'cushion'], [/camp(?:ing)? chair/, 'campchair'], [/adirondack/, 'adirondack'], [/blender/, 'blender'], [/stand mixer/, 'standmixer'], [/rice cooker/, 'ricecooker'], [/pressure cooker|instant pot|multi.?cooker|slow cooker|crock.?pot/, 'multicooker'], [/^(?!.*\bair\b)(?!.*\b(?:pans?|pots?|skillet|thermometer|stand|cover)\b).*fryer/, 'deepfryer'], [/^(?!.*air ?fryer).*toaster oven/, 'toasteroven'], [/ice (?:maker|machine)/, 'icemaker'], [/(?:water|filter) pitcher|\bbrita\b/, 'pitcher'], [/cutting board/, 'cutboard'], [/(?:baking|cookie) sheet|sheet pan/, 'sheetpan'], [/fruit bowl/, 'fruitbowl'], [/wine rack/, 'winerack'], [/wine bottle/, 'winebottle'], [/bar cart/, 'cart'], [/(?:drink|beverage) dispenser/, 'dispenser'], [/(?:red|party|solo|plastic) cups/, 'partycups'], [/\bkeg\b/, 'keg'], [/board games?\b/, 'boardgames'], [/chess/, 'chess'], [/corn ?hole/, 'cornhole'], [/tumbl(?:e|ing) tower|giant (?:block )?tower|jenga/, 'blocktower'], [/^(?!.*(?:hoop|goal|rack|net)).*(?:basketball|soccer ball)/, 'sportsball'], [/kettle ?bells? (?:rack|stand)/, 'kbrack'], [/dumb ?bells? (?:rack|stand)|weight rack/, 'dbrack'], [/adjustable dumb ?bells?/, 'adjdumbbells'], [/smith machine/, 'smith'], [/(?:power|half|squat) (?:rack|cage)/, 'powerrack'], [/squat stand/, 'squatstand'], [/bench press/, 'benchpress'], [/flat (?:weight )?bench/, 'flatbench'], [/\blat pull/, 'latpull'], [/leg press/, 'legpress'], [/cable (?:machine|crossover)|functional trainer/, 'cable'], [/power tower|\b(?:dip|pull.?up)\b.{0,12}(?:tower|station)/, 'powertower'], [/pull.?up bar|chin.?up bar/, 'pullupbar'], [/plate tree|(?:weight|bumper) plates? (?:rack|stand|tree)/, 'platetree'], [/(?:weight|bumper|iron|olympic) plates?/, 'wplate'], [/(?:curl|ez) bar/, 'ezbar'], [/barbell (?:holder|stand|rack)/, 'barholder'], [/barbell|olympic bar/, 'barbell'], [/elliptical(?!.*table)/, 'elliptical'], [/rowing machine|\brower\b/, 'rower'], [/stair ?(?:climber|stepper|master)/, 'stairclimber'], [/walking pad/, 'walkpad'], [/plyo/, 'plyobox'], [/medicine ball|slam ball/, 'medball'], [/(?:exercise|yoga|stability) ball/, 'exball'], [/foam roller/, 'foamroller'], [/\bab (?:wheel|roller)/, 'abwheel'], [/jump rope/, 'jumprope'], [/resistance bands?/, 'bands'], [/battle ropes?/, 'battlerope'], [/push.?up (?:bars?|handles?)/, 'pushupbars'], [/aerobic step/, 'aerostep'], [/dumb ?bells?/, 'dumbbells'], [/kettle ?bells?/, 'kettlebell'], [/yoga mat/, 'yogaroll'], [/(?:weight|workout|exercise) bench/, 'weightbench'], [/(?:exercise|stationary|spin|peloton).{0,10}bike|\bpeloton\b/, 'exbike'], [/treadmill|walking pad/, 'treadmill'], [/punching bag|heavy bag/, 'punchbag'], [/^(?!.*(?:rack|stand|lock|pump|helmet)).*(?:bicycle|\bbike\b)/, 'bicycle'], [/skate ?board/, 'skateboard'], [/(?:patio|market|outdoor|beach) umbrella/, 'umbrella'], [/patio heater|outdoor heater/, 'patioheater'], [/planter|raised (?:garden )?bed/, 'planterbox'], [/hot tub|jacuzzi/, 'hottub'], [/tiki torch|garden torch/, 'torch'], [/propane tank/, 'propane'], [/(?:outdoor|wheeled) (?:trash|garbage)/, 'wheelie'], [/hose reel|garden hose/, 'hosereel'], [/(?:dog|cat|pet) bed/, 'petbed'], [/cat (?:tree|tower)/, 'cattree'], [/litter ?box/, 'litterbox'], [/(?:dog|cat|pet) bowls?/, 'petbowls'],
    [/^(?!.*\b(?:stand|cart|cabinet|cover)\b)(?=.*(?:mini|compact|dorm|small))(?=.*(?:fridge|refrigerator)).*(?:(?:two|double|dual|2).?door|(?:separate|top) freezer)/, 'fridge'], [/^(?!.*\b(?:stand|cart|cabinet|cover)\b).*(?:mini|compact|dorm).{0,20}(?:fridge|refrigerator)/, 'minifridge'], [/^(?!.*\b(?:pans?|outdoor|propane|gas|cart|stand|cover|scraper|spatula)\b).*(?:griddle|flat.?top grill|teppanyaki)/, 'griddle'], [/^(?!.*\b(?:pans?|cover|scraper|spatula)\b).*griddle/, 'grill'], [/^(?!.*\b(?:pans?|pots?|cookware|skillet|range)\b).*(?:induction|hot ?plate|(?:single|double|portable|countertop).*(?:burner|cooktop))/, 'induction'], [/(?:table|desk|bedside|floor|standing|reading) lamp/, 'lamp'], [/multi.?game|\d+.in.1.*game|combo game/, 'multigame'], [/foos?e?ball/, 'foosball'], [/ping.?pong|table tennis/, 'pingpong'], [/beer pong/, 'beerpong'], [/(?:pool|billiards?) table/, 'pool'], [/air hockey/, 'airhockey'], [/poker table/, 'poker'], [/dart ?board/, 'darts'], [/^(?!.*(?:basketball|hoop)).*arcade/, 'arcade'], [/party ?(?:box|speaker)|pa speaker/, 'partyspeaker'], [/^(?!.*(?:stand|console|shelf|mount|bracket|table)).*sound ?bar/, 'soundbar'], [/^(?!.*(?:stand|shelf)).*sub ?woofer/, 'subwoofer'], [/(?:bookshelf|desk(?:top)?|computer|bluetooth|wireless|smart|rear|surround|satellite) speakers?\b(?!.*(?:stand|shelf|mount))/, 'satellite'], [/folding chair/, 'foldchair'], [/globe.*(?:sconce|wall l)|(?:sconce|wall l).*globe/, 'globe'], [/sconce|wall (?:light|lamp)/, 'sconce'], [/paper towels?/, 'papertowel'], [/\btissues?\b|kleenex/, 'tissue'], [/(?=.*\b(?:outdoor|patio|wicker|rattan)\b)(?=.*(?:sectional|chaise|l-shaped))/, 'patiosectional'], [/(?=.*\b(?:outdoor|patio|wicker|rattan)\b)(?=.*(?:sofa|couch|love ?seat))/, 'patiosofa'], [/fold(?:ed|ing) tables? (?:stack|pile)|(?:stack|pile) of (?:\w+ )?(?:fold(?:ed|ing)|plastic) (?:\w+ )?tables/, 'tablestack'], [/folded (?:\w+ )?table/, 'foldedtable'], [/(?:plastic|folding|banquet|card) (?:\w+ )?table|table.*\bplastic\b/, 'plastic'], [/tupperware|(?:food|meal prep|lunch|leftover).*containers?|bento|lunch ?box/, 'foodbox'], [/\bshoes? (?:rack|shelf|shelves|organi[sz]er|storage|stand|tower)/, 'shoerack'], [/^(?!.*(?:\bsink\b|\btea\b|drain cover|\bpots?\b)).*(?:colander|\bstrainer\b)/, 'colander'], [/^(?!.*(?:sauce ?pan|\bpans?\b|\bpots?\b|dish|bowl|cup|warmer|dispenser|rack|maker)).*(?:\bsauces?\b|marinara|\bsalsa\b|\bpesto\b)/, 'sauce'], [/dish ?soap|dish(?:washing)? liquid/, 'dishsoap'], [/^(?!.*(?:holder|caddy|rack|mop|cake)).*\bsponges?\b/, 'sponges'], [/(?:utensil|cutlery|silverware|flatware).*drawer(?!.*(?:organi[sz]er|insert|tray|divider|liner))/, 'utensildrawer'], [/(?:utensil|spatula).*(?:jar|crock|caddy|canister|(?:counter|ceramic|stoneware).*holder)|(?:ceramic|stoneware|countertop).*utensil holder/, 'crock'], [/(?:utensil|spatula).*(?:rack|rail|hook|holder|hanger)|(?:rack|rail|hooks?).*(?:utensil|spatula)/, 'utensils'], [/projector (?:stand|tripod|table|cart)/, 'projstand'], [/projector(?!.*screen)/, 'projector'], [/cooler|ice chest/, 'cooler'], [/string light|fairy light|cafe light|bistro light/, 'lights'], [/hoodie|sweatshirt/, 'hoodie'], [/\b(?:jacket|coat|parka)\b(?!.*(?:rack|hook|stand|tree|hanger))/, 'jacket'], [/floating shel|wall (?:mounted )?shel/, 'ledge'], [/storage (?:bin|box|tote)/, 'crate'], [/hamper|laundry (?:sorter|bin|bag)/, 'hamper'], [/laundry basket|clothes basket/, 'basket'], [/air ?fryer/, 'airfryer'], [/(?:rotary|rotating|revolving|spinning|carousel|lazy susan).*spice|spice.*(?:carousel|rotat|revolv|spin|lazy susan)/, 'spinrack'], [/spice/, 'spice'], [/dish (?:drying )?rack|dish drainer/, 'dishrack'], [/(?:drying|clothes|laundry) rack|clothes ?horse|airer/, 'airer'], [/dishwasher/, 'dishwasher'], [/microwave|toaster oven/, 'microwave'], [/toaster/, 'toaster'], [/coffee (?:maker|machine)|espresso/, 'coffee'], [/kettle/, 'kettle'], [/(?:pots?|pans?|cookware)\b.*(?:set|rack)|cookware/, 'pots'], [/\bpan\b|skillet/, 'pan'], [/\bpots?\b(?!.*plant)/, 'pot'], [/(?:mini|small|bedroom|bathroom|office|desk).*(?:trash|waste|garbage)|waste ?basket/, 'minibin'], [/trash|garbage/, 'bin'], [/keyboard/, 'keyboard'], [/laptop|macbook|chromebook/, 'laptop'], [/\bmonitor\b(?!.*(?:stand|arm|desk))/, 'tvstandup'], [/projector screen|projection screen/, 'screen'], [/basketball|hoop/, 'hoop'], [/sectional|chaise|l-shaped sofa/, 'sectional'], [/ottoman|pouf/, 'ottoman'], [/sofa|couch|loveseat|futon|settee/, 'sofa'], [/night ?stand|bedside/, 'nightstand'], [/bunk/, 'bunk'], [/bed ?frame|\bbed\b|mattress/, 'bed'],
    [/office chair|desk chair|gaming chair/, 'office'], [/armchair|arm chair|recliner|accent chair|lounge chair/, 'armchair'], [/stool/, 'stool'], [/bench/, 'bench'], [/chair/, 'chair'], [/desk/, 'desk'],
    [/(?:tv|media|television) (?:console|stand|unit|cabinet)|entertainment cent/, 'console'], [/sideboard|credenza/, 'dresser'], [/round.*table|table.*round/, 'round'], [/table/, 'table'], [/dresser|chest of drawers|drawer/, 'dresser'], [/wardrobe|armoire|cabinet/, 'wardrobe'],
    [/book|shelf|shelving|shelves/, 'shelf'], [/\brug\b|carpet/, 'rug'], [/lamp/, 'lamp'], [/\btv\b|television/, 'tv'], [/plant|tree/, 'plant'], [/(?:round|circ(?:le|ular)|oval)\b.*mirror|mirror.*\b(?:round|circ(?:le|ular)|oval)\b/, 'roundmirror'], [/^(?!.*\b(?:floor|standing|leaning)\b).*(?:\bwall\b.*mirror|mirror.*\bwall\b)/, 'wallmirror'], [/mirror/, 'mirror'], [/fridge|refrigerator/, 'fridge'], [/washer|dryer/, 'washer'], [/grill|bbq/, 'grill'], [/\bspeakers?\b(?!.*stand)/, 'satellite'], [/(?:serving|salad|mixing|fruit) bowl(?!s)/, 'bowl'], [/\bbowls?\b/, 'bowls'], [/\bmugs?\b/, 'mugs'], [/\b(?:cups|tumblers?|drinking glass(?:es)?)\b/, 'cups'], [/(?:dinner|salad) plates?|plate set/, 'plates'], [/\bcereal|crackers|granola/, 'cereal'], [/\bchips\b/, 'chips'], [/popcorn/, 'popcorn'], [/cookies/, 'cookies'], [/pretzel/, 'snackjar']];
  return (rules.find(([re]) => re.test(n)) || [0, 'box'])[1];
}
