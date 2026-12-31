import { aperture, end, required, Run, SIDES, start, visible } from './core.ts'
import type { Side, Target } from './courses.ts'

export const HULL = 1.85 // metres, including the banked wing tips
export const lift = (role:number,active:number)=>role===active ? 0 : (role+1)*2.65
export const pilotRole = (index:number,active:number)=>index===0 ? active : index-1

export function frame(run:Run,home:boolean,sample:number,reduce:boolean,replay=false) {
  const paths=[run.path,...run.tracks.slice(0,run.pass).map(t=>t.positions)]
  const event=run.tracks[run.pass].events.filter(e=>e.tick<=sample).at(-1)
  const age=event ? sample-event.tick : -1
  const hit=event && age<34 ? event : undefined
  return {run,home,sample,paths,reduce,replay,age,hit}
}
export type Frame=ReturnType<typeof frame>

export function receiver(run:Run,row:Target,sample:number,side?:Side) {
  const gap=aperture(row,run.choices,sample,side)
  if(!gap) return
  const role='AOP'.indexOf(row.id[0])
  const event=run.event(row.id,sample)
  const latched=!!event && side===event.side
  const opening=run.power(row,sample)
  const held=sample>=start(row) && sample<=end(row) &&
    Math.abs(run.tracks[role].positions[sample]-gap.center)<=gap.r*(1+1e-10)
  return {...gap,role,latched,opening,held,side,row,first:start(row),last:end(row)}
}
export type Receiver=NonNullable<ReturnType<typeof receiver>>

export function receivers({run,sample}:Frame, draw:(data:Receiver)=>void) {
  for(let role=0;role<=run.pass;role++) {
    for(const row of run.course.flights[role]){
      if(!visible(row,sample)) continue
      for(const side of row.fork ? SIDES : [undefined]) {
        const data=receiver(run,row,sample,side)
        if(data) draw(data)
      }
    }
  }
}

export function guidance(run:Run) {
  const row=run.target
  if(!row) return run.pass===2 ? 'Exit open: Fly clear' : 'Flight recorded'
  const gap=aperture(row,run.choices,run.tick)
  if(!gap) {
    const next=run.course.targets.find(t=>t.kind==='gate' && typeof t.x==='object' && t.x.on===row.fork)
    const path=next && typeof next.x==='object' ? next.x : undefined
    const widths=run.course.targets.filter(t=>typeof t.r==='object' && t.r.on===row.fork)
    if(widths.length===2) return 'Pilot: ← Narrow '+widths[0].id+' or narrow '+widths[1].id+' →'
    const link=path ? (path.L<path.R ? 'same side' : 'opposite side') : 'next turn'
    return (row.kind==='sync' ? 'Hold one strip' : 'Choose a switch')+': '+(next?.id.startsWith('O')?'Operator':'Pilot')+' '+link
  }
  const delta=gap.center-run.x
  const direction=Math.abs(delta)<gap.r*.5 ? 'Hold center' : delta<0 ? '← Left' : 'Right →'
  if(row.kind==='sync') return direction+': '+(run.pass?'Match I':'Hold the strip')+' '+run.dwell+'/'+required(row)
  if(row.kind==='contact') return direction+': Hold switch '+run.dwell+'/6'
  if(row.toX!==undefined) return direction+': Slide '+(gap.to>gap.x?'right →':'← left')+' to the end'
  return direction+': '+(run.power(row,run.tick)===1 ? 'Fly through' : row.requires!.join(' + ')+' → '+row.id)
}

// A single recorded First Contact line, replayed through the same scorer.
export function demonstration() {
  const demo=new Run('academy')
  const changes=[[[0,-1],[30,0],[98,1],[158,0],[160,-1],[165,0]],
    [[0,-1],[27,0],[143,1],[200,0],[202,-1],[207,0]],
    [[0,1],[30,0],[198,-1],[258,0],[260,1],[265,0]]]
  let intent=0
  for(let i=0;i<3*demo.duration+48 && !demo.failed && !demo.done;i++){
    const action=changes[demo.pass].find(a=>a[0]===demo.tick)
    if(action) intent=action[1]
    demo.step(demo.rest ? 0 : intent)
  }
  return demo
}
