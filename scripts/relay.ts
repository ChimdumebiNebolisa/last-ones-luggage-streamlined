import { aperture, end, move, Run, type Choices } from '../src/core.ts'
import type { Level, Side } from '../src/courses.ts'

export type Change = [number,number]
export type Fixture = { id:string; route:string; steer:Change[][] }

export function routes(level:Level) {
  const forks = level.flights.flat().filter(t=>t.fork).map(t=>t.fork!)
  let keys = ['']
  for (const _ of forks) keys = keys.flatMap(key=>[key+'L',key+'R'])
  return keys.map(key=>({ key, choices:Object.fromEntries(forks.map((v,i)=>[v,key[i] as Side])) }))
}

// Independent controller. Only held inputs cross into Run.
export function inputs(level:Level, choices:Choices, delay=0, offset=0) {
  return level.flights.map(leg=>{
    let x=2, v=0, j=0, intent=0
    const changes:Change[]=[]
    for(let tick=0;tick<level.ticks;tick++) {
      if(leg[j] && tick>end(leg[j])) j++
      const target=leg[j]
      const gap=target && aperture(target,choices,tick,target.fork ? choices[target.fork] : undefined)
      const dx=gap ? gap.center+offset*gap.r-x : 0
      const wait=(j ? end(leg[j-1])+1 : 0)+delay
      const next=tick<wait || Math.abs(dx)<.035 ? 0 : Math.sign(dx)
      if(next!==intent) changes.push([tick,next])
      intent=next
      const pos=move(x,v,intent)
      x=pos.x
      v=pos.v
    }
    return changes
  })
}

export function fly(run:Run, steer:Change[][], stop=3, cadence=[1]) {
  let held=0, index=0, pass=run.pass
  const limit=3*run.duration+48
  for(let i=0;i<limit && !run.done && !run.failed && run.pass<stop;i++){
    for(let j=0;j<cadence[i%cadence.length] && !run.done && !run.failed && run.pass<stop;j++){
      if(pass!==run.pass){ pass=run.pass; held=index=0 }
      const action=steer[pass][index]
      if(!run.rest && action && action[0]===run.tick) { held=action[1]; index++ }
      run.step(held)
    }
  }
  return run
}
