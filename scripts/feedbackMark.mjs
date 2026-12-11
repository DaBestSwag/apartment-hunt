// Records what happened to one feedback note. Used by the watcher's runs and by the home chat.
//
//   node scripts/feedbackMark.mjs <id> doing
//   node scripts/feedbackMark.mjs <id> done [--note "what changed"]
//   node scripts/feedbackMark.mjs <id> needs-answer [--held] --note "question"
//   node scripts/feedbackMark.mjs <id> new            (back to the queue: clears doing, needs-answer, held)
//
// States live in .feedback-cache/ (gitignored) of the MAIN folder (FEEDBACK_CACHE overrides, so a run in a
// worktree still writes there): states.json {id: {doing?, needsAnswer?, held?, at}} and notes/<id>.md.
// `done` also sets done:true on the note's own KV key (feedback:<id>) and bumps feedback-rev. No other state
// is ever written to KV, and no other key is touched. Uses the wrangler login on this Mac.

import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cache = process.env.FEEDBACK_CACHE || join(root, '.feedback-cache')
const [id, state, ...rest] = process.argv.slice(2)
const noteAt = rest.indexOf('--note')
const note = noteAt >= 0 ? rest[noteAt + 1] : ''
const held = rest.includes('--held')

if (!/^[0-9]{13}-[a-z0-9]{6}$/.test(id || '') || !['read', 'doing', 'done', 'needs-answer', 'new'].includes(state)) {
  console.error('usage: feedbackMark.mjs <id> read|doing|done|needs-answer|new [--held] [--note "text"]')
  process.exit(2)
}

const kv = (...args) => spawnSync('npx', ['wrangler', 'kv', 'key', ...args, '--binding', 'STATE', '--remote'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })

mkdirSync(join(cache, 'notes'), { recursive: true })
const statesFile = join(cache, 'states.json')
const states = existsSync(statesFile) ? JSON.parse(readFileSync(statesFile, 'utf8')) : {}
const at = new Date().toISOString()
if (state === 'read') {
  // nothing local to record
} else if (state === 'doing') states[id] = { doing: true, at }
else if (state === 'needs-answer') states[id] = { needsAnswer: true, ...(held ? { held: true } : {}), at }
else delete states[id]
if (state !== 'read') writeFileSync(statesFile, JSON.stringify(states, null, 2))
if (note) appendFileSync(join(cache, 'notes', `${id}.md`), `- ${at} [${state}] ${note.replace(/\s+/g, ' ')}\n`)

// Only `done` touches KV: it rewrites feedback:<id> with done:true (nothing else) and bumps feedback-rev.
if (state === 'done') {
  const got = kv('get', `feedback:${id}`)
  if (got.status !== 0) {
    console.error(`could not read the note from KV: ${got.stderr || got.stdout}`)
    process.exit(1)
  }
  const item = JSON.parse(got.stdout)
  if (!item.done) {
    const put = kv('put', `feedback:${id}`, JSON.stringify({ ...item, done: true }))
    if (put.status !== 0) {
      console.error(`could not write the note to KV: ${put.stderr || put.stdout}`)
      process.exit(1)
    }
    kv('put', 'feedback-rev', String(Date.now())) // tells the watcher the notes changed (see feedbackFetch.mjs --quick)
  }
}
console.log(`${id} -> ${state}`)
