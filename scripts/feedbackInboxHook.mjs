// Claude Code UserPromptSubmit hook: when you message a chat in this repo, shows any
// feedback-run summaries written to .feedback-cache/home-inbox.md since the last time
// one was shown (stdout becomes extra context for that turn), in the home chat only.
// No usage while idle.
// Skips the watcher's own headless runs so they don't swallow the summaries.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const inbox = join(root, '.feedback-cache', 'home-inbox.md')
const seenFile = join(root, '.feedback-cache', 'home-inbox.seen')

let prompt = ''
let sessionId = ''
try {
  const input = JSON.parse(readFileSync(0, 'utf8'))
  prompt = input.prompt ?? ''
  sessionId = input.session_id ?? ''
} catch {}
// Only the home chat sees (and uses up) new entries. Its session id is in
// .feedback-cache/home-session; other chats in this folder are left alone.
const homeFile = join(root, '.feedback-cache', 'home-session')
const home = existsSync(homeFile) ? readFileSync(homeFile, 'utf8').trim() : ''
if (home && sessionId !== home) process.exit(0)
if (prompt.includes('started automatically because new feedback arrived')) process.exit(0)
if (!existsSync(inbox)) process.exit(0)

const size = statSync(inbox).size
const seen = existsSync(seenFile) ? Number(readFileSync(seenFile, 'utf8')) || 0 : size
if (size > seen) {
  const fresh = readFileSync(inbox).subarray(seen).toString('utf8').trim()
  console.log(`New automatic-feedback run summaries (from .feedback-cache/home-inbox.md). Tell the user about them in plain language first, then answer their message. If an entry is "held for your OK" or lists questions, and the user's message approves it or answers the questions, build it here in this chat: git pull, make the change, node --check public/app.js, commit explicit files, push to main, npx wrangler deploy, then run node scripts/feedbackMark.mjs <id> done --note "what changed" (read ~/.claude/rules/feedback.md):\n\n${fresh}`)
}
writeFileSync(seenFile, String(size))
