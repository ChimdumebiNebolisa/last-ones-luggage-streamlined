import { describe, expect, it } from 'vitest'
import { COURSES } from '../scripts/formation/courses.ts'
import { BREAK, DWELL, GateWindow, HALF_WIDTH, MAX_SPEED, Run, move, type ScoreEvent } from '../scripts/formation/core.ts'

it('uses an identical opening and distinct bands and windows inside each pass', () => {
  expect(COURSES.A[0].slice(0, 3)).toEqual(COURSES.B[0])
  for (const variant of ['A', 'B'] as const) {
    for (const gates of COURSES[variant]) {
      let end = 0
      for (const { at, pads } of gates) {
        expect(Number.isInteger(at) && at - 7 >= end).toBe(true)
        end = at + 8
        expect(end).toBeLessThanOrEqual(new Run(variant).duration)
        expect(pads).toHaveLength(3)
        pads.forEach((lane, i) => {
          expect(Number.isInteger(lane) && lane >= 0 && lane <= 4).toBe(true)
          if (i) expect(lane - pads[i - 1]).toBeGreaterThan(2 * HALF_WIDTH)
        })
      }
    }
  }
})

it('bounds acceleration, coasting and position, with identical keyboard intent', () => {
  let { x, v } = move(2, 0, 1)
  expect(move(2, 0, 37)).toEqual({ x, v })
  expect(v).toBeCloseTo(MAX_SPEED / 5)
  for (let t = 0; t < 10; t++) ({ x, v } = move(x, v, 1))
  expect(v).toBe(MAX_SPEED)
  for (let t = 0; t < 4; t++) ({ x, v } = move(x, v, 0))
  expect(v).toBeCloseTo(0)
  expect(move(0.01, -MAX_SPEED, -1)).toEqual({ x: 0, v: 0 })
  expect(move(3.99, MAX_SPEED, 1)).toEqual({ x: 4, v: 0 })
  expect(move(2, 0, NaN)).toEqual({ x: 2, v: 0 })
})

describe('stable six-sample dwell', () => {
  // Window [10, 25). The first possible event is at 15 and the last at 24.
  const gate = { at: 17, pads: [0, 2, 4] }
  function events(samples: (tick: number) => number[], tier = 0) {
    const window = new GateWindow(gate, 0, tier)
    const out: ScoreEvent[] = []
    for (let t = 0; t < 30; t++) {
      const [x, ...ghosts] = samples(t)
      const event = window.sample(t, x, ghosts)
      if (event) out.push(event)
    }
    return out
  }

  it('includes each valid edge but never counts pre- or post-window samples', () => {
    expect(DWELL).toBe(6)
    for (const first of [10, 19]) {
      const window = new GateWindow(gate, 0, 0)
      for (let i = 0; i < 5; i++) expect(window.sample(first + i, HALF_WIDTH, [])).toBeUndefined()
      expect(window.sample(first + 5, HALF_WIDTH, [])).toMatchObject({ gain: 100 })
    }
    expect(events(t => [t <= 14 || t >= 20 ? 0 : 1])[0].kind).toBe('miss')
    expect(events(() => [HALF_WIDTH + 0.001, 2, 4])[0].kind).toBe('miss')
  })

  it('resets on jitter, craft swaps, changed ghost identity or pad changes', () => {
    expect(events(t => [t % 6 === 0 ? 1 : 2])[0].kind).toBe('miss')
    expect(events(t => t % 2 ? [0, 2] : [2, 0])[0].kind).toBe('miss')
    expect(events(t => t % 2 ? [0, 2, 1] : [0, 1, 2])[0].tier).toBe(1)
    expect(events(t => t % 2 ? [0, 2, 4] : [0, 4, 2])[0].tier).toBe(1)
    expect(events(t => [0, 2, t % 2 ? 4 : 1])[0].tier).toBe(2)
  })

  it('counts duplicate ghosts once and never gives a pair for an occupied live pad', () => {
    expect(events(() => [0, 2, 2])).toEqual([{ gate: 0, gain: 300, tier: 2, kind: 'upgrade', formation: [0,2] }])
    expect(events(() => [0, 1, 4])[0].formation).toEqual([0,4])
    expect(events(() => [0, 2, 4])[0].formation).toEqual([0,2,4])
    expect(events(() => [2, 2, 4], 1)).toEqual([{ gate: 0, gain: 0, tier: 1, kind: 'occupied' }])
    expect(events(() => [1, 2, 4], 1)[0].kind).toBe('miss')
    expect(events(() => [0, 4], 2)[0].kind).toBe('held')
  })

  it('awards only the difference when a second ghost joins mid-window', () => {
    const upgrades = events(t => [0, 2, t < 16 ? 1 : 4], 1)
    expect(upgrades.map(e => e.gain)).toEqual([200, 300])
    expect(events(() => [0, 2, 4], 2).map(e => e.gain)).toEqual([300])
  })
})

