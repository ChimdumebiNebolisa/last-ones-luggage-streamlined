import { openSetup, type Ticket } from './cup.ts'

export type Selection=Pick<Ticket,'road'|'driver'|'body'>
export const defaultSelection:Selection={road:0,driver:0,body:0}
export const openSeed=9
export const singleRace=(selection:Selection)=>openSetup({...selection,seed:openSeed})
