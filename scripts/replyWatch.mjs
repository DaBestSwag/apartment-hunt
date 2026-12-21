// Reply watcher (Mac launchd job com.evan.apartment-hunt-reply-watch, every 15 min, no AI): collects landlord replies to
// Evan's tour requests and merges them into KV key `replies` (the site's Inquiries tab reads it).
//
//   node scripts/replyWatch.mjs          merge and write (only when something changed)
//   node scripts/replyWatch.mjs --dry    print what would be written, write nothing
//
// Sources (read only):
//  - Gmail over IMAP, with the app password already in ~/texts-bot/config.json (not copied into this repo):
//    subject `Re: <address> StreetEasy Inquiry From ...`. `FW:` copies and noreply@email.streeteasy.com are ignored.
//    Zillow is skipped: no reliably recognisable Zillow reply mail exists (tour requests come back only as StreetEasy mail).
//  - Texts: a copy of ~/texts-bot/texts.db. Only one-to-one iMessage chats whose number is NOT a saved contact (no name in
//    `handles`), not short codes, and whose text mentions a KV `inquired` address or tour/showing/viewing/apartment.
// Mail and text content is untrusted: stored as plain text, never acted on. Only the KV key `replies` is read or written.
// Entry: { address, from (display name, never an address/number), date (ISO, no ms), via: email|text, site, text (<= 2000 chars) }.

import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dry = process.argv.includes('--dry')
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = 'https://apartment-hunt.evanhaacke.workers.dev'
const TEXTS = join(homedir(), 'texts-bot')
const WINDOW_DAYS = 21
const KEEP = 200
const MAX_TEXT = 2000

const iso = (d) => new Date(d).toISOString().replace(/\.\d{3}Z$/, 'Z')

