// Daily bot scan, step 1: paste into a Zillow tab (any zillow.com page) with the browser's JavaScript tool.
// Runs in the background; poll window.__scan.status until it is 'done' (about 1-3 minutes).
// Result: window.__scan.items = [{ zpid, link, address, price, beds, baths, lat, lng, mi, isBuilding, desc, photos, homeType, floor, appliances, laundry, avail }]
//         window.__scan.all = every single-unit match (skip set ignored): [{ zpid, link, address, price, beds, baths, lat, lng, mi, avail, photos }] for KV bot.all
// - Filters (Evan's): rentals within ~1.5 walking miles of Maria Hernandez Park: 2+ bedrooms up to $4,600/mo, or 3+ bedrooms up to $7,000/mo.
//   Zillow is searched at 2+ beds up to $7,000; the cards are then cut to those two rules here.
// - mi = straight-line miles x 1.25 (street-grid walking estimate). Zillow's own yard filter is NOT used: it misses untagged yards.
// - Photos come ONLY from the listing's own responsivePhotos. Never regex every photo hash on the page:
//   that pulls in other listings' photos and was the cause of ~20 wrong yard calls in the first scan.
// - Set window.__skip = new Set([...zpids]) BEFORE pasting to skip listings already in the sheet / already judged.
(() => {
  const S = (window.__scan = { status: 'search', items: [], errors: [] });
  const PARK = { lat: 40.7031656, lng: -73.923867 };
  const hav = (a, b, c, d) => { const R = 3958.8, t = (x) => (x * Math.PI) / 180, dl = t(c - a), dn = t(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const bounds = { west: -73.9239 - 0.0425, east: -73.9239 + 0.0425, south: 40.7032 - 0.0295, north: 40.7032 + 0.0295 };
  const skip = window.__skip instanceof Set ? window.__skip : new Set();
  const nextData = (h) => { const m = h.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/); return m ? JSON.parse(m[1]) : null; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // Move-in date as YYYY-MM-DD: search cards give "2026-12-17 00:00:00", listing pages give milliseconds.
  const day = (v) => { if (v == null || v === '') return ''; const d = typeof v === 'number' ? new Date(v).toISOString() : String(v); return /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : ''; };
  (async () => {
    const all = {};
    // Both boroughs: a Brooklyn search can leave out Ridgewood and Maspeth, which are Queens.
    for (const area of ['brooklyn-new-york-ny', 'queens-ny']) {
      for (let p = 1; p <= 20; p++) { // Zillow serves at most 20 pages
        const sqs = { pagination: p > 1 ? { currentPage: p } : {}, isMapVisible: false, mapBounds: bounds, isListVisible: true,
          filterState: { fsba: { value: false }, fsbo: { value: false }, nc: { value: false }, cmsn: { value: false }, auc: { value: false }, fore: { value: false }, fr: { value: true }, mp: { max: 7000 }, beds: { min: 2 } } };
        const d = nextData(await (await fetch('https://www.zillow.com/' + area + '/rentals/' + (p > 1 ? p + '_p/' : '') + '?searchQueryState=' + encodeURIComponent(JSON.stringify(sqs)))).text());
        const c = d?.props?.pageProps?.searchPageState?.cat1;
        if (!c) { S.errors.push(area + ' search page ' + p + ': no data (blocked or CAPTCHA?)'); break; }
        const lr = c.searchResults?.listResults || [];
        lr.forEach((r) => { all[r.zpid || r.detailUrl] = r; });
        S.searchTotal = Object.keys(all).length;
        if (!lr.length || (c.searchList?.totalPages && p >= c.searchList.totalPages)) break;
        await sleep(800);
      }
    }
    // Building cards (several units, no single zpid) are listed separately for a manual look; they can't become one pin.
    const cand = Object.values(all).map((r) => ({ r, lat: r.latLong?.latitude, lng: r.latLong?.longitude }))
      .filter((x) => Number.isFinite(x.lat) && Number.isFinite(x.lng))
      .map((x) => ({ ...x, mi: Math.round(hav(PARK.lat, PARK.lng, x.lat, x.lng) * 1.25 * 100) / 100 }))
      .filter((x) => x.mi <= 1.5)
      .filter((x) => { // 2+ beds up to $4,600, or 3+ beds up to $7,000 (no price or beds known: keep, Zillow already matched 2+ / $7,000)
        const fits = (pr, b) => !(pr > 0) || pr <= 4600 || !Number.isFinite(b) || (b >= 3 && pr <= 7000);
        const units = Array.isArray(x.r.units) ? x.r.units : []; // building cards: no price of their own, one { price: "$5,495+", beds: "2" } per unit type
        if (!x.r.unformattedPrice && units.length) return units.some((u) => fits(Number(String(u.price || '').replace(/[^\d.]/g, '')), parseFloat(u.beds)));
        return fits(Number(x.r.unformattedPrice || x.r.hdpData?.homeInfo?.price), Number(x.r.beds ?? x.r.hdpData?.homeInfo?.bedrooms));
      });
    S.buildings = cand.filter((x) => x.r.isBuilding || !x.r.zpid).map((x) => ({ address: x.r.address, url: 'https://www.zillow.com' + (x.r.detailUrl || ''), mi: x.mi }));
    // Bot all: every single-unit match from the search itself (no detail fetch, no yard check), for KV "bot.all".
    // Photos only from this listing's own search card (its carousel), never from elsewhere on the page.
    S.all = cand.filter((x) => x.r.zpid && !x.r.isBuilding).map(({ r, lat, lng, mi }) => {
      const z = String(r.zpid), own = JSON.stringify([r.carouselPhotosComposable, r.carouselPhotos, r.imgSrc]);
      return { zpid: z, link: `https://www.zillow.com/homedetails/${z}_zpid/`, address: r.address || '', price: r.unformattedPrice || r.hdpData?.homeInfo?.price || null,
        beds: r.beds ?? r.hdpData?.homeInfo?.bedrooms ?? null, baths: r.baths ?? r.hdpData?.homeInfo?.bathrooms ?? null, lat, lng, mi, avail: day(r.availabilityDate),
        photos: [...new Set([...own.matchAll(/(?:fp\/|"photoKey":")([a-f0-9]{32})/g)].map((m) => m[1]))].slice(0, 30) };
    });
    const q = cand.filter((x) => x.r.zpid && !x.r.isBuilding && !skip.has(String(x.r.zpid)));
    S.status = 'details'; S.todo = q.length;
    const work = async () => {
      while (q.length) {
        const { r, lat, lng, mi } = q.shift(), z = String(r.zpid);
        try {
          const d = nextData(await (await fetch(`https://www.zillow.com/homedetails/${z}_zpid/`)).text());
          let cache = d?.props?.pageProps?.componentProps?.gdpClientCache;
          if (typeof cache === 'string') cache = JSON.parse(cache);
          const p = cache && Object.values(cache)[0]?.property;
          if (!p) throw new Error('no property data');
          const photos = [...new Set([...JSON.stringify(p.responsivePhotos || []).matchAll(/fp\/([a-f0-9]{32})-/g)].map((m) => m[1]))];
          S.items.push({ zpid: z, link: `https://www.zillow.com/homedetails/${z}_zpid/`, address: r.address || p.streetAddress || '', price: p.price || r.unformattedPrice || null,
            beds: p.bedrooms ?? r.beds, baths: p.bathrooms ?? r.baths, lat: p.latitude ?? lat, lng: p.longitude ?? lng, mi,
            homeType: p.homeType || '', floor: p.resoFacts?.entryLocation || '', desc: String(p.description || '').slice(0, 4000), photos,
            appliances: p.resoFacts?.appliances || [], laundry: p.resoFacts?.laundryFeatures || [], avail: day(p.resoFacts?.availabilityDate) || day(r.availabilityDate) });
        } catch (e) { S.errors.push(z + ': ' + e.message); }
        await sleep(400);
      }
    };
    await Promise.all([work(), work(), work()]);
    S.status = 'done';
  })().catch((e) => { S.errors.push(String(e)); S.status = 'done'; });
  return 'started';
})();
