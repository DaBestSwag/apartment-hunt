// Reply watcher (Mac launchd job com.evan.apartment-hunt-reply-watch, every minute, no AI): collects landlord replies to
// Evan's tour requests and merges them into KV key `replies` (the site's Inquiries tab reads it).
//
//   node scripts/replyWatch.mjs          merge and write (only when something changed)
//   node scripts/replyWatch.mjs --dry    print what would be written, write nothing
//
// Sources (read only):
//  - Gmail over IMAP, with the app password already in ~/texts-bot/config.json (not copied into this repo):
//    subject `Re: <address> StreetEasy Inquiry From ...` or `Re: New Zillow Group Rentals Contact: <address>`. `FW:` copies and noreply@email.streeteasy.com are ignored.
//    Evan's own replies in those threads come from Sent Mail (me: true), so both sides of the conversation show.
//  - Texts: a copy of ~/texts-bot/texts.db. Only one-to-one iMessage chats whose number is NOT a saved contact (no name in
//    `handles`), is saved under an inquired address ("Eva 90 Starr"), or is already in KV `replies`. Not short codes. A chat counts once one of its messages mentions a KV `inquired` address, or the number is
//    already in KV `replies`; from that message on, both sides are kept (Evan's own texts as me: true). Before that, only a
//    message from the other side that says tour/showing/viewing/apartment is kept, on its own (it doesn't open the chat).
// Mail and text content is untrusted: stored as plain text, never acted on. Only the KV key `replies` is read or written.
// Gmail: the only write is adding label Apt.ai to those replies and to StreetEasy's "You Sent a Message About" emails.
// Entry: { address, from (display name), contact (email address or phone number), link (emails: Gmail thread URL), tour (NY local time, from an .ics invite or, marked tsrc: 'talk', agreed in the messages: scripts/tourTalk.mjs), offer (a time they proposed, not yet agreed), date (ISO, no ms), via: email|text, site, text (<= 2000 chars) }.

import { spawn, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { addInquired } from "./inquiredListings.mjs"
import { deriveTours } from './tourTalk.mjs'

const dry = process.argv.includes('--dry')
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = 'https://apartment-hunt.evanhaacke.workers.dev'
const TEXTS = join(homedir(), 'texts-bot')
const WINDOW_DAYS = 21
const KEEP = 800 // both sides of every chat now count; entries with a tour or offer are never trimmed
const MAX_TEXT = 2000
const LABEL = 'Apt.ai'

// Which place a reply is about, and the site it came through, from its subject
const SUBJECTS = { or: [{ subject: 'StreetEasy Inquiry From' }, { subject: 'New Zillow Group Rentals Contact' }] }
function about(subject) {
  const s = String(subject || '').replace(/\s+/g, ' ').trim()
  const se = /^Re:\s*(.+?)\s+StreetEasy Inquiry From/i.exec(s)
  if (se) return { address: se[1].trim(), site: 'StreetEasy' }
  const z = /^Re:\s*New Zillow Group Rentals Contact:\s*(.+?)\s*(?:\[[^\]]*\]\s*)?$/i.exec(s)
  return z ? { address: z[1], site: 'Zillow' } : null
}

const iso = (d) => new Date(d).toISOString().replace(/\.\d{3}Z$/, 'Z')

function kv(...args) {
  const r = spawnSync('npx', ['wrangler', 'kv', 'key', ...args, '--binding', 'STATE', '--remote'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, shell: process.platform === 'win32' }) // npx is npx.cmd on Windows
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

// Nothing is hidden any more (Evan, 2026-12-30: "show everything"). This only recognises messages saved while credit and income lines were still hidden, so they aren't added twice and get their words back.
const MONEY = /\bcredit\b|\bincome\b|\bsalary\b|\bguarantors?\b|\bearn(ed|ings)?\b|\bfreelance\b|\bbank statements?\b|\bssn\b|social security/i, HIDDEN = '(credit and income details hidden)'
export function hidePrivate(text) {
  const out = []
  let on = false
  for (const l of String(text || '').split('\n')) {
    if (MONEY.test(l)) on = true
    else if (on && (!l.trim() || /^\s*[-*•]/.test(l) || l.trim() === HIDDEN)) on = false
    if (!on) out.push(l)
    else if (out.at(-1) !== HIDDEN) out.push(HIDDEN)
  }
  return out.join('\n')
}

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
  return out.join('\n').replace(/\s*.{0,60} reacted via Gmail\s*(<[^>]*>)?/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, MAX_TEXT)
}