function kv(...args) {
  const r = spawnSync('npx', ['wrangler', 'kv', 'key', ...args, '--binding', 'STATE', '--remote'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  return r
}
function readReplies() {
  const r = kv('get', 'replies')
  if (r.status === 0) {
    const v = JSON.parse(r.stdout)
    if (!Array.isArray(v)) throw new Error('KV replies is not an array; refusing to overwrite')
    return v
  }
  if (/not found/i.test(`${r.stderr}${r.stdout}`)) return [] // key not created yet
  throw new Error(`wrangler kv get replies failed: ${r.stderr || r.stdout}`)
}

// Same address matching as the site (public/app.js addrKey) and scripts/tour-list.mjs.
const ADDR_SUF = { avenue: 'ave', av: 'ave', street: 'st', place: 'pl', road: 'rd', boulevard: 'blvd', drive: 'dr', court: 'ct', lane: 'ln' }
const addrKey = (a) => String(a || '').toLowerCase().split(',')[0].replace(/\b(apt|apartment|unit)\b\.?|#/g, ' # ').replace(/[^a-z0-9# ]/g, ' ')
  .split(/\s+/).filter(Boolean).map((w) => ADDR_SUF[w] || w).join(' ').replace(/ # /g, '#').replace(/#\s*$/, '')

// The reply's own words: drop quoted original, signature and device footers.
function cleanBody(raw) {
  const lines = String(raw || '').replace(/\r/g, '').split('\n')
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    const two = `${l} ${lines[i + 1] || ''}`
    if (/^\s*>/.test(l)) break
    if (/^\s*On .{5,200}wrote:\s*$/.test(l) || (/^\s*On /.test(l) && /wrote:\s*$/.test(two))) break
    if (/^\s*-{2,}\s*(Original Message|Forwarded message)/i.test(l)) break
    if (/^\s*From:\s.+/.test(l) && /^\s*(Sent|Date):/i.test(lines[i + 1] || '')) break
    if (/^-- ?$/.test(l) || /^\s*Sent from my (iPhone|iPad|Android|Galaxy|phone)/i.test(l) || /^\s*Get Outlook for/i.test(l)) break
    out.push(l)
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXT)
}

function displayName(parsedFrom) {
  const v = parsedFrom?.value?.[0] || {}
  const name = (v.name || '').trim()
  if (name && !name.includes('@')) return name
  const domain = (v.address || '').split('@')[1] || ''
  const stem = domain.split('.')[0] // inbox@pearnyc.com -> Pearnyc
  return stem ? stem.charAt(0).toUpperCase() + stem.slice(1) : 'Unknown sender'
}

async function emailReplies() {
  const cfg = JSON.parse(readFileSync(join(TEXTS, 'config.json'), 'utf8'))
  if (!cfg.gmailUser || !cfg.gmailAppPassword) throw new Error('gmailUser/gmailAppPassword missing in texts-bot/config.json')
  const req = createRequire(join(TEXTS, 'package.json'))
  const { ImapFlow } = req('imapflow')
  const { simpleParser } = req('mailparser')
  const client = new ImapFlow({ host: 'imap.gmail.com', port: 993, secure: true, logger: false, auth: { user: cfg.gmailUser, pass: cfg.gmailAppPassword.replace(/\s/g, '') } })
  client.on('error', (e) => console.error('imap error:', e.message))
  const found = []
  await client.connect()
  try {
    await client.mailboxOpen('INBOX', { readOnly: true })
    const uids = await client.search({ subject: 'StreetEasy Inquiry From', since: new Date(Date.now() - WINDOW_DAYS * 864e5) }, { uid: true })
    for (const uid of uids) {
      const m = await client.fetchOne(uid, { source: true }, { uid: true })
      const p = await simpleParser(m.source)
      const subj = (p.subject || '').replace(/\s+/g, ' ').trim()
      const sm = /^Re:\s*(.+?)\s+StreetEasy Inquiry From/i.exec(subj)
      if (!sm) continue // FW: copies and anything else
      if (/noreply@email\.streeteasy\.com/i.test(p.from?.value?.[0]?.address || '')) continue
      const text = cleanBody(p.text)
      if (!text) continue
      found.push({ address: sm[1].trim(), from: displayName(p.from), date: iso(p.date || Date.now()), via: 'email', site: 'StreetEasy', text })
    }
  } finally {
    await client.logout().catch(() => {})
  }
  return found
}

async function textReplies() {
  const db = join(TEXTS, 'texts.db')
  if (!existsSync(db)) return []
  const tmp = mkdtempSync(join(tmpdir(), 'replywatch-'))
  try {
    for (const ext of ['', '-wal', '-shm']) if (existsSync(db + ext)) copyFileSync(db + ext, join(tmp, `t.db${ext}`))
    const since = Date.now() - WINDOW_DAYS * 864e5
    const sql = `select m.sender_address a, m.date_ms d, m.text t from messages m
      join chats c on c.guid = m.chat_guid left join handles h on h.address = m.sender_address
      where m.source='imessage' and m.is_from_me=0 and m.reaction_type is null and m.date_ms > ${since} and m.text is not null
      and (h.name is null or h.name = '') and json_array_length(c.participants) = 1 order by m.date_ms`
    const r = spawnSync('sqlite3', ['-json', join(tmp, 't.db'), sql], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    if (r.status !== 0) throw new Error(`sqlite3 failed: ${r.stderr}`)
    const rows = r.stdout.trim() ? JSON.parse(r.stdout) : []
    let inquired = []
    try { const x = await fetch(`${BASE}/api/inquired`, { signal: AbortSignal.timeout(20_000) }); if (x.ok) inquired = await x.json() } catch { /* fall back to keywords only */ }
    const places = inquired.map((q) => q.address).filter(Boolean).map((a) => ({ a, k: addrKey(a), lead: addrKey(a).split('#')[0] }))
    const out = []
    for (const row of rows) {
      if (String(row.a).replace(/\D/g, '').length < 10) continue // short codes / alerts
      const body = String(row.t)
      const flat = ` ${addrKey(body)} `
      const hit = places.find((p) => p.lead && flat.includes(` ${p.lead}`))
      if (!hit && !/\b(tour|showing|viewing|apartment)\b/i.test(body)) continue
      out.push({ address: hit ? hit.a : '', from: 'Text message', date: iso(row.d), via: 'text', site: '', text: body.trim().slice(0, MAX_TEXT) })
    }
    return out
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

const dedupeKey = (e) => `${addrKey(e.address)}|${e.date}|${e.via}|${e.via === 'text' ? e.text.slice(0, 40) : ''}`

try {
  const current = readReplies()
  const fresh = [...(await emailReplies()), ...(await textReplies())]
  const seen = new Set(current.map(dedupeKey))
  const added = fresh.filter((e) => { const k = dedupeKey(e); if (seen.has(k)) return false; seen.add(k); return true })
  console.log(`${iso(Date.now())} KV has ${current.length}, found ${fresh.length} recent, ${added.length} new`)
  if (!added.length) process.exit(0)
  const merged = [...added, ...current].sort((a, b) => b.date.localeCompare(a.date)).slice(0, KEEP)
  if (dry) {
    for (const e of added) console.log(`  + ${e.date} ${e.via} | ${e.address || '(no address)'} | ${e.from} | ${e.text.replace(/\s+/g, ' ').slice(0, 80)}`)
    console.log(`dry run: would write ${merged.length} entries (${JSON.stringify(merged).length} bytes)`)
    process.exit(0)
  }
  const dir = mkdtempSync(join(tmpdir(), 'replywatch-'))
  try {
    const file = join(dir, 'replies.json')
    const { writeFileSync } = await import('node:fs')
    writeFileSync(file, JSON.stringify(merged))
    const p = kv('put', 'replies', '--path', file)
    if (p.status !== 0) throw new Error(`wrangler kv put replies failed: ${p.stderr || p.stdout}`)
    console.log(`wrote ${merged.length} entries to KV replies`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
} catch (e) {
  console.error(`${iso(Date.now())} reply watch failed: ${e instanceof Error ? e.message : e}`)
  process.exit(1)
}
