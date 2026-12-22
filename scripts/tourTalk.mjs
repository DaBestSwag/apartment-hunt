// Tour times from what people actually wrote (texts and emails), no AI. Used by replyWatch.mjs.
// A wrong tour is worse than a missing one (it becomes a P1 line in Upcoming and later moves the card to Visited), so:
//   - tour  = one side proposes ONE time and the other side's next message agrees ("yea that works", "perfect"),
//             or the landlord states a booked time ("See you tomorrow at 1pm", "you're confirmed for Tue 12/22 at 1:00").
//   - offer = the landlord proposed one time and nobody has said no yet (the site shows it as "Pending tour" with a Set button).
//   - cancel = a later message calls it off ("so sorry, I'll come down with something", "need to reschedule"): the site and
//             Upcoming then show no tour for that place until a new time is agreed.
//   - Messages with several times ("tours at 1, 3:30 and 6:30") are availability lists, not proposals: skipped.
//   - Days are worked out in New York time from the message's own date; "tomorrow" means the day after that message.
// A time set or removed by hand on the site always wins over this.

const ZONE = 'America/New_York'
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (n) => String(n).padStart(2, '0')

/** The New York calendar day of an instant: { y, m, d, wd } (m 1-12, wd 0 = Sunday). */
function nyDay(date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: ZONE, year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short' })
    .formatToParts(new Date(date)).map((x) => [x.type, x.value]))
  return { y: +p.year, m: +p.month, d: +p.day, wd: DAYS.indexOf(p.weekday.slice(0, 3).toLowerCase()) }
}
const addDays = ({ y, m, d }, n) => { const t = new Date(Date.UTC(y, m - 1, d + n)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() } }
const dayStr = ({ y, m, d }) => `${y}-${pad(m)}-${pad(d)}`
const nyClock = (date) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(date))

/** Only the new part of an email: quoted history and signatures go. */
export function freshText(text) {
  return String(text || '')
    .split(/\n?\s*On (?:[A-Z][a-z]{2},? )?[A-Z][a-z]{2,8}\.? \d{1,2},? \d{4}[^\n]{0,120}wrote:|\n-{2,}\s*Original Message|\n_{5,}|\nFrom: |\nSent from my /i)[0]
    .replace(/https?:\/\/\S+/g, ' ')
}

/** The day a message talks about, relative to the day it was sent; null when it names none. */
export function dayIn(text, sent) {
  const t = ` ${text.toLowerCase()} `
  const base = nyDay(sent)
  let m = t.match(/\b(1[0-2]|0?[1-9])\/([12]\d|3[01]|0?[1-9])(?:\/\d{2,4})?\b/) // 12/22
  if (m) return pickYear(base, +m[1], +m[2])
  m = t.match(new RegExp(`\\b(${MONTHS.join('|')})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`)) // Dec 22nd
  if (m) return pickYear(base, MONTHS.indexOf(m[1]) + 1, +m[2])
  if (/\b(tomorrow|tmrw?|tmr|tomorow|tommorow)\b/.test(t)) return dayStr(addDays(base, 1))
  if (/\b(today|tonight|this (afternoon|evening|morning))\b/.test(t)) return dayStr(base)
  m = t.match(/\b(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat)(day|nesday|sday|rsday|urday)?\b/)
  if (m) { const wd = DAYS.indexOf(m[1].slice(0, 3)); return dayStr(addDays(base, (wd - base.wd + 7) % 7)) }
  return null
}
function pickYear(base, mo, d) { // a date in the past by more than a few days means next year
  const y = mo < base.m - 1 ? base.y + 1 : base.y
  return `${y}-${pad(mo)}-${pad(d)}`
}