// Some mail (Apple Mail replies) has no plain-text copy: use the formatted one, up to where the signature or the quoted mail starts.
function bodyOf(p, htmlToText) {
  const own = cleanBody(p.text)
  if (own || !p.html) return own
  const html = p.html.split(/<br[^>]*id="[^"]*lineBreakAtBeginningOfSignature|<blockquote|<div[^>]*class="[^"]*gmail_quote/i)[0]
  return cleanBody(htmlToText(html, { wordwrap: false, selectors: [{ selector: 'a', options: { ignoreHref: true } }, { selector: 'img', format: 'skip' }] }).replace(/\uFEFF/g, ''))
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
  const { convert } = createRequire(req.resolve('mailparser'))('html-to-text')
  const client = new ImapFlow({ host: 'imap.gmail.com', port: 993, secure: true, logger: false, auth: { user: cfg.gmailUser, pass: cfg.gmailAppPassword.replace(/\s/g, '') } })
  client.on('error', (e) => console.error('imap error:', e.message))
  const found = []
  await client.connect()
  try {
    await client.mailboxOpen('INBOX', { readOnly: dry }) // writable only to add the Apt.ai label
    const since = new Date(Date.now() - WINDOW_DAYS * 864e5)
    const toLabel = [] // replies + StreetEasy "You Sent a Message About" confirmations get Gmail label Apt.ai (Evan, 2026-12-21)
    const uids = await client.search({ ...SUBJECTS, since }, { uid: true })
    for (const uid of uids) {
      const m = await client.fetchOne(uid, { source: true, threadId: true }, { uid: true })
      const p = await simpleParser(m.source)
      const subj = (p.subject || '').replace(/\s+/g, ' ').trim()
      const sm = about(subj)
      if (!sm) continue // FW: copies and anything else
      if (/noreply@email\.streeteasy\.com/i.test(p.from?.value?.[0]?.address || '')) continue
      toLabel.push(uid)
      const text = bodyOf(p, convert)
      if (!text) continue
      const e = { ...sm, from: displayName(p.from), date: iso(p.date || Date.now()), via: 'email', text }
      const addr = p.from?.value?.[0]?.address
      if (addr) e.contact = addr
      if (p.messageId) Object.defineProperty(e, 'draft', { value: { subject: subj, mid: p.messageId, refs: p.references || [] } }) // for scripts/replyDraft.mjs only; not enumerable, so never stored in KV
      if (m.threadId) e.link = `https://mail.google.com/mail/u/0/#all/${BigInt(m.threadId).toString(16).toLowerCase()}`
      const ics = (p.attachments || []).find((a) => /calendar/i.test(a.contentType || '') || /\.ics$/i.test(a.filename || ''))
      const tour = ics ? tourFromIcs(ics.content.toString('utf8')) : null
      if (tour) e.tour = tour
      found.push(e)
    }
    const confirms = await client.search({ from: 'noreply@email.streeteasy.com', subject: 'You Sent a Message About', since }, { uid: true })
    toLabel.push(...confirms)
    if (toLabel.length && !dry) {
      // Gmail label via X-GM-LABELS; adding one that's already there is a no-op. A failure here never blocks the replies.
      await client.messageFlagsAdd(toLabel, [LABEL], { uid: true, useLabels: true }).catch((err) => console.error('Apt.ai label failed:', err.message))
      // The confirmations also leave the inbox, marked read (Evan, 2026-12-21). Moving into the label's folder = label on, Inbox off.
      if (confirms.length) await client.messageFlagsAdd(confirms, ['\\Seen'], { uid: true }).then(() => client.messageMove(confirms, LABEL, { uid: true }))
        .catch((err) => console.error('Apt.ai move failed:', err.message))
    } else if (dry) console.log(`would label ${toLabel.length} inbox messages ${LABEL}, moving ${confirms.length} sent-message confirmations out of the inbox`)
    // Evan's own replies in the same threads (Sent Mail), so the site shows both sides.
    const sent = (await client.list()).find((b) => b.specialUse === '\\Sent')?.path || '[Gmail]/Sent Mail'
    await client.mailboxOpen(sent, { readOnly: true })
    const mine = await client.search({ ...SUBJECTS, since: new Date(Date.now() - WINDOW_DAYS * 864e5) }, { uid: true })
    for (const uid of mine) {
      const m = await client.fetchOne(uid, { source: true, threadId: true }, { uid: true })
      const p = await simpleParser(m.source)
      const sm = about(p.subject)
      const to = p.to?.value?.[0]?.address
      if (!sm || !to || /streeteasy\.com$/i.test(to)) continue
      const text = bodyOf(p, convert)
      if (!text) continue
      const e = { ...sm, from: displayName({ value: [p.to.value[0]] }), contact: to, date: iso(p.date || Date.now()), via: 'email', text, me: true }
      if (m.threadId) e.link = `https://mail.google.com/mail/u/0/#all/${BigInt(m.threadId).toString(16).toLowerCase()}`
      found.push(e)
    }
  } finally {
    await client.logout().catch(() => {})
  }
  return found
}

