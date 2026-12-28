// A place Evan messaged about that isn't a listing on the site shows as a blank card on the Inquiries tab (no photo, price or distance).
// This saves it as a listing, like the + Add listing form does: price, beds, baths and link from StreetEasy's "You Sent a Message About"
// email (Gmail, read only, same app password as replyWatch.mjs), photos and map position from the same address + unit on Zillow.
// Called by scripts/replyWatch.mjs every minute; it only does work when KV `inquired` has a place it hasn't settled yet.
//
//   node scripts/inquiredListings.mjs --dry    look everything up, write nothing
//
// Rules: only an exact address + unit match counts. Found in neither place: nothing is added, and it tries again a day later.
// A listing Evan removed stays in /api/listings, so it is never added back.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { listingSource } from '../public/listing-source.js'
import { readZillowUrl } from './lookup-helper.mjs'

const SITE = 'https://apartment-hunt.evanhaacke.workers.dev'
const STATE = join(dirname(fileURLToPath(import.meta.url)), '..', '.feedback-cache', 'inquired-listings.json') // { "<address key>": { done } | { tried, why } }
const RETRY = 864e5
const PER_RUN = 5 // places looked up per run, Zillow pages 2 s apart

// Same address matching as the site (public/app.js addrKey), scripts/replyWatch.mjs and scripts/tour-list.mjs.
const ADDR_SUF = { avenue: 'ave', av: 'ave', street: 'st', place: 'pl', road: 'rd', boulevard: 'blvd', drive: 'dr', court: 'ct', lane: 'ln' }
const addrKey = (a) => String(a || '').toLowerCase().split(',')[0].replace(/\b(apt|apartment|unit)\b\.?|#/g, ' # ').replace(/[^a-z0-9# ]/g, ' ')
  .split(/\s+/).filter(Boolean).map((w) => ADDR_SUF[w] || w).join(' ').replace(/ # /g, '#').replace(/#\s*$/, '')

// Throws on any failure: with a list missing, a place that IS on the site would look missing and be added twice.
async function get(path) {
  const r = await fetch(SITE + path, { signal: AbortSignal.timeout(20_000) })
  if (!r.ok) throw new Error(`${path} answered ${r.status}`)
  return path.endsWith('.csv') ? r.text() : r.json()
}
const slug = (s) => s.replace(/#|\b(?:apt|apartment|unit)\b\.?/gi, ' ').replace(/[^\w ]/g, ' ').trim().replace(/\s+/g, '-')

async function findOnZillow(address) {
  const [street, ...city] = address.split(',')
  let out = { error: 'not found' }
  for (const place of city.length ? [city.join(' ')] : ['Brooklyn NY', 'Queens NY']) { // confirmation emails leave the city out
    try { out = await readZillowUrl(`https://www.zillow.com/homes/${slug(`${street} ${place}`)}_rb/`) } catch (e) { return { error: `Zillow: ${e.message}` } }
    await new Promise((ok) => setTimeout(ok, 2000))
    if (!out.error && addrKey(out.address) === addrKey(address)) return out
    if (out.error && out.error !== 'not a single listing') return out // blocked or down: don't keep asking
  }
  return { error: out.error ? 'not on Zillow' : `Zillow only had ${out.address}` }
}

// Newest StreetEasy confirmation for each address: Map(address key -> { url, price, beds, baths }).
async function fromEmails(addresses) {
  const dir = join(homedir(), 'texts-bot')
  const cfg = JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8'))
  const req = createRequire(join(dir, 'package.json'))
  const { ImapFlow } = req('imapflow')
  const { simpleParser } = req('mailparser')
  const client = new ImapFlow({ host: 'imap.gmail.com', port: 993, secure: true, logger: false, auth: { user: cfg.gmailUser, pass: cfg.gmailAppPassword.replace(/\s/g, '') } })
  client.on('error', (e) => console.error('imap error:', e.message))
  const out = new Map()
  await client.connect()
  try {
    await client.mailboxOpen((await client.list()).find((b) => b.specialUse === '\\All')?.path || '[Gmail]/All Mail', { readOnly: true })
    for (const address of addresses) {
      const uids = await client.search({ from: 'noreply@email.streeteasy.com', subject: `You Sent a Message About ${address.split(' ')[0]}` }, { uid: true })
      for (const uid of (uids || []).slice(-10).reverse()) {
        const p = await simpleParser((await client.fetchOne(uid, { source: true }, { uid: true })).source)
        const about = /You Sent a Message About (.+)$/i.exec((p.subject || '').replace(/\s+/g, ' ').trim())?.[1]
        if (addrKey(about) !== addrKey(address)) continue
        const text = p.text || ''
        const num = (re) => { const m = re.exec(text); return m ? Number(m[1].replace(/,/g, '')) : null }
        const price = num(/\$([\d,]{3,9}) base rent/i)
        const url = /https:\/\/streeteasy\.com\/(?:rental\/\d+|building\/[\w-]+\/[\w-]+)/i.exec(text)?.[0]
        if (!price || !url) continue
        out.set(addrKey(address), { url, price, beds: num(/(\d+)\s+Beds?\b/i), baths: num(/([\d.]+)\s+Baths?\b/i) })
        break
      }
    }
  } finally {
    await client.logout().catch(() => {})
  }
  return out
}

export async function addInquired({ dry = false } = {}) {
  const inquired = await get('/api/inquired')
  let state = {}
  try { state = JSON.parse(readFileSync(STATE, 'utf8')) } catch { /* first run */ }
  const open = (k) => !state[k]?.done && !(Date.now() - state[k]?.tried < RETRY)
  const todo = inquired.filter((q) => q?.address && open(addrKey(q.address)))
  if (!todo.length) return
  const [csv, st, ...lists] = await Promise.all(['/data/listings.csv', '/api/state', '/api/listings', '/api/bot', '/api/bot-all', '/api/manny', '/api/mike'].map(get))
  const have = new Set([
    ...[...csv.matchAll(/^[^,\n]*,(?:"([^"]*)"|([^,\n]*))/gm)].map((m) => m[1] ?? m[2]),
    ...Object.values(st.data?.edits || {}).map((e) => e?.address),
    ...lists.flat().map((l) => l.address),
  ].map(addrKey))
  for (const q of todo) if (have.has(addrKey(q.address))) state[addrKey(q.address)] = { done: true }
  const missing = todo.filter((q) => !have.has(addrKey(q.address))).slice(0, PER_RUN)
  const save = () => {
    if (dry) return
    mkdirSync(dirname(STATE), { recursive: true })
    writeFileSync(`${STATE}.tmp`, JSON.stringify(state, null, 1))
    renameSync(`${STATE}.tmp`, STATE)
  }
  const failed = (q, e) => { state[addrKey(q.address)] = { tried: Date.now(), why: e.message }; console.error(`  listing for ${q.address} failed: ${e.message}; trying again in a day`) } // without this it would try again every minute
  let mails
  try { mails = missing.length ? await fromEmails(missing.map((q) => q.address)) : new Map() } catch (e) { missing.forEach((q) => failed(q, e)); save(); return }
  for (const q of missing) try {
    const k = addrKey(q.address), mail = mails.get(k), z = await findOnZillow(q.address)
    if (z.error && !mail) {
      state[k] = { tried: Date.now(), why: z.error }
      console.log(`  listing for ${q.address}: no email details, ${z.error}; trying again in a day`)
      continue
    }
    const price = mail?.price || z.price, beds = mail?.beds ?? z.beds, baths = mail?.baths ?? z.baths // Zillow's price is 0 once a place is off its site
    const listing = {
      url: mail?.url || `https://www.zillow.com/homedetails/${z.zpid}_zpid/`, address: z.address || q.address,
      price: price ? `$${price.toLocaleString('en-US')}/mo` : '', rooms: beds == null ? '' : String(beds), baths: baths == null ? '' : String(baths),
      notes: 'Added automatically from your inquiry.',
    }
    const shots = `${z.photos?.length || 0} photos${z.error ? ` (${z.error})` : ''}`
    if (dry) { console.log('  would add', JSON.stringify(listing), shots); continue }
    // Photos and map position first, so the card is complete the moment the listing appears.
    if (!z.error) {
      const token = readFileSync(join(homedir(), '.apartment-hunt-lookup-token'), 'utf8').trim()
      const put = await fetch(`${SITE}/api/lookup/${encodeURIComponent(listingSource(listing.url).id)}`, { method: 'PUT', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(z), signal: AbortSignal.timeout(20_000) })
      if (!put.ok) throw new Error(`saving photos for ${q.address} answered ${put.status}`)
    }
    const post = await fetch(`${SITE}/api/listings`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(listing), signal: AbortSignal.timeout(20_000) })
    if (!post.ok && post.status !== 409) throw new Error(`adding ${q.address} answered ${post.status}`) // 409 = already saved
    state[k] = { done: true }
    console.log(`  added listing for ${q.address}: ${listing.price || 'no price'}, ${shots}`)
  } catch (e) { failed(q, e) }
  save()
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await addInquired({ dry: process.argv.includes('--dry') })
