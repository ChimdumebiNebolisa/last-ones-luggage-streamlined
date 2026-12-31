import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { BENCHMARKS } from '../scripts/formation/benchmarks.ts'
import { BREAK, DWELL, GateWindow, HALF_WIDTH, PREVIEW, Run } from '../scripts/formation/core.ts'
import { COURSE, COURSES, RANKED, type Variant } from '../scripts/formation/courses.ts'
import { digest } from '../scripts/baseline.ts'
import { fly, generate, type Policy } from '../scripts/study.ts'

it('uses immutable, versioned layouts with well separated pads and scoring windows', () => {
  expect(RANKED.map(key => COURSE[key].id)).toEqual(['A-v1', 'interlock-v1', 'convergence-v1'])
  expect(new Set(Object.values(COURSE).map(c => c.id)).size).toBe(5)
  for (const variant of Object.keys(COURSE) as Variant[]) {
    const course = COURSE[variant]
    expect(course.gateCount).toBe(COURSES[variant].flat().length)
    expect(course.ceiling).toBe(course.gateCount * 600)
    expect(course.ranked).toBe(RANKED.some(v => v === variant))
    for (const gates of COURSES[variant]) {
      let end = 0
      for (const gate of gates) {
        expect(Object.isFrozen(gate.pads)).toBe(true)
        expect(gate.pads).toHaveLength(3)
        gate.pads.forEach((lane, i) => {
          expect(Number.isInteger(lane) && lane >= 0 && lane <= 4).toBe(true)
          if (i) expect(lane - gate.pads[i - 1]).toBeGreaterThan(2 * HALF_WIDTH)
        })
        expect(Number.isInteger(gate.at) && gate.at - 7 >= end).toBe(true)
        if (gate.roles) {
          expect(variant).toBe('convergence')
          expect([...gate.roles].sort()).toEqual([0, 1, 2])
          expect(Object.isFrozen(gate.roles)).toBe(true)
          expect(gate.at - PREVIEW).toBeLessThan(end - 8)
        }
        end = gate.at + 8
        expect(end).toBeLessThan(course.duration)
      }
    }
  }
})

it('checks the identity of each recorded craft and keeps physical overlap distinct', () => {
  // At this anchor I takes 4, II takes 2 and III takes 3.
  const gate = COURSES.convergence[0][2]
  function evaluate(live: number, echoes: number[]) {
    const window = new GateWindow(gate, 2, 0)
    for (let t = gate.at - 7; t < gate.at + 8; t++) {
      const event = window.sample(t, live, echoes)
      if (event) return event
    }
  }
  expect(evaluate(2, [])).toMatchObject({ kind: 'miss', reason: 'role', gain: 0 })
  expect(evaluate(4, [])).toMatchObject({ tier: 1 })
  expect(evaluate(2, [4])).toMatchObject({ tier: 2, formation: [2, 4] })
  expect(evaluate(3, [2, 4])).toMatchObject({ tier: 1 })
  expect(evaluate(3, [3, 2])).toMatchObject({ tier: 1 })
  expect(evaluate(3, [4, 4])).toMatchObject({ tier: 2, formation: [3, 4] })
  expect(evaluate(3, [4, 2])).toMatchObject({ tier: 3, formation: [3, 4, 2] })
})

it('shows only consecutive accepted live dwell and distinguishes a short contact', () => {
  const gate = COURSES.convergence[0][2]
  const window = new GateWindow(gate, 2, 0)
  for (let n = 0; n < 5; n++) {
    window.sample(gate.at - 7 + n, 4, [])
    expect(window.dwell).toBe(n + 1)
  }
  window.sample(gate.at - 2, 3, [])
  expect(window.dwell).toBe(0)
  for (let i = -1; i < 7; i++) window.sample(gate.at + i, 0, [])
  expect(window.sample(gate.at + 7, 0, [])).toMatchObject({ reason: 'short', gain: 0 })
  const run = new Run('A')
  while (run.tick < 104) run.step(0)
  expect(run.dwell).toBe(DWELL)
  while (run.tick < 113) run.step(0)
  expect(run.dwell).toBe(0)
})

