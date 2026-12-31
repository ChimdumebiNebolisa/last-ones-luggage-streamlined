import { writeFileSync } from 'node:fs'
import { generate } from './study.ts'

const { source, evidence } = generate()
writeFileSync('scripts/formation/benchmarks.ts', source)
writeFileSync('docs/evidence/v3-routes.json', JSON.stringify(evidence) + '\n')
for (const [variant, data] of Object.entries(evidence)) {
  const scores = [...data.noviceScoresInSeedOrder].sort((a, b) => a - b)
  console.log(variant, '64 noisy runs, min / median / max', scores[0], (scores[31] + scores[32]) / 2, scores[63])
  for (const [name, trace] of Object.entries(data.traces)) {
    console.log(name, trace.score, trace.tiers.join(''), trace.targets.map(t => t.join('')).join(' '))
  }
}
