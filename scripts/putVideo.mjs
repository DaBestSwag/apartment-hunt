// Puts a walkthrough video in Cloudflare KV for /api/video/<id> (see VIDEOS in public/app.js). The repo is public, so videos never go in it.
// node scripts/putVideo.mjs <video.mp4> <still.jpg> [--local]   prints the two ids. The video: H.264, "faststart", without its location (ffmpeg -map_metadata -1).
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { exec } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const [mp4, jpg] = process.argv.slice(2), where = process.argv.includes('--local') ? '--local' : '--remote', PIECE = 2 * 1024 * 1024
const id = (b) => createHash('sha256').update(b).digest('hex').slice(0, 24)
const v = readFileSync(mp4), p = readFileSync(jpg), dir = mkdtempSync(join(tmpdir(), 'putvideo-'))
let n = 0
const put = (key, value) => new Promise((ok, no) => {
  const f = join(dir, String(n++)); writeFileSync(f, value)
  exec(`npx wrangler kv key put "${key}" --path "${f}" --binding STATE ${where}`, (e, out, err) => (e ? no(new Error(err || out)) : ok()))
})
try {
  const jobs = [[`photo:${id(p)}`, p]]
  for (let i = 0; i * PIECE < v.length; i++) jobs.push([`video:${id(v)}:${i}`, v.subarray(i * PIECE, (i + 1) * PIECE)])
  await Promise.all([1, 2, 3, 4].map(async () => { while (jobs.length) await put(...jobs.shift()) }))
  await put(`video:${id(v)}`, JSON.stringify({ size: v.length, piece: PIECE })) // last: until it's there the video doesn't exist
  console.log(`video ${id(v)} (${(v.length / 1e6).toFixed(1)} MB), still ${id(p)}`)
} finally { rmSync(dir, { recursive: true, force: true }) }