// The place a saved contact is named after ("Eva 90 Starr"): street number and name in the contact's own name. What the messages
// say never counts for a saved contact: friends talk about these addresses too, and the site is public.
function placeOfContact(name, places) {
  const n = addrKey(String(name || '').replace(/,/g, ' ')), near = places.filter((p) => { const short = p.lead.trim().replace(/ (ave|st|pl|rd|blvd|dr|ct|ln)$/, ''); return /^\d+\S* \S/.test(short) && new RegExp(`(^| )${short}(#| |$)`).test(n) })
  if (!near.length) return null
  return near.find((p) => p.k.includes('#') && ` ${n} `.includes(`#${p.k.split('#')[1]} `))?.a || (new Set(near.map((p) => p.k)).size === 1 ? near[0].a : '')
}

// The place a text names. addrKey stops at a comma, which in a text can come before the address ("Hi Ana, about 39 Suydam ...").
// hit: the unit they named, or the only one in that building; several units there and none named is not guessed (the card's picker is for that).
function placeIn(body, places) {
  const flat = addrKey(String(body).replace(/,/g, ' ')), near = places.filter((p) => p.lead && new RegExp(`(^| )${p.lead}(#| |$)`).test(flat))
  return { named: near.length > 0, hit: near.find((p) => ` ${flat} `.includes(` ${p.k} `)) || (new Set(near.map((p) => p.k)).size === 1 ? near[0] : null) }
}
let healed = 0 // saved texts that got their place from another message in the same chat

