import { COURSE, COURSES, RANKED, type Ranked, type Variant } from '../scripts/formation/courses.ts'
import { HALF_WIDTH, PREVIEW, Run } from '../scripts/formation/core.ts'
import { digest } from './baseline.ts'

export type Course = Exclude<Variant, 'B'>
export type Policy = 'idle' | 'fixed' | 'novice' | 'nearest' | 'rank' | 'markedRank' | 'lookahead' | 'witness' | 'recovery' | 'pairs'

// Hand-planned routes, one string per pass. Only witness and recovery see the
// whole course. A digit is a target lane, never a direct position assignment.
const plans: Record<Course, string[]> = {
  academy: ['101', '213', '334'],
  A: ['102120', '213331', '324442'],
  interlock: ['1020201', '2131312', '4242424'],
  convergence: ['12413110', '20224221', '31332032'],
}

export function fly(variant: Course, policy: Policy, seed = 0) {
  const run = new Run(variant)
  const actions: number[][] = []
  const targets: number[][] = [[], [], []]
  let random = seed, held = 0, previousGate = -1, delay = 0, aim = 2
  const rand = () => (random = (Math.imul(random, 1664525) + 1013904223) >>> 0) / 2 ** 32
  while (!run.done) {
    const { tick, pass, gates, x } = run
    const i = gates.findIndex(g => g.at >= tick && g.at - tick <= PREVIEW)
    if (i >= 0 && !run.rest) {
      const gate = gates[i]
      const next = gates[i + 1]
      const marked = gate.roles?.indexOf(pass)
      const anchor = next && next.at - tick <= PREVIEW ? next.roles?.indexOf(pass) : undefined
      if (i !== previousGate) {
        previousGate = i
        // Match the visible receiver forecast exactly. No future contact or
        // dwell outcome is available to either online pilot.
        const free = gate.pads.filter(p => !run.ghosts.some(path => Math.abs(path[gate.at] - p) <= HALF_WIDTH))
        aim = marked !== undefined ? gate.pads[marked] : free.reduce((a, b) => Math.abs(a - x) <= Math.abs(b - x) ? a : b)
        if (policy === 'idle') aim = 2
        if (policy === 'fixed') aim = pass + 1
        if (policy === 'pairs') aim = Number(plans[variant][Math.min(1, pass)][i])
        if (policy === 'rank') aim = gate.pads[pass]
        if (policy === 'markedRank') aim = gate.pads[marked ?? pass]
        if (policy === 'witness' || policy === 'recovery') {
          aim = policy === 'recovery' && !pass && !i ? 0 : Number(plans[variant][pass][i])
        }
        if (policy === 'novice') {
          if (!gate.roles && rand() < 0.3) aim = free[Math.floor(rand() * free.length)]
          aim += (rand() - 0.5) * 0.84
          delay = 4 + Math.floor(rand() * 22)
        }
      }
      // Use a monotone matching. When the next visible gate requires a
      // permutation, prepare the same pad rank here, before the short crossing.
      if (policy === 'lookahead') aim = gate.pads[marked ?? anchor ?? pass]
      targets[pass][i] = aim
    } else previousGate = -1
    const dx = aim - x
    const key = run.rest || i < 0 || delay > 0 || Math.abs(dx) < 0.07 ? 0 : Math.sign(dx)
    if (delay > 0) delay--
    if (key !== held) actions.push([run.elapsed, key])
    held = key
    run.step(key)
  }
  return { run, actions, targets }
}

export function witness(variant: Course, policy: Policy) {
  const { run, actions, targets } = fly(variant, policy)
  const { score, tiers, ledger } = run
  const sha256 = digest({ gates: run.gates, duration: run.duration, actions, paths: [...run.ghosts, run.path], ledger, tiers, score })
  return { score, tiers, targets, actions, sha256 }
}

const pilots = ['SEXTANT', 'COMET', 'NIMBUS', 'FINCH', 'CIRRUS', 'APEX', 'JETSTREAM',
  'KESTREL', 'BEACON', 'DELTA', 'RAVEN', 'TURBINE', 'PLUME', 'CROSSWIND']

export function study(variant: Ranked) {
  const course = COURSE[variant]
  function pilot(policy: Policy, seed = 0) {
    const { run } = fly(variant, policy, seed)
    return {
      course: course.id, policy, seed, score: run.score,
      tiers: [0, 1, 2, 3].map(tier => run.tiers.filter(t => t === tier).length),
    }
  }
  const novice = Array.from({ length: 64 }, (_, i) => pilot('novice', i + 1))
  const pool = [pilot('witness'), pilot('recovery'), pilot('nearest'), pilot('fixed'), pilot('pairs'), pilot('idle'), ...novice]
  const scores = [...new Set(pool.map(r => r.score))].sort((a, b) => b - a)
  const selected = new Set([...pool.slice(0, 6).map(row => row.score), course.medals.silver])
  // Keep the calibrated targets and fill the remaining slots with the widest gaps first.
  while (selected.size < Math.min(pilots.length, scores.length)) {
    const distance = (score: number) => Math.min(...[...selected].map(placed => Math.abs(score - placed)))
    selected.add(scores.reduce((a, b) => distance(a) >= distance(b) ? a : b))
  }
  const ladder = [...selected].sort((a,b) => b-a).map((score, i) => {
    const source = pool.find(row => row.score === score)!
    return { id: course.id + '-' + pilots[i], name: pilots[i], rank: i + 1, ...source }
  })
  const policies = ['fixed', 'nearest', 'rank', 'markedRank', 'lookahead', 'witness', 'recovery'] as const
  const traces = Object.fromEntries(policies.map(policy => [policy, witness(variant, policy)]))
  return {
    ladder,
    proof: {
      id: course.id, configSHA256: digest([course, COURSES[variant]]),
      noviceScoresInSeedOrder: novice.map(row => row.score), traces,
    },
  }
}

export function generate() {
  const data = RANKED.map(v => [v, study(v)] as const)
  const evidence = Object.fromEntries(data.map(([v, value]) => [v, value.proof]))
  const rows = data.map(([v, value]) => {
    const list = value.ladder.map(row => '    ' + JSON.stringify(row) + ',')
    return ['  ' + v + ': [', ...list, '  ],'].join('\n')
  })
  const source = [
    '// Generated by node scripts/benchmarks.ts. All rows are simulated, never player records.',
    '// tiers counts gates at [miss, solo, pair, trio]. The distinct score ladder has no ties.',
    "import type { Variant } from './courses.ts'",
    'export type Benchmark = { id: string; name: string; rank: number; course: string; policy: string; seed: number; score: number; tiers: number[] }',
    'export const BENCHMARKS: Readonly<Record<Variant, readonly Benchmark[]>> = {',
    '  B: [], academy: [],', ...rows, '}', '',
  ].join('\n')
  return { source, evidence }
}
