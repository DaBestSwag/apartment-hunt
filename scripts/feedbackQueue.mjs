const QUIET_MS = 90_000
const MAX_WAIT_MS = 5 * 60_000
const isHeld = (row) => !row.answer && row.text.trimStart().startsWith('$')

/** Handled-key for a note's answer, so an answered note is built once more (the note's own id is already handled). */
export const answerKey = (id) => `${id}+a`
const isAnswered = (row, handledIds) => Boolean(row.answer) && !handledIds.has(answerKey(row.id))

export function feedbackBatch(rows, states, handled, now) {
  const handledIds = new Set(handled)
  const fresh = rows.filter((row) => {
    if (row.done) return false
    const state = states[row.id]
    if (isAnswered(row, handledIds)) return true
    // A removed $ releases a previously held note that never started a run.
    if (state?.held) return !isHeld(row)
    return !state?.needsAnswer && !handledIds.has(row.id)
  })
  const held = fresh.filter(isHeld)
  const pending = fresh.filter((row) => !isHeld(row)).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  const oldest = pending[0]
  const newest = pending.at(-1)
  const collecting = oldest && newest && now - Date.parse(newest.createdAt) < QUIET_MS && now - Date.parse(oldest.createdAt) < MAX_WAIT_MS
  return { held, pending, collecting: Boolean(collecting) }
}
