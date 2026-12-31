import { Race } from '../src/race/sim.ts'
import { roads } from '../src/race/course.ts'
import { tune } from '../src/race/items.ts'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Only this process changes the experimental duration. No changes to the live clock or cap.
const cases=['leader','draft','recovery','corner','chase','fourth']
const plans=[
  ['control',-1,-1],['short',0,-1],['coffee',0,-1],['special',-1,0],
  ['together',0,0],['special first',72,0],['coffee first',0,84]
] as const
const results=[],base=tune.coffee
try{
  for(const road of roads)for(const scenario of cases){
    let start=117
    if(scenario==='corner'){
      for(let i=70;i<road.lines[0]-120;i++)if(Math.abs(road.segment(i).turn)>Math.abs(road.segment(start).turn))start=i
      assert(Math.abs(road.segment(start).turn)>0)
    }
    let control=0
    for(const [plan,coffee,special] of plans){
      tune.coffee=plan==='short'?78:base
      const r=new Race({road,pickups:false}),k=r.player
      r.tick=300
      for(const v of r.field){
        v.bot=false
        v.speed=22.35
        v.s=v.prev=start+(scenario==='fourth'?v.id*1.3:v.id===1 && scenario!=='leader'?scenario==='draft'?5:2.85:-8*v.id)
        v.d=v.lateral=scenario==='draft' && v.id===1?0:[0,3,-3,5.4][v.id]
      }
      if(scenario==='recovery'){k.power.hit=28;k.scrub=32;k.speed=18}
      k.power.slot=1
      let two=0,recover=-1,lead=r.place===1,changes=0,peak=0,wasDraft=false
      const from=r.place
      for(let t=0;t<210;t++){
        const steer=scenario==='corner'?.56*Math.sign(road.segment(start+22.35*t/60).turn):0
        r.step({steer,item:t===coffee,boost:t===special})
        assert(!r.result && r.judge.stage===0 && k.speed<=26 && k.speed>=18)
        if(t===coffee)assert.equal(r.facts.find(f=>!f.source && f.outcome==='fired')?.duration,k.power.coffee)
        if(t===special)assert.equal(k.ready,1200+t)
        if(t===119)two=k.s
        if(k.speed>=22 && recover<0)recover=t+1
        if((r.place===1)!==lead){lead=!lead;changes++}
        peak=Math.max(peak,k.speed)
        if(k.draft)wasDraft=true
      }
      if(plan==='control')control=two
      if(scenario==='draft')assert(wasDraft)
      results.push([road.name,scenario,plan,Math.round((two-control)*1e6)/1e6,k.s-start,k.stats.passes,changes,from,r.place,from===4 && r.place===1?1:0,recover,peak])
    }
  }
}finally{tune.coffee=base}
assert.equal(results.length,252)
writeFileSync(process.argv[2],['Course,Setup,Plan,Gain at 2s m,Distance at 3.5s m,Passes,Lead changes,Start,End,Fourth to first,Recovery ticks to 22,Peak m per s',...results.map(r=>r.join(','))].join('\n'))
for(const [plan] of plans){
  const a=results.filter(r=>r[2]===plan)
  const sum=(i:number)=>a.reduce((n,r)=>n+Number(r[i]),0)
  console.log(plan,'2s gain',sum(3)/a.length,'distance',sum(4)/a.length,'passes',sum(5),'lead changes',sum(6),'comebacks',sum(9),'recovery',a.filter(r=>r[1]==='recovery').map(r=>r[10]))
}
