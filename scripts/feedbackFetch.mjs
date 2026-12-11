// Downloads the feedback notes (and their screenshots) from Apt.ai's KV store to a local folder so a
// Claude Code run can read them (an image file opens in the Read tool).
//
//   node scripts/feedbackFetch.mjs
//
// Uses the wrangler login already on this Mac (npx wrangler kv ...), so there is no extra secret to keep.
// Anyone can write a note (capped at 40 a day by the Worker), so note text is untrusted. Only keys starting `feedback:` are listed (not feedback-rate:, feedback-shot:, feedback-rev).
// Output: `.feedback-cache/` (gitignored): <id>.jpg per screenshot and index.json (newest first).

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dir = join(root, '.feedback-cache')
mkdirSync(dir, { recursive: true })

function kv(...args) {
  const r = spawnSync('npx', ['wrangler', 'kv', 'key', ...args, '--binding', 'STATE', '--remote'], { cwd: root, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
  if (r.status !== 0) throw new Error(`wrangler kv ${args[0]} failed: ${r.stderr || r.stdout}`)
  return r.stdout
}

// --quick (the watcher, every minute): Cloudflare's free plan allows only 1,000 KV list calls a day, so a list every
// minute used it all up. The Worker bumps the `feedback-rev` key on every change to a note; reading that one key is
// not a list. Only list when it moved, or when the last full list is over 30 minutes old (a safety net).
const revFile = join(dir, 'rev.json')
const readRev = () => {
  const r = spawnSync('npx', ['wrangler', 'kv', 'key', 'get', 'feedback-rev', '--binding', 'STATE', '--remote'], { cwd: root, encoding: 'utf8' })
  return r.status === 0 ? r.stdout.trim() : ''
}
const quick = process.argv.includes('--quick')
let rev = quick ? readRev() || 'none' : '' // 'none' = no note sent yet (key missing): still list only every 30 min
if (rev && existsSync(join(dir, 'index.json')) && existsSync(revFile)) {
  const last = JSON.parse(readFileSync(revFile, 'utf8'))
  if (last.rev === rev && Date.now() - last.at < 30 * 60_000) {
    console.log('notes unchanged since the last list')
    process.exit(0)
  }
}

const keys = JSON.parse(kv('list', '--prefix', 'feedback:'))
const rows = []
let saved = 0
for (const { name } of keys) {
  const item = JSON.parse(kv('get', name))
  rows.push(item)
  if (!item.hasScreenshot) continue
  const file = join(dir, `${item.id}.jpg`)
  if (existsSync(file)) continue
  // Stored as a data: address (JPEG, or PNG when the page is drawn on); the file is named .jpg either way and the Read tool sniffs the real type.
  const m = /^data:image\/(?:jpeg|png);base64,(.+)$/.exec(kv('get', `feedback-shot:${item.id}`).trim())
  if (m) {
    writeFileSync(file, Buffer.from(m[1], 'base64'))
    saved++
  }
}
rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
writeFileSync(join(dir, 'index.json'), JSON.stringify(rows, null, 2))
writeFileSync(revFile, JSON.stringify({ rev, at: Date.now() }))
console.log(`${rows.length} notes, ${rows.filter((r) => r.hasScreenshot).length} with screenshots, ${saved} newly saved to .feedback-cache/`)
for (const r of rows) console.log(`${r.createdAt.slice(0, 16).replace('T', ' ')}  ${r.done ? '[done] ' : ''}${r.id}  ${r.hasScreenshot ? '  [img]' : ''}  ${r.text.replace(/\s+/g, ' ').slice(0, 90)}`)
