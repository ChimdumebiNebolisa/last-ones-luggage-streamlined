import { Run } from '../scripts/formation/core.ts'
import { COURSE, RANKED } from '../scripts/formation/courses.ts'

export const courses = RANKED.map(id => COURSE[id])
export const callsign = /^[A-Z0-9]{2,8}$/
export type Flight = { run: Run; source: string }
export type Result = { score: number; missed: number; solo: number; pair: number; trio: number }
export type Entry = Result & { callsign: string }

export function valid(course: string, value: unknown): value is Result {
  const config = courses.find(c => c.id === course)
  if (!config || !value || typeof value !== 'object') return false
  const { missed, solo, pair, trio, score } = value as Result
  return [missed, solo, pair, trio].every(v => Number.isInteger(v) && v >= 0)
    && missed + solo + pair + trio === config.gateCount
    && score === 100 * solo + 300 * pair + 600 * trio
}

export function snapshot(course: string, flight?: Flight) {
  const run = flight?.run
  if (flight?.source !== 'ranked' || !(run instanceof Run) || !run.done
    || COURSE[run.variant].id !== course || run.pass !== 2 || run.tick !== run.duration) return
  const [missed, solo, pair, trio] = [0, 1, 2, 3].map(t => run.tiers.filter(v => v === t).length)
  const result = { score: run.score, missed, solo, pair, trio }
  if (valid(course, result)) return result
}

// One retry per course and account in the current tab. Keep navigation usable
// if the browser refuses session storage. Never scan for another user's keys.
const memory = new Map<string, Result>()
export function pending(course: string, owner: string) {
  const key = 'youx3:emulator:pending:v1:' + course + ':' + owner
  return {
    read() {
      if (memory.has(key)) return memory.get(key)
      try {
        const value = JSON.parse(sessionStorage.getItem(key) ?? 'null')
        if (valid(course, value) && Object.keys(value).length === 5) return value
      } catch { /* invalid local state */ }
    },
    save(value: Result) {
      memory.set(key, value)
      try { sessionStorage.setItem(key, JSON.stringify(value)) } catch { return false }
      return true
    },
    clear() {
      memory.delete(key)
      try { sessionStorage.removeItem(key) } catch { /* memory only */ }
    },
  }
}

export function ranked(entries: Entry[]) {
  let rank = 0
  return entries.map(({ callsign, score }, index) => {
    if (!index || entries[index - 1].score !== score) rank = index + 1
    return { rank, callsign, score }
  })
}

export function reason(error: unknown) {
  const code = (error as { code?: string })?.code
  switch (code) {
    case 'auth/popup-blocked': return 'The browser blocked the popup. Retry in a browser with popup support.'
    case 'auth/cancelled-popup-request':
    case 'auth/popup-closed-by-user': return 'Sign-in canceled. You can try again.'
    case 'auth/requires-recent-login': return 'Sign in again to finish deleting this test account.'
    case 'permission-denied': return 'Access denied. Check the test account and rules.'
    case 'resource-exhausted': return 'Service quota reached. Retry later.'
    case 'auth/network-request-failed':
    case 'unavailable': return 'Service unavailable. Check the local emulators and retry.'
    default: return 'Could not confirm this action. Please retry.'
  }
}