it('archives exact post-move samples, resets at each boundary and drops previous sectors', () => {
  const run = new Run('B')
  const first = run.path
  const expected = []
  for (let tick = 0; tick < run.duration; tick++) {
    run.step(tick % 40 < 20 ? 1 : -1)
    expected.push(tick === run.duration - 1 ? first[tick] : run.x)
  }
  expect(run.ghosts[0]).toBe(first)
  expect(run.ghosts[0]).toEqual(expected)
  expect(Object.isFrozen(first)).toBe(true)
  expect(run).toMatchObject({ pass: 1, tick: 0, rest: BREAK, x: 2, v: 0, path: [] })
  for (let t = 0; t < BREAK; t++) run.step(-1)
  expect(run).toMatchObject({ tick: 0, rest: 0, x: 2, v: 0, path: [] })
  for (let t = 0; t < run.duration; t++) run.step(-1)
  expect(run.ghosts).toHaveLength(2)
  expect(run.ghosts[0]).toEqual(expected)
  expect(run.ghosts[1][100]).toBe(0)
  for (let t = 0; t < BREAK + run.duration; t++) run.step(1)
  expect(run).toMatchObject({ sector: 1, pass: 0, tick: 0, x: 2, v: 0, ghosts: [], path: [] })
})

for (const variant of ['A', 'B'] as const) {
  it(`${variant} reaches every trio via steering and recovers later gates after a miss`, () => {
    for (const miss of [false, true]) {
      const run = new Run(variant)
      const firstGains = []
      const elapsed = variant === 'A' ? 2208 : 3432
      for (let i = 0; i < elapsed; i++) {
        const gate = run.gates.find(g => g.at >= run.tick)
        const drop = miss && !run.sector && !run.pass && gate === run.gates[0]
        const target = drop ? 0 : gate?.pads[run.pass] ?? run.x
        const dx = target - run.x
        const event = run.step(Math.abs(dx) < 0.07 ? 0 : Math.sign(dx))
        if (event?.gate === 0) firstGains.push(event.gain)
      }
      expect(firstGains).toEqual(miss ? [0, 100, 200] : [100, 200, 300])
      expect(run.tiers[0]).toBe(miss ? 2 : 3)
      expect(run.tiers.slice(1)).toEqual(Array(run.totalGates - 1).fill(3))
      const score = (variant === 'A' ? 3600 : 5400) - (miss ? 300 : 0)
      expect(run.done).toBe(true)
      run.step(1)
      expect(run.replayGoal).toEqual(miss ? { gate: 0, tier: 2, gain: 300 } : undefined)
      expect(run).toMatchObject({ elapsed, score, done: true })
    }
  })
}

it('offers the first tied solo for a pair without changing the recorded flight', () => {
  const flight = new Run('A')
  expect(flight.replayGoal).toBeUndefined()
  for (let t = 0; t < 2208; t++) flight.step(0)
  expect(flight.replayGoal).toEqual({ gate: 0, tier: 1, gain: 200 })
  expect(flight.tiers).toEqual([1, 1, 1, 0, 1, 1])
  expect(flight.score).toBe(500)
})

it('marks only the nearest open gate and clears the cue between passes', () => {
  const flight = new Run('B')
  expect(flight.approachingGate).toBe(0)
  for (let t = 0; t < 113; t++) flight.step(0)
  expect(flight.approachingGate).toBe(1)
  for (let t = 113; t < 360; t++) flight.step(0)
  expect(flight.approachingGate).toBeUndefined()
  for (let t = 0; t < BREAK; t++) flight.step(0)
  expect(flight.approachingGate).toBe(0)
  for (let t = 0; t < 720 + 2 * BREAK; t++) flight.step(0)
  expect(flight.approachingGate).toBe(3)
})
