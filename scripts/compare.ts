import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { HALF_WIDTH, MAX_SPEED, PREVIEW, Run, type Gate, type Variant } from '../scripts/formation/core.ts'

// One observation for both online policies: a visible pad is marked when a
// recording occupies its center tick. Only Run judges whether a dwell counts.
function open(run: Run, gate: Gate) {
  return gate.pads.filter(p => !run.ghosts.some(path => Math.abs(path[gate.at] - p) <= HALF_WIDTH))
}

function assignments(pads: number[], count: number): number[][] {
  if (!count) return [[]]
  return pads.flatMap(p => assignments(pads.filter(q => p !== q), count - 1).map(tail => [p, ...tail]))
}

function nearest(x: number, choices: number[]) {
  return choices.reduce((a, b) => Math.abs(x - a) <= Math.abs(x - b) ? a : b)
}

// Compare every matching of the current and next unclaimed pads (at most six).
// Minimize the longest team move, breaking ties toward the nearest pad.
function anticipate(run: Run, here: Gate, next: number[]) {
  const from = open(run, here)
  const slot = from.indexOf(nearest(run.x, from))
  if (from.length !== next.length) return nearest(run.x, next)
  const effort = (to: number[]) => Math.max(...to.map((p, i) => Math.abs(p - from[i])))
  const options = assignments(next, from.length)
  const best = Math.min(...options.map(effort))
  return nearest(run.x, options.filter(to => effort(to) === best).map(to => to[slot]))
}

// Privileged reference. Search the complete sector in lane space. Keep one
// lowest-cost predecessor per assignment. Recheck every target via real input.
function search(run: Run) {
  const n = 3 - run.pass
  let paths = [{ last: Array<number>(n).fill(2), rows: [] as number[][], cost: 0 }]
  let start = 0
  for (const gate of run.gates) {
    const reach = (gate.at - start - 2) * MAX_SPEED
    paths = assignments(open(run, gate), n).map(last => paths.map(prev => {
      const cost = last.reduce((sum, lane, i) => sum + (Math.abs(lane - prev.last[i]) / reach) ** 2, prev.cost)
      return { last, rows: [...prev.rows, last], cost }
    }).reduce((a, b) => a.cost <= b.cost ? a : b))
    start = gate.at
  }
  const best = paths.reduce((a, b) => a.cost <= b.cost ? a : b)
  return best.last.map((_, pass) => best.rows.map(row => row[pass]))
}

type Policy = 'static' | 'noisy' | 'greedy' | 'anticipate' | 'search'
type Trial = {
  policy: Policy
  seed?: number
  fixed?: number[]
  completeAfter?: number
  dropOpening?: boolean
  onlyGate?: number
}

function play(variant: Variant, trial: Trial) {
  const run = new Run(variant)
  let seed = trial.seed ?? 1
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2 ** 32
  const routes: number[][] = []
  const actions: number[][] = []
  const hits: number[][] = []
  let plan: number[][] = []
  let target = 2, reactAt = 0, index = 0
  const prefix = trial.completeAfter ?? (trial.policy === 'search' ? 0 : 3)
  while (!run.done) {
    let key = 0
    if (!run.rest) {
      if (!run.tick) {
        routes.push([])
        if (!run.pass) {
          seed = (trial.seed ?? 1) + run.sector * 32
          for (let i = 0; i < 8; i++) random()
        }
        if (run.pass === prefix) plan = search(run)
        index = 0
        target = 2
      }
      const gate = run.gates[index]
      const prior = run.gates[index - 1]
      if (gate && gate.at - run.tick <= PREVIEW && (!prior || run.tick > prior.at)) {
        const choices = open(run, gate)
        reactAt = run.tick
        if (run.pass >= prefix) target = plan[run.pass - prefix][index]
        else if (trial.fixed) target = trial.fixed[run.pass]
        else if (trial.policy === 'anticipate' && prior && gate.at - prior.at <= PREVIEW
          && (gate.at - prior.at - 2) * MAX_SPEED < 4
          && (trial.onlyGate === undefined || trial.onlyGate === run.sector * run.gates.length + index)) {
          target = anticipate(run, prior, choices)
        } else {
          target = nearest(run.x, choices)
          if (trial.policy === 'noisy') {
            if (random() < 0.25) target = choices[Math.floor(random() * choices.length)]
            target += (random() - 0.5) * 0.84
            reactAt += 5 + Math.floor(random() * 22)
          }
        }
        if (trial.dropOpening && !run.sector && !run.pass && !index) target = 0
        routes.at(-1)!.push(target)
        index++
      }
      if (run.tick >= reactAt && Math.abs(target - run.x) > 0.07) key = Math.sign(target - run.x)
    }
    if (key !== (actions.at(-1)?.[1] ?? 0)) actions.push([run.elapsed, key])
    const event = run.step(key)
    if (event?.kind === 'upgrade') hits.push([run.elapsed, event.gate, event.tier])
  }
  return { score: run.score, tiers: run.tiers, ticks: run.elapsed, routes, actions, hits }
}

type Result = ReturnType<typeof play>

