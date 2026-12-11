// Screenshots of the built app at phone, iPad and desktop width, for the feedback
// runs' on-screen check. Uses the Chrome already on this Mac through its debugging
// port (Node's built-in WebSocket); no extra packages.
//
//   node scripts/feedbackShots.mjs --url "http://127.0.0.1:8799/" --out <dir> [--js "<code>"] [--name <prefix>]
//
// Needs `npx wrangler dev --port <port> --ip 127.0.0.1` (local KV, no real data touched).
// --storage  localStorage entries to set before the page loads, as JSON (values are stored as JSON text)
// --js    extra code run in the page after it loads (e.g. click [data-v="list"] to open the List tab)
// Writes <out>/<name>-phone.png, -ipad.png, -desktop.png and prints their paths.
// Also fails (exit code 1, "PAGE ERRORS" on stderr) if the page throws, logs a console error, or draws nothing:
// a screenshot of a crashed or blank app must never count as a pass (a hooks crash once shipped this way).

import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 ? process.argv[i + 1] : fallback
}
const url = arg('url', 'http://127.0.0.1:8799/')
const out = arg('out', '.')
const extraJs = arg('js', '')
const storage = arg('storage', '')
const name = arg('name', 'shot')
const SIZES = [
  { key: 'phone', width: 393, height: 852, mobile: true, scale: 3 },
  { key: 'ipad', width: 820, height: 1180, mobile: true, scale: 2 },
  { key: 'desktop', width: 1440, height: 900, mobile: false, scale: 1 },
]
const CHROME =`${process.env.HOME}/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`
const PORT = Number(arg('cdp', 9334))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

mkdirSync(out, { recursive: true })
const profile = mkdtempSync(join(tmpdir(), 'feedback-shots-'))
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--hide-scrollbars', 'about:blank'], {
  stdio: 'ignore',
})

try {
  let target
  for (let i = 0; i < 50 && !target; i++) {
    await sleep(200)
    try {
      target = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page')
    } catch {}
  }
  if (!target) throw new Error('Chrome did not start')

  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)))
  let id = 0
  const waiting = new Map()
  const problems = []
  let sizeKey = ''
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data)
    if (m.method === 'Runtime.exceptionThrown') {
      const d = m.params.exceptionDetails
      problems.push(`${sizeKey}: uncaught ${d.exception?.description?.split('\n')[0] ?? d.text}`)
    } else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') {
      problems.push(`${sizeKey}: console.error ${m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').split('\n')[0].slice(0, 200)}`)
    }
    if (m.id && waiting.has(m.id)) {
      const { resolve, reject } = waiting.get(m.id)
      waiting.delete(m.id)
      m.error ? reject(new Error(m.error.message)) : resolve(m.result)
    }
  }
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      waiting.set(++id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
  const evaluate = (expression) => send('Runtime.evaluate', { expression, awaitPromise: true })

  await send('Page.enable')
  await send('Runtime.enable')
  for (const s of SIZES) {
    await send('Emulation.setDeviceMetricsOverride', { width: s.width, height: s.height, deviceScaleFactor: s.scale, mobile: s.mobile })
    await send('Emulation.setTouchEmulationEnabled', { enabled: s.mobile })
    sizeKey = s.key
    await send('Page.navigate', { url })
    await sleep(1500)
    if (storage) {
      await evaluate(`for (const [k, v] of Object.entries(${storage})) localStorage.setItem(k, JSON.stringify(v))`)
      await send('Page.reload')
      await sleep(1500)
    }
    await sleep(2500) // the page loads listings; give the first paint and animations time
    if (extraJs) {
      await evaluate(extraJs)
      await sleep(1200)
    }
    const drawn = await evaluate(`document.body?.children.length ? document.querySelectorAll('#tabs button').length : 0`)
    if (!drawn.result.value) problems.push(`${s.key}: the page drew nothing (blank screen)`)
    const { data } = await send('Page.captureScreenshot', { format: 'png' })
    const file = join(out, `${name}-${s.key}.png`)
    writeFileSync(file, Buffer.from(data, 'base64'))
    console.log(file)
  }
  ws.close()
  if (problems.length) {
    console.error(`PAGE ERRORS (fix these before shipping; the screenshots above show a broken page):\n${[...new Set(problems)].join('\n')}`)
    process.exitCode = 1
  }
} finally {
  chrome.kill()
  await sleep(300)
  rmSync(profile, { recursive: true, force: true })
}
