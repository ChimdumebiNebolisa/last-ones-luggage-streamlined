import { COURSE, COURSES, type Gate, type Variant } from './courses.ts'
export type { Gate, Variant }

export const PREVIEW = 145
export const HALF_WIDTH = 0.36
export const DWELL = 6
export const BREAK = 24
export const MAX_SPEED = 0.035
const points = [0, 100, 300, 600]

export type ScoreEvent = {
  gate: number
  tier: number
  gain: number
  kind: 'upgrade' | 'miss' | 'occupied' | 'held'
  formation?: number[]
  reason?: 'role' | 'short'
}

export function move(x: number, v: number, input: number) {
  const target = Number.isFinite(input) ? Math.sign(input) * MAX_SPEED : 0
  const change = MAX_SPEED / (target === 0 ? 4 : 5)
  v += Math.max(-change, Math.min(change, target - v))
  x = Math.max(0, Math.min(4, x + v))
  return { x, v: x === 0 || x === 4 ? 0 : v }
}

// A dwell is one uninterrupted assignment, including the identity of each ghost.
// Keep potential pairs alive independently, even while a trio is forming.
export class GateWindow {
  dwell = 0
  private touched = false
  private wrongRole = false
  private streaks = new Map<string, number>()
  private best = 0
  private occupied = false
  private upgraded = false
  private formation?: number[]
  private readonly gate: Gate
  private readonly index: number
  private tier: number

  constructor(gate: Gate, index: number, tier: number) {
    this.gate = gate
    this.index = index
    this.tier = tier
  }

  get feedback() {
    if (this.touched) return 'short'
    if (this.wrongRole) return 'role'
    return 'miss'
  }

  // Positions are sampled after movement in the half-open interval [at-7, at+8).
  sample(tick: number, x: number, ghosts: readonly number[]): ScoreEvent | undefined {
    if (tick < this.gate.at - 7 || tick >= this.gate.at + 8) return
    const receiver = (p: number) => this.gate.pads.find(lane => Math.abs(lane - p) <= HALF_WIDTH)
    const live = receiver(x)
    const eligible = (lane: number, flight: number) =>
      !this.gate.roles || this.gate.roles[this.gate.pads.indexOf(lane)] === flight
    const next = new Map<string, number>()
    const track = (key: string, tier: number, otherPads?: number[]) => {
      const count = (this.streaks.get(key) ?? 0) + 1
      next.set(key, count)
      if (count >= DWELL && tier > this.best) {
        this.best = tier
        if (otherPads && live !== undefined) this.formation = [live, ...otherPads]
      }
    }
    this.dwell = 0
    if (live !== undefined && !eligible(live, ghosts.length)) {
      this.wrongRole = true
    } else if (live !== undefined) {
      this.touched = true
      track(String(live), 1)
      this.dwell = Math.min(DWELL, next.get(String(live))!)
      // A misplaced recording still occupies space, but cannot supply a partner.
      const contacts = ghosts.map(receiver)
      if (contacts.includes(live)) {
        this.occupied = true
      } else {
        const pads = contacts.map((pad, id) => pad !== undefined && eligible(pad, id) ? pad : undefined)
        pads.forEach((pad, id) => {
          if (pad !== undefined) track(`${live}:${id}=${pad}`, 2, [pad])
        })
        const [a, b] = pads
        if (a !== undefined && b !== undefined && a !== b) track(`${live}:${a}:${b}`, 3, [a,b])
      }
    }
    this.streaks = next

    if (this.best > this.tier) {
      const gain = points[this.best] - points[this.tier]
      this.tier = this.best
      this.upgraded = true
      return { gate: this.index, kind: 'upgrade', tier: this.best, gain, formation: this.formation }
    }
    if (!this.upgraded && tick === this.gate.at + 7) {
      const kind = this.best === 0 ? 'miss' : this.occupied && this.best === 1 ? 'occupied' : 'held'
      if (kind === 'miss' && this.gate.roles && this.feedback !== 'miss') {
        return { gate: this.index, kind, tier: 0, gain: 0, reason: this.feedback }
      }
      return { gate: this.index, kind, tier: this.best, gain: 0 }
    }
  }
}

export class Run {
  readonly variant: Variant
  readonly duration: number
  readonly tiers: number[]
  readonly feedback: ('' | ScoreEvent['kind'] | 'role' | 'short')[]
  readonly ledger: (ScoreEvent & { pass: number; tick: number })[] = []
  sector = 0
  pass = 0
  tick = 0
  elapsed = 0
  rest = 0
  x = 2
  v = 0
  score = 0
  done = false
  private trail: number[] = []
  private records: readonly (readonly number[])[] = []
  private offset = 0
  private gateIndex = 0
  private window?: GateWindow

  constructor(variant: Variant) {
    this.variant = variant
    this.duration = COURSE[variant].duration
    this.tiers = Array(COURSE[variant].gateCount).fill(0)
    this.feedback = this.tiers.map(() => '')
  }

  get gates() { return COURSES[this.variant][this.sector] }
  get totalGates() { return this.tiers.length }
  get ghosts() { return this.records }
  get path(): readonly number[] { return this.trail }
  get dwell() { return this.window?.dwell ?? 0 }

  // Pick the largest one-tier improvement, breaking ties in flight order.
  get replayGoal() {
    if (!this.done) return
    for (const tier of [2, 1, 0]) {
      const gate = this.tiers.indexOf(tier)
      if (gate >= 0) return { gate, tier, gain: points[tier + 1] - points[tier] }
    }
  }

  get approachingGate() {
    const next = this.gates[this.gateIndex]
    if (!this.rest && next && next.at - this.tick <= PREVIEW) {
      return this.offset + this.gateIndex
    }
  }

  step(input: number): ScoreEvent | undefined {
    if (this.done) return
    this.elapsed++
    if (this.rest > 0) {
      this.rest--
      return
    }
    const pos = move(this.x, this.v, input)
    this.x = pos.x
    this.v = pos.v
    this.trail.push(this.x)

    const gate = this.gates[this.gateIndex]
    let event
    if (gate && this.tick >= gate.at - 7) {
      const index = this.offset + this.gateIndex
      this.window ??= new GateWindow(gate, index, this.tiers[index])
      event = this.window.sample(this.tick, this.x, this.records.map(path => path[this.tick]))
      if (event) {
        this.ledger.push({ ...event, pass: this.pass, tick: this.tick })
        this.feedback[index] = event.kind === 'miss' ? this.window.feedback : event.kind
      }
      if (event?.kind === 'upgrade') {
        this.tiers[index] = event.tier
        this.score += event.gain
      }
      if (this.tick === gate.at + 7) {
        this.gateIndex++
        this.window = undefined
      }
    }
    this.tick++
    if (this.tick === this.duration) this.finishPass()
    return event
  }

  private finishPass() {
    Object.freeze(this.trail)
    if (this.pass < 2) {
      this.records = Object.freeze([...this.records, this.trail])
      this.pass++
    } else if (this.sector + 1 < COURSES[this.variant].length) {
      this.offset += this.gates.length
      this.sector++
      this.pass = 0
      this.records = []
    } else {
      this.done = true
      return
    }
    this.rest = BREAK
    this.trail = []
    this.x = 2
    this.v = 0
    this.tick = 0
    this.gateIndex = 0
  }
}