/** Every clock time in a message, as "HH:MM" (tour hours only: 8am to 9pm). */
export function timesIn(text) {
  const t = ` ${text.toLowerCase().replace(/\b(\d{1,2})\s*[.;]\s*(\d{2})\b/g, '$1:$2')} `
    // a range means its start: "3-3:30" -> 3, "between 2 and 2:30pm" -> 2pm, "12 to 1" -> 12
    .replace(/\b(between\s+)?(\d{1,2}(?::[0-5]\d)?)\s*(a\.?m\.?|p\.?m\.?)?\s*(?:-|–|to|and)\s*\d{1,2}(?::[0-5]\d)?\s*(a\.?m\.?|p\.?m\.?)?(?![\d/:])/g,
      (all, btw, start, ap1, ap2) => (/(-|–)/.test(all) || btw || / to /.test(all) ? ` at ${start}${ap1 || ap2 || ''} ` : all))
  const out = new Set()
  if (/\bnoon\b/.test(t)) out.add('12:00')
  // 1:30, 1:30pm, 1pm, 1 pm, "at 1", "@ 6:30". A bare number only counts after at/@/around/by/for (not "14 Harrison", "2 bed").
  const re = /(\bat\s+|@\s*|\baround\s+|\bby\s+|\bfor\s+|\b)(\d{1,2})(?::([0-5]\d))?\s*(a\.?m\.?|p\.?m\.?)?(?![\d/:])/g
  for (const m of t.matchAll(re)) {
    const [, lead, hh, mm, ap] = m
    if (!mm && !ap && !lead.trim()) continue
    let h = +hh
    if (h < 1 || h > 12) continue
    const after = t.slice(m.index + m[0].length, m.index + m[0].length + 12)
    if (!ap && /^\s*(bed|bd|br|bath|ba|min|minute|hour|hr|day|week|month|person|people|unit|floor|st\b|nd\b|rd\b|th\b|%|\$|k\b)/.test(after)) continue
    if (ap?.startsWith('p') && h < 12) h += 12
    else if (ap?.startsWith('a') && h === 12) h = 0
    else if (!ap && h >= 1 && h <= 8) h += 12 // "at 6:30" means evening; tours aren't at 6:30am
    if (h < 8 || h > 21) continue
    out.add(`${pad(h)}:${mm || '00'}`)
  }
  return [...out]
}

