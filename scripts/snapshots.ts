import { readFileSync } from 'node:fs'
import { Run, type Variant } from '../scripts/formation/core.ts'
import { COURSE } from '../scripts/formation/courses.ts'
import { medal } from '../scripts/formation/progress.ts'

const routes = JSON.parse(readFileSync('docs/evidence/v3-routes.json','utf8'))
const classic = JSON.parse(readFileSync('docs/witnesses.json','utf8'))

// v1. A sample row stores the newly appended path point once. Earlier samples
// are immutable. Record the exact playback points separately on every tick.
export function snapshots(schedule=[1], paint?:(run:Run)=>void) {
  return (['A','interlock','convergence','academy','B'] as Variant[]).flatMap(variant =>
    ['witness','recovery','overlap','short','fixed'].map(policy => {
      const run = new Run(variant)
      const actions:number[][]|undefined = variant==='B'
        ? classic.B[policy==='witness'?'search':policy]?.actions
        : routes[variant]?.traces[policy]?.actions
      const samples:unknown[] = []
      let key = 0, next = 0, frame = 0
      while (!run.done && run.elapsed<4000) {
        const count = schedule[frame++ % schedule.length]
        for (let i=0;i<count && !run.done;i++) {
          const {tick,pass,elapsed,x,gates,rest} = run
          if (actions) {
            if (actions[next]?.[0]===elapsed) key=actions[next++][1]
          } else {
            const gate = gates.find(g=>g.at>=tick)
            let lane = gate?.pads[pass] ?? x
            if (policy==='overlap') lane=2
            if (!pass && gate===gates[0] && policy==='recovery') lane=0
            if (!pass && policy==='short') lane=tick<gates[0].at-14?0:1
            key = rest || Math.abs(lane-x)<.08 ? 0 : Math.sign(lane-x)
          }
          const event=run.step(key)
          samples.push([key,run.elapsed,run.sector,run.pass,run.tick,run.rest,run.x,run.v,
            run.path[tick],run.ghosts.map(path=>path[run.tick-1]),run.approachingGate,run.dwell,
            event,run.score,run.tiers.slice(),run.feedback.slice()])
        }
        paint?.(run)
      }
      return {variant,policy,course:COURSE[variant],samples,ledger:run.ledger,done:run.done,
        goal:run.replayGoal,medal:medal(variant,run.score)}
    }))
}
