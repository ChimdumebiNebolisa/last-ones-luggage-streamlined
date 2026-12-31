import { Race } from './sim.ts'
import { rules,tuneStats } from './drivers.ts'
export const attributes=['Speed','Accel','Handling','Strength','Stability','Recovery','Grip']
export const units=['km/h','s','s','m','m','s','m']
const cache=new Map<string,number[]>()
// Laboratory runs use the actual powertrain, lateral integrator and item resolution.
export function probe(ratings:number[]){
  const key=[rules,...ratings].join('/')
  const prior=cache.get(key)
  if(prior)return prior
  const tune=tuneStats(ratings)
  function test(start:number,offset=0){
    const r=new Race()
    for(const k of r.field){
      k.active=k.id===0;k.bot=false
      k.s=k.prev=start;k.d=k.lateral=offset;k.speed=18
    }
    r.player.statsTune={ratings,...tune}
    return r
  }
  const straight=test(310)
  let accel=0
  const idle={steer:0,boost:false}
  for(let i=0;i<140;i++){
    const v=straight.player.speed
    straight.step(idle)
    if(v<22 && straight.player.speed>=22)accel=(i+(22-v)/(straight.player.speed-v))/60
  }
  const turn=test(333)
  let lane=0
  for(let i=0;i<90;i++){
    const d=turn.player.d
    turn.step({steer:1,boost:false})
    if(turn.player.d>=3){lane=(i+(3-d)/(turn.player.d-d))/60;break}
  }
  function shove(sender:boolean){
    const r=test(1039)
    const other=r.field[1]
    other.active=true;other.d=other.lateral=2
    other.statsTune={ratings,...tuneStats([7,7,7,7,7,7,7])}
    const a=sender?r.player:other,b=sender?other:r.player
    a.power.slot=5
    a.control.item=true
    const before=b.d
    for(let i=0;i<30;i++)r.step({...idle,item:sender})
    return Math.abs(b.d-before)
  }
  const heavy=test(1039)
  const attacker=heavy.field[1]
  attacker.active=true;attacker.s-=4;attacker.power.slot=6;attacker.control.item=true
  heavy.step(idle)
  const ice=test(436,-4)
  // Keep the lab turn below steering saturation, even at the lowest grip.
  ice.road={...ice.road,segment:s=>({...ice.setup.road.segment(s),turn:.005})}
  for(let i=0;i<30;i++)ice.step(idle)
  const values=[straight.player.speed*3.6,accel,lane,shove(true),shove(false),heavy.player.power.drag/60,Math.abs(ice.player.d+4)]
  cache.set(key,values)
  return values
}
