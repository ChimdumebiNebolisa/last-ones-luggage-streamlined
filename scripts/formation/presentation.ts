import { HALF_WIDTH, PREVIEW, type Run, type Gate, type ScoreEvent } from './core.ts'

type Flight = Readonly<Omit<Run,'step'|'tiers'|'ledger'|'feedback'> & {
  tiers:readonly number[]
  feedback:Readonly<Run['feedback']>
  ledger:readonly Readonly<ScoreEvent & {pass:number;tick:number}>[]
}>

export function frame(run:Flight, home:boolean, age:number, reduce:boolean, retry?:number) {
  const sample=run.tick-1
  const event=run.ledger.at(-1)
  const hit=event?.kind==='upgrade' && age>=0 && age<34 && !run.rest && event.pass===run.pass ? event : undefined
  return {run,home,sample,age,reduce,retry,hit,paths:[run.path,...run.ghosts]}
}
export type Frame = ReturnType<typeof frame>
export const visibleRow = (distance:number) => distance<=PREVIEW && distance>=-22

export function receiver(run:Flight, gate:Gate, index:number) {
  const lane=gate.pads[index], role=gate.roles?.[index]
  const sample=run.tick-1, contact=sample>=gate.at-7 && sample<gate.at+8
  const at=contact ? sample : sample>gate.at ? gate.at+7 : gate.at
  let owner=-1
  for(let i=0;i<run.ghosts.length;i++) {
    if (Math.abs(run.ghosts[i][at]-lane)<=HALF_WIDTH) owner=owner<0 ? i : 2
  }
  const live=contact && Math.abs(run.x-lane)<=HALF_WIDTH
  const eligible=role===undefined || role===run.pass
  const open=eligible && (owner<0 || role!==undefined)
  // Emphasize the only open pad on approach, never an award or a suggested path through later gates.
  const aim=open && sample<gate.at-7 && run.approachingGate!==undefined &&
    run.gates.find(g=>g.at+8>run.tick)===gate &&
    (role!==undefined || (owner<0 && run.pass===2 && gate.pads.every(p=>p===lane ||
      run.ghosts.some(path=>Math.abs(path[gate.at]-p)<=HALF_WIDTH))))
  return {lane,role,owner,contact,live,eligible,open,aim}
}
