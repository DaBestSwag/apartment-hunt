// Every 3 hours on Evan's Mac (launchd com.evan.apartment-hunt-saves): reads his Facebook Marketplace saves and puts them in 14H Buy. No AI.
// It only runs the steps in scripts/BUY-SCAN.md, "Evan's Facebook saves": buy-browse.mjs saved -> merge --dry -> merge -> save -> check the site.
//   node scripts/buy-saves.mjs            one turn
//   node scripts/buy-saves.mjs --dry      reads and compares, saves nothing (a login page or CAPTCHA still pauses the job)
// Skips its turn while the Messenger sync or the furniture scan is busy. Saves nothing if the saved page looks half read (under 80% of last time's saves) or the total would fall.
// Login page, CAPTCHA or "too fast": it tells Evan and pauses itself. To start it again: delete .feedback-cache/buy-scan/saves-paused
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), CACHE = join(ROOT, '.feedback-cache'), DIR = join(CACHE, 'buy-scan'), WORK = join(DIR, 'saves-job'); // WORK: the merges write their .buy-finds.json here, not over the daily scan's
const SITE = 'https://apartment-hunt.evanhaacke.workers.dev', PAUSED = join(DIR, 'saves-paused'), PAGE = join(DIR, 'saved.json'), OUT = join(WORK, '.buy-finds.json'), COUNT = join(WORK, 'page-count'), dry = process.argv.includes('--dry');
const log = (s) => console.log(new Date().toLocaleString('sv'), s), nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
const alert = (text) => { const s = text.replace(/\x1b\[[\d;]*m/g, ''); log(s); fs.appendFileSync(join(CACHE, 'home-inbox.md'), `\n## ${new Date().toISOString().slice(0, 19)} Facebook saves, 3-hour job\n${s}\n`); spawnSync('osascript', ['-e', 'on run argv', '-e', 'display notification (item 1 of argv) with title "Facebook saves"', '-e', 'end run', s]); };
const running = (re) => (spawnSync('pgrep', ['-f', re], { encoding: 'utf8' }).stdout || '').split('\n').some((p) => p && +p !== process.pid), age = (f) => { try { return Date.now() - fs.statSync(f).mtimeMs; } catch { return Infinity; } };
const run = (cmd, args, cwd = ROOT, minutes = 20) => { const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: minutes * 60_000 }); return { code: r.status ?? 1, out: `${r.stdout || ''}${r.stderr || ''}${r.error ? r.error.message : ''}` }; };
const live = async () => { const r = await fetch(SITE + '/api/buy-finds', { signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Error(`the site answered ${r.status}`); return (await r.json()).list; };
const merge = (...more) => { const r = run(process.execPath, [join(ROOT, 'scripts', 'buy-finds.mjs'), 'merge', PAGE, ...more], WORK); if (r.code) throw new Error(`the merge failed: ${r.out.slice(-300)}`); return { ...r, list: JSON.parse(fs.readFileSync(OUT, 'utf8')).list }; };

/* Why this turn is skipped, or ''. The scan's own reading, checking and saving goes on for a while after its browser part: 45 minutes after its last page counts as busy. */
function scanning() {
  if (running('buy-browse\\.mjs (scan|saved)') || running('buy-finds\\.mjs merge') || age(join(DIR, 'progress.json')) < 45 * 60_000) return 'the furniture scan is running or has just finished reading';
  return '';
}
function busy() {
  if (running('(^|/)node ([^ ]*/)?buy-saves\\.mjs')) return 'another run of this job is still going';
  if (running('(^|/)node messenger-sync\\.js')) return 'the Messenger sync is running';
  if (fs.existsSync(join(homedir(), 'texts-bot', '.login-pause'))) return 'Evan is signing in to the Facebook window';
  return scanning();
}

async function turn() {
  if (fs.existsSync(PAUSED)) { log(`paused: ${fs.readFileSync(PAUSED, 'utf8').trim()}`); return 3; }
  const why = busy(); if (why) { log(`skipped: ${why}`); return 0; }
  fs.mkdirSync(WORK, { recursive: true }); fs.rmSync(PAGE, { force: true }); // an old copy can never be merged by mistake
  const b = run(process.execPath, ['scripts/buy-browse.mjs', 'saved'], ROOT, 90); // it waits for a Messenger sync by itself, and being cut off would leave its tab open
  if (b.code === 3 && /Evan is signing in/.test(b.out)) { log('skipped: Evan is signing in to the Facebook window'); return 0; }
  if (b.code === 3) { const s = b.out.match(/STOPPED.*/)?.[0] || 'Facebook needs Evan'; fs.writeFileSync(PAUSED, `${new Date().toLocaleString('sv')} ${s}\n`); alert(`${s}. Nothing was saved and the 3-hour job is paused.`); return 3; }
  if (b.code || !fs.existsSync(PAGE)) throw new Error(`the saves could not be read: ${b.out.trim().split('\n').at(-1)}`);
  const page = JSON.parse(fs.readFileSync(PAGE, 'utf8')).saved.length, was = (await live()).length, wrong = (m) => (/SAVES LEFT ALONE/.test(m.out) ? 'more than half of the earlier saves are missing from the page' : m.list.length < was ? `the total would fall from ${was} to ${m.list.length}` : '');
  const last = fs.existsSync(COUNT) ? +fs.readFileSync(COUNT, 'utf8') : 0; // saves on the page the last time it was read in full
  if (page < last * 0.8) throw new Error(`not saved: only ${page} saves on the page, ${last} last time, so it was probably not read to the end (if Evan really unsaved that many, delete ${COUNT})`);
  const test = merge('--dry'); if (wrong(test)) throw new Error(`not saved: ${wrong(test)}`);
  const counts = (m) => `${m.out.split('\n').find((l) => l.startsWith('{ new:'))?.split(' with a size')[0]}, ${page} on the page, ${m.list.filter((f) => f.sv).length} marked saved`;
  if (dry) { log(`dry: ${counts(test)}`); return 0; }
  const late = scanning(); if (late) { log(`skipped before saving: ${late}`); return 0; }
  const m = merge(); if (wrong(m)) throw new Error(`not saved: ${wrong(m)}`);
  const put = run('npx', ['--yes', 'wrangler', 'kv', 'key', 'put', 'buy.finds', '--path', OUT, '--binding', 'STATE', '--remote']); if (put.code) throw new Error(`the site did not take the list: ${put.out.slice(-300)}`);
  const want = JSON.parse(fs.readFileSync(OUT, 'utf8')).t;
  for (let i = 0; i < 12; i++) { await nap(15_000); const r = await fetch(SITE + '/api/buy-finds', { signal: AbortSignal.timeout(30_000) }).then((x) => x.json()).catch(() => null); if (r?.t >= want && r.list.length >= m.list.length) { fs.writeFileSync(COUNT, String(page)); log(`ok: ${counts(m)}, live on the site`); return 0; } }
  throw new Error('saved, but the site still shows the old list after 3 minutes');
}
try { process.exitCode = await turn(); } catch (e) { (dry ? log : alert)(`This turn failed: ${e.message}. ${dry ? 'Nothing was saved' : 'It tries again in 3 hours'}.`); process.exitCode = 1; }
