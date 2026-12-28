// Mike tab: the listings in Mike Weinstock's Nooklyn collections that are still for rent, plus the ones on his profile page, written to Cloudflare KV key "mike" (read by GET /api/mike).
// Run: node scripts/mike-scan.mjs          -> fetch, then write KV
//      node scripts/mike-scan.mjs --dry    -> fetch and print, no KV write
//      node scripts/mike-scan.mjs --local  -> write the local wrangler dev KV instead (testing)
// Reads https://nooklyn.com/agents/mike-weinstock-team/collections the way that page does (public, no login), then his profile's own list, about 60 requests a run.
// Most of those collections are years old and rented out; only "Available" ones are kept. Each run replaces the whole list, so rentals
// that go off the market drop off; "added" (first seen) carries over from the last run. Only the "mike" key is ever written.
import { spawnSync } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dry = process.argv.includes('--dry')
const PARK = { lat: 40.7031656, lng: -73.923867 }
const API = 'https://nooklyn.com/api/v3/', AGENT = 49313, PHOTOS = 20
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'
const kv = (...args) => spawnSync(npx, ['wrangler', 'kv', 'key', ...args, '--binding', 'STATE', process.argv.includes('--local') ? '--local' : '--remote'], { cwd: root, encoding: 'utf8', shell: process.platform === 'win32', maxBuffer: 32 * 1024 * 1024 })
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const get = async (path) => {
  await wait(250)
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(API + path, { headers: { 'user-agent': 'Mozilla/5.0 (apartment-hunt personal map)' }, signal: AbortSignal.timeout(30000) }) // nooklyn.com sometimes hangs
      if (r.ok) return await r.json()
    } catch {}
    await wait(1500 * (i + 1))
  }
  throw new Error('failed: ' + path.slice(0, 120))
}
const miles = (a, b) => {
  const R = 3958.8, r = (d) => (d * Math.PI) / 180
  const x = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return Math.round(2 * R * Math.asin(Math.sqrt(x)) * 100) / 100
}

async function listing(a) {
  const slug = encodeURIComponent(a.slug), d = (await get(`web/listings.fetch?slug=${slug}`)).listing, im = (await get(`web/listings.images?slug=${slug}&active_only=false`)).images || []
  if (!d || d.status !== 'Available') return null
  const price = Math.round(d.price / 100), net = Math.round(d.concessions?.[0]?.net_effective_rent || 0), lat = +d.latitude || null, lng = +d.longitude || null
  const why = [d.neighborhood?.name, net && net < price ? `$${net.toLocaleString('en-US')} net effective, $${price.toLocaleString('en-US')} gross` : '', /yard|garden|patio|terrace|outdoor|deck/i.test(d.amenities || '') ? d.amenities.split(/\r?\n/).filter((s) => /yard|garden|patio|terrace|outdoor|deck/i.test(s)).join(', ') : '', d.square_feet ? `${d.square_feet} sq ft` : ''].filter(Boolean).join(' · ')
  return {
    id: String(d.id), link: 'https://nooklyn.com' + d.url, address: `${d.address_line_one}${d.unit ? ' #' + d.unit : ''}, ${d.city}, NY ${d.zip_code}`, price, beds: d.bedrooms, baths: d.bathrooms,
    lat, lng, mi: lat ? miles({ lat, lng }, PARK) : null, avail: d.date_available || '', photos: im.map((p) => p.wide_webp || p.wide).filter(Boolean).slice(0, PHOTOS), why,
  }
}

const sets = []
for (let p = 1; p <= 20; p++) {
  const c = (await get(`listing_collections/paginated?agent_id=${AGENT}&page=${p}&per_page=12&archived=false`)).collections || []
  sets.push(...c)
  if (c.length < 12) break
}
const ids = [...new Set(sets.flatMap((c) => c.listing_ids || []))], open = []
let read = 0
for (let i = 0; i < ids.length; i += 50) {
  const got = await get('listings/fetch.json?' + ids.slice(i, i + 50).map((x) => 'ids%5B%5D=' + x).join('&'))
  read += got.length; open.push(...got.filter((a) => a.status === 'Available' && a.rental))
}
if (!read) { console.error('Read nothing: KV left alone'); process.exit(1) }
const have = new Set(open.map((a) => a.id)), profile = (await get(`agents/${AGENT}/listings?limit=60`)).listings.filter((a) => !have.has(a.id)) // his profile page: current places that are in no collection
open.push(...profile)
let prev = []
if (!dry) {
  const g = kv('get', 'mike')
  // A failed read would reset every "added" date to today and mark every listing new; a missing key ("Value not found", or a plain 404) is fine.
  if (g.status !== 0 && !/value not found|404:\s+not\s+found/i.test(g.stdout + g.stderr)) { console.error('Could not read KV "mike": ' + (g.stderr || g.stdout)); process.exit(1) }
  try { prev = JSON.parse(g.stdout || '[]') } catch {}
}
const before = new Map((Array.isArray(prev) ? prev : []).map((p) => [p.id, p])), today = new Date().toLocaleDateString('en-CA'), out = []
for (const a of open) {
  const old = before.get(String(a.id))
  try { const l = await listing(a); if (l) out.push({ ...l, added: old?.added || today }) } catch (e) { console.error(a.id, e.message); if (old) out.push(old) } // couldn't read it this time: keep yesterday's
}
console.log(`Mike: ${sets.length} collections, ${ids.length} listings, ${read} read, ${profile.length} more on his profile, ${open.length} still for rent, ${out.length} kept, ${out.filter((l) => !before.has(l.id)).length} new`)
if (dry) { for (const l of out) console.log(l.id, '|', l.address, '|', l.price, l.beds, l.baths, l.mi, l.avail, l.photos.length, '|', l.why); process.exit(0) }
if (open.length && !out.length) { console.error('No details came through: KV left alone'); process.exit(1) }
const file = join(mkdtempSync(join(tmpdir(), 'mike-')), 'mike.json')
writeFileSync(file, JSON.stringify(out))
const p = kv('put', 'mike', '--path', file)
if (p.status !== 0) { console.error(p.stderr || p.stdout); process.exit(1) }
console.log('Wrote KV "mike"')
