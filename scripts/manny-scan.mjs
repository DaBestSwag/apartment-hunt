// Manny tab: every listing on rennit.nyc, written to Cloudflare KV key "manny" (read by GET /api/manny).
// Run: node scripts/manny-scan.mjs          -> fetch, then write KV
//      node scripts/manny-scan.mjs --dry    -> fetch and print, no KV write
//      node scripts/manny-scan.mjs --local  -> write the local wrangler dev KV instead (testing)
// Plain page loads of rennit.nyc (no login). Listings with no map spot on Rennit are placed from their address with
// NYC's free GeoSearch. Each run replaces the whole list, so rentals Rennit takes down drop off; "added" (first seen)
// carries over from the last run. Only the "manny" key is ever written.
import { spawnSync } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dry = process.argv.includes('--dry')
const PARK = { lat: 40.7031656, lng: -73.923867 }
const BASE = 'https://rennit.nyc'
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const kv = (...args) => spawnSync(npx, ['wrangler', 'kv', 'key', ...args, '--binding', 'STATE', process.argv.includes('--local') ? '--local' : '--remote'], { cwd: root, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 32 * 1024 * 1024 })

const get = async (url) => {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (apartment-hunt personal map)' } })
      if (r.ok) return r
      if (r.status === 404) return null
    } catch {}
    await new Promise((res) => setTimeout(res, 1500 * (i + 1)))
  }
  throw new Error('failed: ' + url)
}
const miles = (a, b) => {
  const R = 3958.8, r = (d) => (d * Math.PI) / 180
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(x)) * 100) / 100
}
const geocode = async (text) => {
  const r = await get('https://geosearch.planninglabs.nyc/v2/search?size=1&text=' + encodeURIComponent(text)).catch(() => null)
  const c = r && (await r.json()).features?.[0]?.geometry?.coordinates
  return c ? { lat: c[1], lng: c[0] } : null
}
const dec = (s) => s.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/&#\d+;/g, ' ')
const num = (s) => { const m = String(s || '').replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? +m[0] : null }

async function listing(id, coords) {
  const r = await get(`${BASE}/apartment/x/${id}`)
  if (!r) return null
  const h = await r.text()
  const lines = dec(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '\n')).split('\n').map((s) => s.trim()).filter(Boolean)
  const a = lines.indexOf('Apartment details'), z = lines.findIndex((s, i) => i > a && /^(Apartment description|Apartments nearby)$/.test(s))
  if (a < 0) return null
  const d = lines.slice(a + 1, z > a ? z : a + 30)
  const price = num(d.find((s) => /^\$[\d,]+$/.test(s)))
  const gross = num(d.find((s) => /Gross Rent/i.test(s)))
  const zi = d.findIndex((s) => /^\d{5}$/.test(s)), zip = zi >= 0 ? d[zi] : ''
  const boro = zi >= 2 ? d[zi - 2] : 'BROOKLYN'
  const ni = d.findIndex((s) => /^\d+[A-Z-]*$/.test(s) && d.indexOf(s) < zi)
  const street = ni >= 0 ? `${d[ni]} ${d[ni + 1] || ''}`.replace(/,\s*#/, ' #').trim() : ''
  const bedLine = d.find((s) => /^(Studio|\d+(\.\d+)?\s+beds?)$/i.test(s)) || ''
  const beds = /studio/i.test(bedLine) ? 0 : num(bedLine)
  const baths = num(d.find((s) => /^\d+(\.\d+)?\s+baths?$/i.test(s)))
  const sqft = num(d.find((s) => /sq\.?\s*ft/i.test(s)))
  const noFee = d.some((s) => /no brokers? fee/i.test(s))
  const hood = (h.match(/"addressLocality":\s*"([^"]+)"/) || [])[1] || ''
  const canon = (h.match(/<link rel="canonical" href="([^"]+)"/) || [])[1]
  const photos = [...new Set((h.match(/https:\/\/rennit\.nyc3\.cdn\.digitaloceanspaces\.com\/images\/listings\/\d+\/large_\d+\.\w+/g) || []))] // each photo appears twice (with and without ?v=)
  const city = boro.charAt(0) + boro.slice(1).toLowerCase()
  const address = `${street}, ${city}, NY ${zip}`.replace(/^, /, '')
  let pos = coords && coords.lat ? coords : null
  if (!pos && street) pos = await geocode(`${street.replace(/,?\s*#.*$/, '')}, ${city}, NY ${zip}`)
  const why = [hood, gross && gross !== price ? `$${price?.toLocaleString('en-US')} net effective, $${gross.toLocaleString('en-US')} gross` : '', noFee ? 'No broker fee' : '', sqft ? `${sqft} sq ft` : ''].filter(Boolean).join(' · ')
  return {
    id: String(id), link: canon && canon.startsWith(BASE) ? canon : `${BASE}/apartment/x/${id}`, address, price, beds, baths, sqft, hood, noFee, gross,
    lat: pos?.lat ?? null, lng: pos?.lng ?? null, mi: pos ? miles(pos, PARK) : null, photos, why,
  }
}

const markers = await (await get(`${BASE}/api/properties/markers`)).json()
const ids = Object.keys(markers).filter((k) => /^\d+$/.test(k))
let prev = []
if (!dry) {
  const g = kv('get', 'manny')
  // A failed read would reset every "added" date to today and mark every Manny listing new; a missing key ("Value not found") is fine.
  if (g.status !== 0 && !/value not found/i.test(g.stdout + g.stderr)) { console.error('Could not read KV "manny": ' + (g.stderr || g.stdout)); process.exit(1) }
  try { prev = JSON.parse(g.stdout || '[]') } catch {}
}
const firstSeen = new Map((Array.isArray(prev) ? prev : []).map((p) => [p.id, p.added]))
const today = new Date().toLocaleDateString('en-CA')
const out = []
for (const id of ids) {
  try {
    const l = await listing(id, markers[id])
    if (l) out.push({ ...l, added: firstSeen.get(l.id) || today })
  } catch (e) { console.error(id, e.message) }
}
console.log(`Rennit: ${ids.length} on the site, ${out.length} read, ${out.filter((l) => l.lat == null).length} with no map spot, ${out.filter((l) => !firstSeen.has(l.id)).length} new`)
if (dry) { for (const l of out) console.log(l.id, l.address, l.price, l.beds, l.baths, l.lat, l.lng, l.mi, l.photos.length); process.exit(0) }
if (ids.length && !out.length) { console.error('Read nothing: KV left alone'); process.exit(1) }
const file = join(mkdtempSync(join(tmpdir(), 'manny-')), 'manny.json')
writeFileSync(file, JSON.stringify(out))
const p = kv('put', 'manny', '--path', file)
if (p.status !== 0) { console.error(p.stderr || p.stdout); process.exit(1) }
console.log('Wrote KV "manny"')
