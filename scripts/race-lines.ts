import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {roads} from '../src/race/course.ts'
import {Race} from '../src/race/sim.ts'
import {openSetup} from '../src/race/cup.ts'
import {target} from './race-matrix.ts'
const dir=process.argv[2]||'output/v21/lines'
mkdirSync(dir,{recursive:true})
for(const [i,road] of roads.entries()){
  const path=Array.from({length:road.length+1},(_,s)=>{
    const {x,y,z,yaw,pitch,roll}=road.point(s)
    return [s,x,y,z,yaw,pitch,roll]
  })
  writeFileSync(dir+'/course-'+i+'.csv','s,x,y,z,yaw,pitch,bank\n'+path.join('\n'))
}
const road=roads[1]
for(const [a,b,side] of road.belts){
  // Fixed approach velocity, equal offset and identical feedback on both shoulders.
  for(const d of [side,-side]){
    const r=new Race({road,pickups:false})
    for(const rival of r.field.slice(1))rival.active=false
    r.judge.stage=a<road.lines[1]?1:2
    const k=r.player
    k.d=k.lateral=d;k.speed=22.35;k.s=k.prev=a
    while(k.s<b)r.step({steer:Math.sign(d-k.d-k.slip*.2)*Math.min(1,Math.abs(d-k.d-k.slip*.2)),boost:false})
    console.log(a,b,d===side?'outside belt':'inside',((r.tick-1)+(b-k.prev)/(k.s-k.prev))/60)
  }
}
for(const [label,road,driver,body,first,belt,delay] of [
  ['Crumbs-conveyor',1,1,1,9,true,0],['Hugh-inside',1,2,0,9,false,0],
  ['service-early',2,0,0,10,true,0],['service-late',2,0,0,13,true,192],
  ['comeback',0,0,0,9,true,0],['native-special-finale',0,0,0,9,true,660]
] as const){
  let saved=false
  for(let seed:number=first;seed<first+24 && !saved;seed++){
    const r=new Race(openSetup({road,driver,body,seed}))
    const k=r.player,events=[],trace=[]
    let beltTicks=0,insideTicks=0
    while(!r.result){
      const t=r.tick,wait=delay===660 && k.stats.casts?0:delay
      r.step({steer:target(r,belt),boost:t>=k.ready+wait && t%6===0,item:t%(label==='service-early'?2:39)===0})
      if(r.road.surface(k.s,k.d)==='belt')beltTicks++
      if(road===1 && r.road.belts.some(([a,b,x])=>k.s>a && k.s<b && x*k.d<0))insideTicks++
      if(r.tick%6===0)trace.push([r.tick,k.s,k.d,k.speed,k.height,r.place])
      events.push(...r.facts)
    }
    if(road===1 && (belt?beltTicks:insideTicks)<120)continue
    if(label==='native-special-finale'?!events.some(e=>e.source===0 && e.outcome==='special'):r.place!==1||!k.stats.passes)continue
    if(label==='comeback' && k.lastPlace!==4)continue
    writeFileSync(dir+'/'+label+'.json',JSON.stringify({replay:r.replay,events,trace,result:r.result}))
    console.log(label,seed,r.place,r.result.time,k.stats.passes,beltTicks,insideTicks)
    saved=true
  }
  assert(saved,label)
}