async function textReplies(current) {
  const db = join(TEXTS, 'texts.db')
  if (!existsSync(db)) return []
  const tmp = mkdtempSync(join(tmpdir(), 'replywatch-'))
  try {
    for (const ext of ['', '-wal', '-shm']) if (existsSync(db + ext)) copyFileSync(db + ext, join(tmp, `t.db${ext}`))
    const since = Date.now() - WINDOW_DAYS * 864e5
    // a = the other person's number (the chat's only participant), so Evan's own messages in the chat carry it too
    const sql = `select json_extract(c.participants, '$[0]') a, m.is_from_me me, m.date_ms d, m.text t, h.name n from messages m
      join chats c on c.guid = m.chat_guid left join handles h on h.address = json_extract(c.participants, '$[0]')
      where m.source='imessage' and m.reaction_type is null and m.date_ms > ${since} and m.text is not null
      and json_array_length(c.participants) = 1 order by m.date_ms`
    const r = spawnSync('sqlite3', ['-json', join(tmp, 't.db'), sql], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    if (r.status !== 0) throw new Error(`sqlite3 failed: ${r.stderr}`)
    let rows = r.stdout.trim() ? JSON.parse(r.stdout) : []
    let inquired = []
    try { const x = await fetch(`${BASE}/api/inquired`, { signal: AbortSignal.timeout(20_000) }); if (x.ok) inquired = await x.json() } catch { /* fall back to keywords only */ }
    const places = inquired.map((q) => q.address).filter(Boolean).map((a) => ({ a, k: addrKey(a), lead: addrKey(a).split('#')[0] }))
    const known = new Map() // numbers already in KV replies -> the address and name they were filed under
    for (const e of current) { // any entry's place and name, preferring a real one over blank / generic
      const d = digits(e.contact)
      if (e.via !== 'text' || !d) continue
      const k = known.get(d) || { address: '', from: 'Text message' }
      if (!k.address && e.address) k.address = e.address
      if (k.from === 'Text message' && e.from) k.from = e.from
      known.set(d, k)
    }
    for (const e of [...current].reverse()) { const k = e.via === 'text' && known.get(digits(e.contact)); if (k && !k.address) k.address = placeIn(e.text, places).hit?.a || '' }
    for (const e of current) { const a = e.via === 'text' && !e.address && known.get(digits(e.contact))?.address; if (a) { e.address = a; healed++ } }
    const chats = new Map() // number -> { address, from } once the chat counts
    const saved = new Map() // saved contacts named after a place
    for (const x of rows) if (x.n && !saved.has(x.a)) saved.set(x.a, placeOfContact(x.n, places))
    rows = rows.filter((x) => !x.n || saved.get(x.a) !== null || known.has(digits(x.a))) // every other saved contact is personal
    for (const x of rows) if (x.n && saved.get(x.a) !== null && digits(x.a).length === 10) { const k = known.get(digits(x.a)); known.set(digits(x.a), { address: k?.address || saved.get(x.a), from: k && k.from !== 'Text message' ? k.from : x.n }) }
    const out = []
    for (const row of rows) {
      const num = digits(row.a)
      if (num.length < 10) continue // short codes / alerts
      const body = String(row.t)
      const { hit, named } = placeIn(body, places)
      let c = chats.get(num)
      if (!c && (named || known.has(num))) chats.set(num, c = { address: '', from: 'Text message', ...known.get(num) })
      if (!c) { // not tied to a place yet: keep only their message that's about a viewing, nothing else from the chat
        if (!row.me && /\b(tour|showing|viewing|apartment)\b/i.test(body)) out.push({ address: '', from: 'Text message', contact: String(row.a), date: iso(row.d), via: 'text', site: '', text: body.trim().slice(0, MAX_TEXT) })
        continue
      }
      if (hit && !c.address) c.address = hit.a
      const e = { address: hit ? hit.a : c.address, from: c.from, contact: String(row.a), date: iso(row.d), via: 'text', site: '', text: body.trim().slice(0, MAX_TEXT) }
      if (row.me) e.me = true
      out.push(e)
    }
    return out
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// A calendar invite's DTSTART as New York local time `YYYY-MM-DDTHH:MM`; null when absent or unreadable.
function tourFromIcs(ics) {
  const m = /^DTSTART([^:\r\n]*):(\d{8})T(\d{6})(Z?)/m.exec(String(ics).replace(/\r?\n[ \t]/g, ''))
  if (!m) return null
  const [, params, d, t, z] = m
  const tzid = /TZID=([^;:]+)/.exec(params)?.[1]
  if (!z) return tzid && tzid !== 'America/New_York' && !/Eastern/i.test(tzid) ? null : `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${t.slice(0, 2)}:${t.slice(2, 4)}`
  const utc = new Date(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${t.slice(0, 2)}:${t.slice(2, 4)}:${t.slice(4, 6)}Z`)
  const f = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(utc).map((x) => [x.type, x.value]))
  return `${f.year}-${f.month}-${f.day}T${f.hour}:${f.minute}`
}

const textKey = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 30) // curly vs straight quotes, spacing
const digits = (s) => String(s || '').replace(/\D/g, '').slice(-10)
// Texts match on number + minute + start of text (some were entered by hand with times rounded to the minute); emails on address + time + side.
const dedupeKey = (e) => (e.via === 'text' ? `t|${digits(e.contact)}|${e.date.slice(0, 16)}|${textKey(e.me ? hidePrivate(e.text) : e.text)}` : `${addrKey(e.address)}|${e.date}|${e.via}|${e.me ? 'me' : ''}`)

// Places he messaged about that are not listings yet get added. A failure here never blocks the replies.
await addInquired({ dry }).catch((e) => console.error(`${iso(Date.now())} adding inquired listings failed: ${e.message}`))

try {
  const current = readReplies()
  const fresh = [...(await emailReplies()), ...(await textReplies(current))]
  const byKey = new Map(current.map((e) => [dedupeKey(e), e]))
  const added = []
  let filled = healed
  for (const e of fresh) {
    const old = byKey.get(dedupeKey(e))
    if (!old) { byKey.set(dedupeKey(e), e); added.push(e); continue }
    if (e.me && String(old.text).includes(HIDDEN) && !e.text.includes(HIDDEN)) { old.text = e.text; filled++ }
    for (const f of ['address', 'contact', 'link', 'tour']) if (e[f] && !old[f]) { old[f] = e[f]; filled++ } // only fill gaps, never overwrite hand-set fields
  }
  // Tour times agreed in the messages themselves (scripts/tourTalk.mjs), redone over every stored conversation each run
  const all = [...added, ...current].sort((a, b) => b.date.localeCompare(a.date))
  const talked = deriveTours(all)
  console.log(`${iso(Date.now())} KV has ${current.length}, found ${fresh.length} recent, ${added.length} new, ${filled} fields filled, ${talked} tour times from messages`)
  // New landlord emails from the last day that Evan hasn't answered get a Gmail draft (scripts/replyDraft.mjs, detached so this job stays fast).
  const jobs = added.filter((e) => e.draft && !e.me && Date.now() - Date.parse(e.date) < 864e5 && !all.some((x) => x.me && addrKey(x.address) === addrKey(e.address) && x.date > e.date))
    .map((e) => ({ address: e.address, from: e.from, contact: e.contact, date: e.date, text: e.text, ...e.draft }))
  if (jobs.length && dry) console.log(`  would draft replies for: ${jobs.map((j) => j.address).join(', ')}`)
  else if (jobs.length) {
    const jf = join(mkdtempSync(join(tmpdir(), 'aptjobs-')), 'jobs.json')
    writeFileSync(jf, JSON.stringify(jobs))
    const logf = openSync(join(homedir(), 'Library', 'Logs', 'apartment-hunt-reply-draft.log'), 'a')
    spawn(process.execPath, [join(root, 'scripts', 'replyDraft.mjs'), jf], { cwd: root, detached: true, stdio: ['ignore', logf, logf] }).unref()
    console.log(`  drafting replies for: ${jobs.map((j) => j.address).join(', ')}`)
  }
  if (!added.length && !filled && !talked) process.exit(0)
  const merged = all.filter((e, i) => i < KEEP || e.tour || e.offer)
  if (dry) {
    for (const e of all.filter((x) => x.tsrc === 'talk')) console.log(`  ${e.tour ? 'tour ' + e.tour : e.cancel ? 'CANCELLED' : 'pending ' + e.offer} | ${e.address || e.contact} | ${e.me ? 'me' : 'them'}: ${e.text.replace(/\s+/g, ' ').slice(0, 70)}`)
    for (const e of added) console.log(`  + ${e.date} ${e.via}${e.me ? ' (me)' : ''} | ${e.address || '(no address)'} | ${e.from} | ${e.contact ? 'contact ' : ''}${e.link ? 'link ' : ''}${e.tour || ''} | ${e.text.replace(/\s+/g, ' ').slice(0, 80)}`)
    console.log(`dry run: would write ${merged.length} entries (${JSON.stringify(merged).length} bytes)`)
    process.exit(0)
  }
  const dir = mkdtempSync(join(tmpdir(), 'replywatch-'))
  try {
    const file = join(dir, 'replies.json')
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