const YES = /\b(yes|yea|yeah|yep|yup|sure|works|work for me|perfect|great|sounds good|see you|see u|confirm(?:ed|ing)|(?:that'?s|is|are) (?:fine|good|ok|okay|perfect)|ok|okay|i'?ll be there|will be there|booked|scheduled|deal|absolutely|definitely)\b|👍/i
const NO = /\b(no|not|can'?t|cannot|unavailable|won'?t|isn'?t|doesn'?t|don'?t|busy|unfortunately|instead|another time|reschedule)\b/i
const MAYBE = /\b(waiting (for|on|to hear)|let me (check|confirm|ask|see)|(will|i'?ll|need to|have to) (check|confirm|ask)|get back to you)\b/i // "Ok, waiting for the tenant to confirm" isn't a yes yet
const CANCEL = /\b(cancel(l?ed|ling)?|can'?t make it|won'?t be able to make|unable to make|come down with|coming down with|feeling sick|i'?m sick|(have|need) to (re)?schedule|postpone|push (it|the tour) back)\b/i
const BOOKED = /\b(see you|see u|confirmed|you'?re (all )?set|booked|scheduled (you|it|for)|i'?ll (meet|see) you|meet you (there|at))\b/i

/**
 * thread: one place's messages (any order): { date (ISO), me (bool), text }. Returns per-message results to write:
 * Map(index in the given array -> { tour } | { offer }).
 */
export function talkTours(thread, now = new Date()) {
  const msgs = thread.map((e, i) => ({ i, date: e.date, me: !!e.me, text: freshText(e.text) })).sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
  const out = new Map()
  let lastDay = null, lastDayAt = 0, bookedDay = null, booked = thread.some((e) => e.tour && e.tsrc !== 'talk') // a calendar invite counts as booked
  const props = [] // open proposals: { at: 'YYYY-MM-DDTHH:MM', me, k (position) }
  msgs.forEach((m, k) => {
    const named = dayIn(m.text, m.date)
    const sentAt = Date.parse(m.date)
    if (named) { lastDay = named; lastDayAt = sentAt }
    const times = timesIn(m.text)
    // a day said a little earlier in the chat ("What time works tomorrow?" ... "Does 12pm work?") carries over for 24 hours
    const day = named || (lastDay && sentAt - lastDayAt < 864e5 ? lastDay : null)
    const sentLocal = `${dayStr(nyDay(m.date))}T${nyClock(m.date)}`
    let when = times.length === 1 && day ? `${day}T${times[0]}` : null
    // No day named and the carried-over one is already past ("...wasn't available today" the night before): they mean the booked day
    if (times.length === 1 && !named && !(when > sentLocal) && bookedDay) when = `${bookedDay}T${times[0]}`
    const future = when && when > sentLocal
    // The other side answering an open proposal
    // Called off (either side): the tour so far no longer stands, until a new time is agreed
    if (booked && !future && CANCEL.test(m.text)) { out.set(m.i, { cancel: true }); booked = false; bookedDay = null; props.length = 0; return }
    const open = props.findLast((p) => p.me !== m.me && k - p.k <= 3)
    if (open && !future) {
      if (NO.test(m.text) && !YES.test(m.text.replace(NO, ''))) { props.length = 0; return } // turned down
      if (YES.test(m.text) && !MAYBE.test(m.text)) { out.set(m.i, { tour: open.at }); booked = true; bookedDay = open.at.slice(0, 10); props.length = 0; return }
    }
    if (!future || times.length !== 1) return
    if (!m.me && BOOKED.test(m.text)) { out.set(m.i, { tour: when }); booked = true; bookedDay = when.slice(0, 10); props.length = 0; return } // "See you tomorrow at 1pm"
    if (open && open.at === when && YES.test(m.text) && !MAYBE.test(m.text) && !NO.test(m.text.replace(/\bno (problem|prob|worries)\b/gi, '')) && !/\?/.test(m.text)) { out.set(m.i, { tour: when }); booked = true; bookedDay = when.slice(0, 10); props.length = 0; return } // "yes 12 works"
    props.push({ at: when, me: m.me, k, i: m.i })
  })
  // Their proposal nobody answered (yet): pending, while it's still ahead
  const nowLocal = `${dayStr(nyDay(now))}T${nyClock(now)}`
  const last = props.findLast((p) => !p.me)
  if (last && last.at > nowLocal && !booked) out.set(last.i, { offer: last.at })
  return out
}

const ADDR_SUF = { avenue: 'ave', av: 'ave', street: 'st', place: 'pl', road: 'rd', boulevard: 'blvd', drive: 'dr', court: 'ct', lane: 'ln' }
const addrKey = (a) => String(a || '').toLowerCase().split(',')[0].replace(/\b(apt|apartment|unit)\b\.?|#/g, ' # ').replace(/[^a-z0-9# ]/g, ' ')
  .split(/\s+/).filter(Boolean).map((w) => ADDR_SUF[w] || w).join(' ').replace(/ # /g, '#').replace(/#\s*$/, '')
const digits = (s) => String(s || '').replace(/\D/g, '').slice(-10)

/**
 * Re-reads every stored conversation (emails and texts of the same place together) and writes `tour` / `offer` on the
 * message that settled it, marked `tsrc: 'talk'`. Times from calendar invites are never touched; earlier guesses
 * from this reader are redone each run. Returns how many entries changed.
 */
export function deriveTours(entries, now = new Date()) {
  const before = new Map(entries.map((e) => [e, JSON.stringify([e.tour, e.offer, e.cancel, e.tsrc])]))
  for (const e of entries) if (e.tsrc === 'talk') { delete e.tour; delete e.offer; delete e.cancel; delete e.tsrc }
  const placeOf = new Map() // a sender's other messages tell which place a blank-address text is about (same as the site)
  for (const e of entries) if (e.address && digits(e.contact) && !placeOf.has(digits(e.contact))) placeOf.set(digits(e.contact), e.address)
  const threads = new Map()
  for (const e of entries) {
    const k = addrKey(e.address || placeOf.get(digits(e.contact)) || '') || `tel:${digits(e.contact)}`
    if (!threads.has(k)) threads.set(k, [])
    threads.get(k).push(e)
  }
  for (const t of threads.values()) {
    for (const [i, v] of talkTours(t, now)) {
      const e = t[i]
      if ((v.tour || v.offer) && (e.tour || e.offer)) continue // an invite's time stays as it is
      Object.assign(e, v, { tsrc: 'talk' })
    }
  }
  return entries.filter((e) => before.get(e) !== JSON.stringify([e.tour, e.offer, e.cancel, e.tsrc])).length
}