for (const variant of ['academy', ...RANKED] as const) {
  it(`${variant} has a legal full route and an opening miss leaves all later trios available`, () => {
    const { run } = fly(variant, 'witness')
    expect(run.score).toBe(COURSE[variant].ceiling)
    expect(run.elapsed).toBe(3 * run.duration + 2 * BREAK)
    expect(run.ledger).toHaveLength(3 * run.totalGates)
    const paths = [...run.ghosts, run.path]
    for (const path of paths) expect(Object.isFrozen(path)).toBe(true)
    for (const { gate, pass, tick, tier, formation } of run.ledger) {
      const { at, pads, roles } = run.gates[gate]
      expect(tier).toBe(pass + 1)
      expect(tick - DWELL + 1 >= at - 7 && tick < at + 8).toBe(true)
      const assignment = paths.slice(0, pass + 1).map((path, i) => {
        const pad = pads.find(x => Math.abs(path[tick] - x) <= HALF_WIDTH)!
        if (roles) expect(roles[pads.indexOf(pad)]).toBe(i)
        for (let t = tick - DWELL + 1; t <= tick; t++) expect(Math.abs(path[t] - pad)).toBeLessThanOrEqual(HALF_WIDTH)
        return pad
      })
      expect(new Set(assignment).size).toBe(tier)
      if (tier > 1) expect(formation).toEqual([assignment[pass], ...assignment.slice(0, pass)])
    }
    const recovery = fly(variant, 'recovery').run
    expect(recovery.ledger[0].kind).toBe('miss')
    expect(recovery.tiers).toEqual([2, ...run.tiers.slice(1)])
    expect(recovery.replayGoal).toEqual({ gate: 0, tier: 2, gain: 300 })
    expect(new Run(variant)).toMatchObject({ ghosts: [], ledger: [], dwell: 0, score: 0 })
  })
}

it('distinguishes planned crossings, rank matching and last-second anchor corrections', () => {
  for (const variant of ['interlock', 'convergence'] as const) {
    const greedy = fly(variant, 'nearest').run
    const planned = fly(variant, 'lookahead').run
    for (const gate of [2, 5]) {
      expect(greedy.tiers[gate]).toBe(2)
      expect(planned.tiers[gate]).toBe(3)
    }
    expect(planned.score).toBe(COURSE[variant].ceiling)
  }
  expect(fly('interlock', 'rank').run.score).toBe(4200)
  expect(fly('convergence', 'rank').run.score).toBe(3600)
  expect(fly('convergence', 'markedRank').run.score).toBe(4200)
})

it('reproduces all offline targets, exact trace hashes and score thresholds', () => {
  const { source, evidence } = generate()
  expect(readFileSync('scripts/formation/benchmarks.ts', 'utf8').replaceAll('\r\n', '\n')).toBe(source)
  expect(JSON.parse(readFileSync('docs/evidence/v3-routes.json', 'utf8'))).toEqual(evidence)
  expect(BENCHMARKS.B).toEqual([])
  expect(BENCHMARKS.academy).toEqual([])
  for (const v of RANKED) {
    const { medals, id } = COURSE[v]
    const rows = BENCHMARKS[v]
    expect(new Set(rows.map(r => r.id)).size).toBe(14)
    for (const threshold of Object.values(medals)) expect(rows.some(r => r.score === threshold)).toBe(true)
    for (const [i, row] of rows.entries()) {
      const { run } = fly(v, row.policy as Policy, row.seed)
      expect(row.course).toBe(id)
      expect(row.rank).toBe(1 + rows.filter(r => r.score > row.score).length)
      if (i) expect(row.score).toBeLessThan(rows[i - 1].score)
      expect(row.score).toBe(run.score)
      expect(row.tiers).toEqual([0, 1, 2, 3].map(t => run.tiers.filter(k => k === t).length))
    }
    for (const { actions, sha256 } of Object.values(evidence[v].traces)) {
      const run = new Run(v)
      let held = 0, i = 0
      while (!run.done) {
        if (actions[i]?.[0] === run.elapsed) held = actions[i++][1]
        run.step(held)
      }
      const { gates, duration, ledger, tiers, score } = run
      expect(digest({ gates, duration, actions, paths: [...run.ghosts, run.path], ledger, tiers, score })).toBe(sha256)
    }
  }
})
