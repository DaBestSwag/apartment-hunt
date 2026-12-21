// Pear NYC (pearnyc.com/apartments): a broker whose listings don't all reach Zillow's search on time. Part of the daily bot
// scan (scripts/BOT-SCAN.md step 4), not a tab of its own.
// Run: node scripts/pear-scan.mjs > <scratch>/pear.json
// Reads every Pear rental (their site's own public list, the same request its page makes), keeps the ones inside Evan's
// filters (2+ beds up to $4,600, or 3+ beds up to $7,000, within 1.5 miles of Maria Hernandez Park), and finds each one on
// Zillow by address + unit so it can join KV "bot" like any find (the site is keyed by Zillow ID). Prints JSON only;
// writes nothing. Pear's text is untrusted: only address, unit, price, beds, baths, move-in, tags and photos are kept.
import { readZillowUrl } from './lookup-helper.mjs'

const DATA = 'https://www.pearnyc.com/v1/datasource/airtable/6d9a360e-b8b6-4627-a6b9-751a6c0b7883/9f80d92f-651f-411c-9e25-02589a4b96d8/e5abfdc0-a35c-41e0-af85-3f2543f25e20/9e3ecc49-02e6-460d-b8eb-8fd08b1ce0bc/data'
const PARK = { lat: 40.7031656, lng: -73.923867 }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const num = (s) => { const m = String(s || '').replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? +m[0] : null }
const miles = (a, b) => {
  const R = 3958.8, r = (d) => (d * Math.PI) / 180
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(x)) * 100) / 100
}
const fits = (beds, price) => (beds >= 2 && price <= 4600) || (beds >= 3 && price <= 7000)

async function pearRecords() {
  const out = []
  let offset = null
  for (let page = 0; page < 30; page++) {
    const r = await fetch(DATA, { method: 'POST', signal: AbortSignal.timeout(20000), headers: {
      'content-type': 'application/json', 'x-block-name': 'list17', 'x-block-version': '5.49.0',
      origin: 'https://www.pearnyc.com', referer: 'https://www.pearnyc.com/apartments', 'user-agent': 'Mozilla/5.0 (apartment-hunt personal map)' },
      body: JSON.stringify({ options: { cellFormat: 'string', timeZone: 'UTC', userLocale: 'en-US' }, pageContext: null, filterCriteria: {}, pagingOption: { offset, count: 100 } }) })
    if (!r.ok) throw new Error(`Pear answered ${r.status}`)
    const j = await r.json()
    out.push(...(j.records || []))
    if (!(offset = j.offset)) break
    await sleep(800)
  }
  return out
}

async function geocode(text) {
  const r = await fetch('https://geosearch.planninglabs.nyc/v2/search?size=1&text=' + encodeURIComponent(text), { signal: AbortSignal.timeout(15000) }).catch(() => null)
  const c = r?.ok && (await r.json()).features?.[0]?.geometry?.coordinates
  return c ? { lat: c[1], lng: c[0] } : null
}

const recs = await pearRecords()
const found = []
for (const { id, fields: f } of recs) {
  if (f['Rented Status (Website)'] && !/available/i.test(f['Rented Status (Website)'])) continue
  const beds = /studio/i.test(f.Bedrooms) ? 0 : num(f.Bedrooms), price = num(f['Asking Rent'])
  if (beds == null || price == null || !fits(beds, price)) continue
  const street = String(f.Address || '').trim(), unit = String(f.Apartment || '').replace(street, '').trim()
  const borough = /manhattan|village|chelsea|east side|west side|harlem/i.test(f.Neighborhood || '') ? 'new york' : 'brooklyn'
  const at = await geocode(`${street}, ${borough}`)
  if (!at) { found.push({ pear: id, address: `${street} #${unit}`, error: 'address not found on the map' }); continue }
  const mi = miles(PARK, at)
  if (mi > 1.5) continue
  const slug = `${street} ${unit} ${borough} ny`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  let z
  try { z = await readZillowUrl(`https://www.zillow.com/homes/${slug}_rb/`) } catch (e) { z = { error: e.message } }
  const unitOf = (s) => String(s || '').match(/(?:#|\bAPT\.?\s*|\bUNIT\s*)\s*([\w-]+)\s*(?:,|$)/i)?.[1]?.toUpperCase() || ''
  if (!z.error && unitOf(z.address.split(',')[0]) !== unit.toUpperCase()) z = { error: `Zillow's search landed on another unit (${z.address})` } // a wrong unit would mix two listings
  found.push({
    pear: id, link: `https://www.pearnyc.com/apartment-detail?recordId=${id}`, address: `${street} #${unit}`, neighborhood: f.Neighborhood || '',
    price, beds, baths: num(f.Bathrooms), mi, lat: at.lat, lng: at.lng, moveIn: f['Move in Date (Website)'] || '',
    tags: [f.Tags, f['Building Tags']].filter(Boolean).join(', '),
    ...(z.error ? { zillowError: z.error } : { zpid: z.zpid, zillow: z }),
  })
  await sleep(1500) // gentle on Zillow
}
console.log(JSON.stringify({ pearTotal: recs.length, matches: found }, null, 1))
