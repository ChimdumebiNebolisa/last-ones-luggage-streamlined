import campaign from './campaign.json' with { type: 'json' }

export type Side = 'L' | 'R'
export type Value = number | { on:string; L:number; R:number }
export type Target = {
  id:string
  kind:'contact' | 'gate' | 'sync'
  tick:number
  x:Value
  r:Value
  fork?:string
  span?:number
  toX?:Value
  requires?:string[]
}
export type Level = {
  id:string
  name:string
  number:number
  chapter:number
  ticks:number
  landmark:string
  lesson:string
  flights:Target[][]
  focus:string
  delayTicks:number
}
export const LEVELS:Level[] = campaign.levels as Level[]
export const CHAPTERS = campaign.chapters
export const ROLES = ['Architect','Operator','Pilot']
export const numberLabel = (n:number)=>String(n).padStart(2,'0')
export const RANKED = LEVELS.slice(1).map(level=>level.id)
export type Variant = Level['id']
export type Ranked = typeof RANKED[number]

function circuit(level:Level) {
  const targets = level.flights.flat()
  const gateCount = targets.length
  return {
    ...level, key:level.id, id:level.id+'-relay-v1', targets,
    ranked:level.number!==1, duration:level.ticks, gateCount, ceiling:gateCount*300,
    medals:{ bronze:gateCount*100, silver:gateCount*200, gold:gateCount*300 }
  }
}

export const COURSE:Record<string,ReturnType<typeof circuit>> = Object.fromEntries(
  LEVELS.map(level=>[level.id,circuit(level)])
)
