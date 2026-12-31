import { writeFileSync,mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { openSetup } from '../src/race/cup.ts'
import { roads } from '../src/race/course.ts'
import { Race } from '../src/race/sim.ts'
import { aim,items } from '../src/race/items.ts'
import { target } from './race-matrix.ts'

// Generate one steering tape without interactions. Replay it unchanged in all
// nine races, including when contact or a faster engine puts the kart off line.
const dir=process.argv[2]
mkdirSync(dir,{recursive:true})
const strategies=['off','rapid','timed']
const header='Road,Driver,Body,Seed,Item,Special,Place,Seconds,Margin,Passes,Lead changes,Fourth to first,Hits,Taken,Helps,Refusals,Uses,Specials,Wall ticks,Slow ticks,Recovery count,Recovery ticks,Unrecovered,Contacts'
const stats=[header],facts=[Array(items.length).fill(0),Array(items.length).fill(0),Array(items.length).fill(0)]
for(const [i,road] of roads.entries()){
  const tapes=[]
  for(let driver=0;driver<4;driver++)for(let body=0;body<4;body++)for(const seed of [9,10,11,12,13,2031,2032,2033,2034]){
    const setup=openSetup({road:i,driver,body,seed})
    const solo=new Race({...setup,pickups:false})
    // No cuts on the empty road. Stop tracing at the final approach.
    for(const k of solo.field.slice(1))k.active=false
    solo.judge.stage=2
    const tape=[]
    while(solo.player.s<road.length-1){
      const steer=target(solo)
      solo.step({steer,boost:false})
      tape.push(steer)
      assert(solo.tick<solo.limit)
    }
    tapes.push({driver,body,seed,tape:tape.map(s=>s+1).join('')})
    for(const [a,itemName] of strategies.entries())for(const [b,moveName] of strategies.entries()){
      const r=new Race(setup),k=r.player
      let walls=0,slow=0,lead=0,last=false,damaged=-1,count=0,ticks=0
      while(!r.result){
        const now=r.tick,wasFirst=r.place===1
        const steer=tape[now]??0
        const move=k.scrub || k.power.hit || (driver===1?k.draft:driver===2?r.field.some(o=>o.active && o!==k && Math.abs(o.s-k.s)<4):driver===3?Math.abs(road.segment(k.s+12).turn)>.004:!k.power.coffee)
        const boost=b===1?now%2===0:b===2 && now>=k.ready && (!!move || now>=k.ready+100)
        let item=a===1 && now%2===0
        if(a===2 && k.power.slot && now%6===0){
          const {reason,victims,near,behind}=aim(r,k)
          const slot=k.power.slot
          const threat=r.powers.shots.some(s=>s.life && s.target===0)
          item=!reason && (slot===1?!k.timer && !boost:[2,10].includes(slot)?near || threat:slot===4||slot===9?behind:slot===5?victims.some(o=>o.s<=k.s):true)
        }
        r.step({steer,item,boost})
        assert(r.tick<=r.limit)
        if(now>60 && !r.result && r.judge.stage<3 && wasFirst!==(r.place===1) && !r.facts.some(e=>e.outcome==='packed'))lead++
        if(r.place===4 && r.tick>300 && !r.result)last=true
        if(Math.abs(k.d)>=road.rail-.05)walls++
        if(k.speed<21)slow++
        if(damaged>=0 && k.speed>=22 && !k.power.hit && !k.power.drag && !k.power.slip && !k.scrub){count++;ticks+=r.tick-damaged;damaged=-1}
        for(const f of r.facts){
          if(f.outcome==='hit' && !f.target && damaged<0)damaged=r.tick
          if(f.outcome==='picked up')facts[0][f.item]++
          if(f.outcome==='fired')facts[1][f.item]++
          if(f.outcome==='hit')facts[2][f.item]++
        }
      }
      const s=k.stats
      stats.push([road.name,driver,body,seed,itemName,moveName,r.place,r.result.time,r.result.margin,s.passes,lead,+(last && r.place===1),s.hits,s.taken,s.helps,s.refused,s.used,s.casts,walls,slow,count,ticks,+(damaged>=0),s.contacts].join(','))
    }
  }
  writeFileSync(dir+'/tapes-'+i+'.json',JSON.stringify(tapes))
  writeFileSync(dir+'/strategy.csv',stats.join('\n'))
  writeFileSync(dir+'/effects.json',JSON.stringify({collected:facts[0],fired:facts[1],hit:facts[2]}))
  console.log(road.name,stats.length-1,'races,',tapes.length,'control tapes')
}
assert.equal(stats.length-1,7776)