function replay(variant: Variant, trace: Result) {
  const check = new Run(variant)
  let key = 0, cursor = 0
  const hits = []
  while (!check.done) {
    if (trace.actions[cursor]?.[0] === check.elapsed) key = trace.actions[cursor++][1]
    const event = check.step(key)
    if (event?.kind === 'upgrade') hits.push([check.elapsed, event.gate, event.tier])
  }
  assert.deepEqual([check.score, check.tiers, hits], [trace.score, trace.tiers, trace.hits])
}

function spread(values: number[]) {
  if (!values.length) return null
  values.sort((a, b) => a - b)
  const i = (values.length - 1) / 2
  return {
    min: values[0], p10: values[Math.floor(i * 0.2)],
    median: Number(((values[Math.floor(i)] + values[Math.ceil(i)]) / 2).toFixed(3)), max: values.at(-1),
  }
}

function summarize(runs: Result[]) {
  const first = (tier: number) => {
    const ticks = runs.map(r => r.hits.find(h => h[2] === tier)?.[0]).filter(t => t !== undefined)
    return { never: runs.length - ticks.length, seconds: spread(ticks.map(t => Number((t / 60).toFixed(3)))) }
  }
  const counts = (tier: number) => runs.map(r => r.tiers.filter(t => t === tier).length)
  const gates = runs.flatMap(r => r.tiers)
  return {
    n: runs.length, score: spread(runs.map(r => r.score)), trioCount: spread(counts(3)),
    tierTotals: [0, 1, 2, 3].map(t => gates.filter(g => g === t).length),
    gates: gates.length, firstPair: first(2), firstTrio: first(3),
  }
}

function compare(variant: Variant) {
  const search = play(variant, { policy: 'search' })
  const recovery = play(variant, { policy: 'search', dropOpening: true })
  const greedy = play(variant, { policy: 'greedy' })
  const anticipate = play(variant, { policy: 'anticipate' })
  // Use team matching at just one logical gate across passes. Stay greedy elsewhere.
  const reserveThird = play(variant, { policy: 'anticipate', onlyGate: 2 })
  const reserveSixth = play(variant, { policy: 'anticipate', onlyGate: 5 })
  const ceiling = search.tiers.length * 600
  const traces = { search, recovery, greedy, anticipate, reserveThird, reserveSixth }
  for (const trace of Object.values(traces)) replay(variant, trace)
  assert.equal(search.score, ceiling)
  assert.deepEqual(recovery.tiers, [2, ...search.tiers.slice(1)])
  assert.equal(greedy.tiers[2], 2)
  assert.equal(greedy.tiers[5], 2)
  assert.equal(reserveThird.tiers[2], 3)
  assert.equal(reserveSixth.tiers[5], 3)

  const fixed = assignments([0, 1, 2, 3, 4], 3).map(lanes => play(variant, { policy: 'static', fixed: lanes }))
  const noisy = (completeAfter: number) => Array.from({ length: 32 }, (_, i) =>
    play(variant, { policy: 'noisy', seed: i + 1, completeAfter }))
  const samples = noisy(3)
  const conditional = (n: number) => {
    const completions = noisy(n)
    completions.forEach((r, i) => assert.deepEqual(r.routes.filter((_, k) => k % 3 < n),
      samples[i].routes.filter((_, k) => k % 3 < n)))
    return summarize(completions)
  }
  const stats = {
    ceiling, totalTicks: search.ticks, static: summarize(fixed), noisy: summarize(samples),
    greedy: summarize([greedy]), anticipate: summarize([anticipate]), privileged: summarize([search]),
    afterFirst: conditional(1), afterSecond: conditional(2),
  }
  return { traces, stats }
}

const A = compare('A'), B = compare('B')
writeFileSync('docs/comparison.json', JSON.stringify({
  seeds: '1..32 plus 32 per sector since the first. LCG, eight warm-up draws.',
  units: 'Tier totals in order of miss, solo, pair only, trio. First times include breaks and exclude runs that never reached the tier. p10 uses floor(0.1 * (n - 1)) in sorted zero-based order.',
  completion: 'After one or two noisy passes in each sector, run the full-sector movement-cost search on remaining pads. These witnessed continuations are estimates, not optimality proofs.',
  A: A.stats, B: B.stats,
}, null, 2) + '\n')
writeFileSync('docs/witnesses.json', JSON.stringify({
  units: 'Zero-based lanes and gate numbers. routes ordered by sector then pass. actions = [elapsed tick before step, new held direction], initially neutral. hits = [elapsed tick after step, gate, tier].',
  A: A.traces, B: B.traces,
}, null, 2).replace(/\[\s*(-?\d+(?:,\s*-?\d+)*)\s*\]/g, (_, row) => '[' + row.replace(/\s+/g, '') + ']') + '\n')
for (const [variant, report] of Object.entries({ A, B })) {
  console.log(variant, 'ceiling', report.stats.ceiling, 'noisy', report.stats.noisy.score)
  for (const [policy, result] of Object.entries(report.traces)) {
    console.log(policy, result.score, result.tiers.join(''), result.routes.map(route => route.join('')).join(' '))
  }
}
