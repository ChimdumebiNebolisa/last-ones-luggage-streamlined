import { writeFileSync } from 'node:fs'
import { LEVELS } from '../src/courses.ts'
import { Run } from '../src/core.ts'
import { fly, inputs, routes } from './relay.ts'

export function scores() {
  return Object.fromEntries(LEVELS.slice(1).map(level=>{
    const plans=routes(level)
    const scores:number[]=[]
    for(let i=0;i<14;i++){
      const {choices}=plans[i%plans.length]
      const bias=i/18*(i%2 ? 1 : -1)
      const attempt=fly(new Run(level.id),inputs(level,choices,i,bias))
      if(!attempt.done) throw Error(level.name+' pilot '+i+' failed '+attempt.failed?.id)
      scores.push(attempt.score)
    }
    return [level.id,scores]
  }))
}
if(import.meta.main) writeFileSync('src/practice.json',JSON.stringify(scores(),null,2)+'\n')
