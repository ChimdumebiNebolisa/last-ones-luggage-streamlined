import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { COURSES } from '../scripts/formation/courses.ts'
import { BREAK, DWELL, HALF_WIDTH, MAX_SPEED, PREVIEW, Run, type ScoreEvent } from '../scripts/formation/core.ts'

export function digest(value: unknown) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex')
}

// Canonical order and 60 Hz state only. The archive was created at df7e990
// before editing the game. Render grouping never enters its serialized state.
export function baseline(schedule = [1]) {
  const history = JSON.parse(readFileSync('docs/witnesses.json', 'utf8'))
  return (['A', 'B'] as const).flatMap(variant => ['search', 'recovery', 'greedy', 'idle'].map(policy => {
    const run = new Run(variant)
    const inputs: number[] = []
    const paths: (readonly number[])[] = []
    const events: [number, number, number, number, ScoreEvent][] = []
    const frames: number[][] = []
    const transitions: number[][] = []
    const actions: number[][] = history[variant][policy]?.actions ?? []
    let input = 0, next = 0, group = 0
    while (!run.done && run.elapsed < 4000) {
      const count = schedule[group++ % schedule.length]
      for (let i = 0; i < count && !run.done; i++) {
        const { tick, sector, pass, rest, elapsed } = run
        if (!rest && !tick) paths.push(run.path)
        if (actions[next]?.[0] === elapsed) input = actions[next++][1]
        inputs.push(input)
        const event = run.step(input)
        if (event) events.push([elapsed, sector, pass, tick, event])
        frames.push([run.tick, run.rest, run.x, run.v, run.score, run.approachingGate ?? -1])
        if (pass !== run.pass || sector !== run.sector || rest === 1 || run.done) {
          transitions.push([run.elapsed, run.sector, run.pass, run.tick, run.rest, Number(run.done)])
        }
      }
    }
    return {
      variant, policy, config: { gates: COURSES[variant], duration: run.duration, BREAK, DWELL, HALF_WIDTH,
        MAX_SPEED, PREVIEW, hz: 60, ramp: [5, 4], window: [-7, 8], points: [0, 100, 300, 600] },
      inputs, paths, frames, transitions, events, tiers: run.tiers, score: run.score, elapsed: run.elapsed, goal: run.replayGoal,
    }
  }))
}
