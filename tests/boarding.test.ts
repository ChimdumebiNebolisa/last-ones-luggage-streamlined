import { it,expect } from 'vitest'
import { Race,Clock } from '../src/race/sim.ts'
const idle={steer:0,boost:false}
it('brakes on steel, keeps turn-in, and lets go of ice naturally',()=>{
  for(const v of [2,4,7.8]) {
    const r=new Race()
    for(const k of r.field.slice(1)) k.active=false
    Object.assign(r.player,{s:330,d:0,steer:v/7.8,slip:v})
    for(let i=0;i<18;i++)r.step(idle)
    expect(r.player.slip).toBeLessThan(1)
    for(let i=18;i<60;i++)r.step(idle)
    if(v===7.8){
      expect(r.player.d).toBeGreaterThan(1)
      expect(r.player.d).toBeLessThan(1.2)
    }
  }
})
it('keeps normal turn-in from rest and reserves quicker braking for dry reversals',()=>{
  for(const side of [-1,1]){
    for(const initial of [0,.5,-.5]){
      const r=new Race(),k=r.player
      for(const bot of r.field.slice(1))bot.active=false
      Object.assign(k,{s:330,d:0,steer:0,slip:initial*side})
      r.step({...idle,steer:side*.5})
      expect(k.steer*side).toBeCloseTo(initial<0?.141:k.statsTune.slew,8)
    }
  }
})
it('uses the car’s steering rate under penalties, on ice, and in the air',()=>{
  for(const state of ['ice','slick','shove','scrub','hit','drag','air','landing','belt','steel']){
    const r=new Race(),k=r.player
    for(const bot of r.field.slice(1))bot.active=false
    const ice=state==='ice',belt=state==='belt'
    Object.assign(k,{s:ice?453:belt?496:330,d:ice?-4:belt?4.2:0,slip:4,steer:.5})
    if(state==='slick')k.power.slip=18
    if(state==='shove')k.power.wave=16
    if(state==='scrub')k.scrub=20
    if(state==='drag')k.power.drag=20
    if(state==='hit')k.power.hit=20
    if(state==='air')k.height=.8
    if(state==='landing')k.spring=.7
    expect(r.road.surface(k.s,k.d)).toBe(ice?'ice':belt?'belt':'steel')
    r.step({...idle,steer:-.25})
    expect(.5-k.steer,state).toBeCloseTo(belt||state==='steel'?.141:k.statsTune.slew,8)
  }
})
it('alternates partial-stick inputs and opposing taps without drifting into a rail',()=>{
  for(const sign of [-1,1])for(const amount of [.25,.5,.75]){
    const r=new Race(),k=r.player
    for(const bot of r.field.slice(1))bot.active=false
    Object.assign(k,{s:318,d:0})
    for(let n=0;n<112;n++){
      const side=(Math.floor(n/28)%2?-1:1)*sign
      const steer=side*(n%28<18?amount:n%28<20?-1:0)
      r.step({...idle,steer})
      expect(k.control.steer).toBe(steer)
      if(n%28===17)expect(k.slip*side).toBeGreaterThan(.75)
      expect(Math.abs(k.d)).toBeLessThan(2)
      expect(k.scrub).toBe(0)
    }
  }
})
it('separates continuously without repeated impact cues and rearms on separation',()=>{
  const r=new Race()
  const [a,b]=r.field
  r.field[2].active=r.field[3].active=false
  let bumps=0
  for(let tick=0;tick<100;tick++){
    Object.assign(a,{s:110,d:0,slip:3})
    Object.assign(b,{s:110,d:tick===70?4:1.6,slip:-3})
    r.step(idle)
    bumps+=r.events.filter(e=>e.cue==='bump').length
    expect(b.d-a.d).toBeGreaterThan(1.55)
  }
  expect(bumps).toBe(2)
})
it('accepts intervals through 250 ms inclusive and discards a stalled bank',()=>{
  const clock=new Clock()
  for(const n of [249,250,251]){
    let steps=0
    expect(clock.advance(n,()=>steps++)).toBe(n<=250)
    expect(steps).toBe(n>250?0:n===249?14:15)
  }
  expect(clock.bank).toBe(0)
})

import { aim,tune } from '../src/race/items.ts'
import { resolve,tuneStats } from '../src/race/drivers.ts'

function setup(s=1030,distance=3,side=0,driver=0){
  const r=new Race({driver})
  for(const k of r.field){
    k.s=k.prev=s+(k.id===1?distance:k.id?-k.id*10:0)
    k.d=k.lateral=k.id===1?side:0
    k.speed=22.35
    k.bot=false
  }
  r.player.power.slot=5
  return r
}
it('rotates every pairing without duplicates and retains native special cooldown',()=>{
  for(let driver=0;driver<4;driver++)for(let body=0;body<4;body++){
    const r=new Race({driver,body})
    expect(new Set(r.field.map(k=>k.driver)).size).toBe(4)
    expect(new Set(r.field.map(k=>k.body)).size).toBe(4)
    for(const k of r.field)expect(k.statsTune).toEqual(resolve(k.body))
    const a=setup(130,4,0,driver)
    a.tick=299
    a.step({...idle,boost:true})
    expect(a.player.timer).toBe(0)
    a.step({...idle,boost:true,boostPress:true})
    expect(a.player.ready).toBe(1200)
    expect(a.player.effect).toBe(driver)
    while(a.tick<1199)a.step(idle)
    a.step({...idle,boostPress:true})
    expect(a.player.stats.casts).toBe(1)
    a.step({...idle,boostPress:true})
    expect(a.player.stats.casts).toBe(2)

  }
})
it('gives the same car identical base movement with all four drivers',()=>{
  for(let body=0;body<4;body++){
    const results=Array.from({length:4},(_,driver)=>{
      const r=new Race({driver,body,pickups:false})
      for(const rival of r.field.slice(1))rival.active=false
      for(let t=0;t<160;t++)r.step({...idle,steer:t<45?.4:t<90?-.65:0})
      const {s,d,slip,speed}=r.player
      return {s,d,slip,speed}
    })
    expect(results).toEqual(Array(4).fill(results[0]))
  }
})
it('gives each stat a monotonic effect independently of the other six',()=>{
  const keys=Object.keys(tuneStats(Array(7).fill(7))) as (keyof ReturnType<typeof tuneStats>)[]
  for(const [i,key] of keys.entries())for(let v=1;v<10;v++){
    const row=Array(7).fill(7)
    row[i]=v
    const before=tuneStats(row)
    row[i]++
    const after=tuneStats(row)
    expect(Object.keys(after).filter(k=>after[k as typeof key]!==before[k as typeof key])).toEqual([key])
    expect((after[key]-before[key])*(i===4||i===5?-1:1)).toBeGreaterThan(0)
  }
})
it('uses a bounded directional overlay with no powertrain feedback',()=>{
  for(const [x,y] of [[3,0],[-3,0],[0,2],[0,-2],[2,-2],[0,0],[4.99,0],[5,0],[5.01,0]]){
    const control=setup(1038,x,y),test=setup(1038,x,y)
    const target=test.field[1],ref=control.field[1]
    const ratings=Array(7).fill(7),neutral={ratings,...tuneStats(ratings)}
    for(const k of [test.player,target,control.player,ref])k.statsTune=neutral
    test.step({...idle,itemPress:true});control.step(idle)
    expect(test.player.power.slot).toBe(0)
    if(x===0 && y===0)expect(target.power.side).not.toBe(0)
    if(Math.abs(x)===3)expect((target.s-ref.s)*Math.sign(x)).toBeGreaterThan(.13)
    for(let i=1;i<30;i++){test.step(idle);control.step(idle)}
    if(Math.abs(x)===3){
      expect(target.s-ref.s).toBeCloseTo(Math.sign(x)*3.41,1)
      expect(target.speed).toBeCloseTo(ref.speed,2)
    }
    if(!x && y)expect(target.d-ref.d).toBeCloseTo(Math.sign(y)*1.12,1)
    if(x===2)expect(target.s>ref.s && target.d<ref.d).toBe(true)
    if(x>=4.99)expect(target.s-ref.s).toBeLessThan(.02)
    expect(test.player.stats.helps).toBe(x>0 && x<5?1:0)
  }
})
it('checks owner, height, cap, shield, immunity and both sides of the final safety zone',()=>{
  for(const what of ['cap','shield','air','immune','blocked','legal']){
    const r=setup(what==='blocked'?1065:1063)
    const k=r.field[1]
    if(what==='cap')k.speed=26
    if(what==='shield')k.power.bubble=25
    if(what==='air')k.height=2
    if(what==='immune')k.power.immunity=12
    r.step({...idle,item:true})
    expect(r.player.stats.helps).toBe(what==='legal' || what==='cap'?1:0)
    expect(r.player.power.slot).toBe(0)
    if(what==='shield')expect(k.stats.blocks).toBe(1)
  }
})
it('discards invalid item on first press; holding never auto-fires or swaps a new pickup',()=>{
  const r=setup(55,15),k=r.player
  r.step({...idle,item:true})
  expect(k.stats.used).toBe(0)
  expect(k.stats.refused).toBe(1)
  expect(k.power.slot).toBe(0)
  expect(r.facts.some(f=>f.outcome==='rejected' && f.effect.startsWith('Discarded'))).toBe(true)
  k.power.slot=1
  for(let i=0;i<15;i++)r.step({...idle,item:true})
  expect(k.stats.used).toBe(0)
  expect(k.power.slot).toBe(1)
  r.step(idle)
  r.step({...idle,item:true})
  expect(k.stats.used).toBe(1)
  expect(k.power.slot).toBe(0)
})
it('keeps feedback factual and preserves delayed attribution with same-tick defense',()=>{
  const r=setup(100,3)
  r.field[1].control.item=true
  r.field[1].power.slot=3
  r.field[1].s=96
  r.step(idle)
  const shot=r.powers.shots[1]
  expect(shot.life).toBeGreaterThan(0)
  r.player.power.slot=2
  shot.s=r.player.s-.05
  r.step({...idle,item:true})
  expect(r.facts.at(-1)).toMatchObject({source:1,target:0,activation:shot.activation,outcome:'shielded'})
  expect(r.field[1].stats.hits).toBe(0)
  expect(r.player.stats.blocks).toBe(1)
  r.player.power.slot=6
  expect(aim(r,r.player).reason).toBe('No one ahead')
})

import { roads } from '../src/race/course.ts'
import { probe } from '../src/race/probe.ts'
import { margin } from '../src/race/voice.ts'
import { Judge } from '../src/race/score.ts'
it('validates measured directions with independent frozen controls',()=>{
  for(let i=0;i<7;i++){
    let last=0
    for(let value=1;value<=10;value++){
      const row=Array(7).fill(7)
      row[i]=value
      const result=probe(row)[i]
      if(value>1)expect((result-last)*([0,3].includes(i)?1:-1),i+' at '+value).toBeGreaterThan(0)
      last=result
    }
  }
})
it('gives each car a distinct measured advantage',()=>{
  const cars=Array.from({length:4},(_,body)=>probe(resolve(body).ratings))
  expect(new Set(cars.map(values=>values.join('/'))).size).toBe(4)
  const [excess,flyer,van,cold]=cars
  expect(excess[5]).toBe(Math.min(...cars.map(c=>c[5])))
  expect(flyer[0]).toBe(Math.max(...cars.map(c=>c[0])))
  expect(flyer[1]).toBe(Math.min(...cars.map(c=>c[1])))
  expect(van[3]).toBe(Math.max(...cars.map(c=>c[3])))
  expect(van[4]).toBe(Math.min(...cars.map(c=>c[4])))
  expect(cold[6]).toBe(Math.min(...cars.map(c=>c[6])))
})
it('has finite, forward, non-folding rail samples and separate lines on every road',()=>{
  for(const road of roads){
    for(const d of [-7.2,0,7.2]){
      let prev=road.point(-80,d)
      for(let s=-79;s<=road.length+80;s++){
        const p=road.point(s,d)
        if(!Number.isFinite(p.y+p.x+p.z) || (p.x-prev.x)*Math.sin(prev.yaw)-(p.z-prev.z)*Math.cos(prev.yaw)<=0)throw Error(road.name+' '+s)
        prev=p
      }
    }
    for(let i=1;i<3;i++)expect(road.lines[i]/26-road.lines[i-1]/18).toBeGreaterThan(.1)
    for(const [start,d] of road.jumps)for(const speed of [18,26]){
      const r=new Race({road})
      for(const o of r.field.slice(1))o.active=false
      Object.assign(r.player,{s:start-.1,d,speed})
      r.step(idle)
      expect(r.player.height).toBeGreaterThan(0)
      for(let j=0;j<130;j++)r.step(idle)
      expect(r.player.height).toBe(0)
    }
  }
})
it('keeps drafts, contact and pulses out of the other service lane',()=>{
  const r=new Race({road:roads[2]})
  const [a,b]=r.field
  a.s=940;b.s=943;a.d=-3.4;b.d=-1
  a.power.slot=5
  r.step({...idle,item:true})
  expect(a.power.slot).toBe(0)
  expect(a.draft).toBe(false)
})
it('preserves fractional elapsed loss time, not the end of its tick',()=>{
  const judge=new Judge()
  const racers=[0,1,2,3].map(id=>({id,marker:id,priority:id,from:370000000-[781173,10000,20000,247000][id],to:370000000-[781173,10000,20000,247000][id]+Math.round(1000000/3)}))
  racers[3].from=370000000-277500;racers[3].to=racers[3].from+375000
  judge.resolve(racers,1027)
  expect(judge.result?.time.toFixed(3)).toBe('17.129')
  expect(margin(judge.result!.margin)).toBe('0.53 m')
  expect(margin(.001)).toBe('<0.01 m')
})
it('records quantized commands and reproduces sub-frame taps, cancel and ordered events',()=>{
  for(const road of roads){
    const r=new Race({road,driver:3,body:1,seed:11,session:4})
    const facts=[]
    while(!r.result){
      const t=r.tick
      r.step({steer:Math.sin(t/80),item:t%120<18,itemPress:t%120===0||t%120===55,cancel:t%120===12,boost:false,boostPress:t%41===0,rear:t%85<6})
      facts.push(...r.facts)
    }
    const commands=r.replay.commands
    for(const rate of [30,60,144,0]){
      const copy=new Race({...r.replay.grid,road:roads.find(track=>track.name===r.replay.road)!}),clock=new Clock(),events:typeof copy.facts=[]
      let i=0,n=0
      while(!copy.result)clock.advance(rate?1000/rate:[21,4,36,17,12][n++%5],()=>{
        if(copy.result)return
        if(commands[i+1]?.[0]===copy.tick)i++
        const [,steer,f]=commands[i]
        copy.step({steer,item:!!(f&2),itemPress:!!(f&4),cancel:!!(f&16),boost:!!(f&1),boostPress:!!(f&8),rear:!!(f&32)})
        events.push(...copy.facts)
      })
      expect(events).toEqual(facts)
      expect(copy).toEqual(r)
    }
  }
})

it('does not grant or replace a case when a driver is packed',()=>{
  for(const when of [-1,0,1]){
    const race=setup(369.91)
    race.tick=999
    const [a,b,c,d]=race.field
    for(const k of [a,b,c]){k.s=369.89;k.d=3*(k.id-1)}
    d.s=361
    race.step({...idle,boost:when===0})
    expect(race.judge.stage).toBe(1)
    expect(a.power.slot).toBe(5)
    expect(a.stats.casts).toBe(when===0?1:0)
    expect(race.facts.filter(f=>f.target===0).every(f=>!['modifier','received','replaced'].includes(f.outcome))).toBe(true)
    race.step({...idle,boost:when===1})
    expect(a.effect).toBe(when===-1?-1:a.driver)
    expect(a.stats.casts).toBe(when===-1?0:1)
  }
})
it('keeps occupied slots across rows regardless of held input',()=>{
  for(const held of [false,true]){
    const r=setup(15,28),k=r.player
    k.power.held=held
    for(let i=0;i<4;i++){
      const row=r.powers.rows[k.power.cluster]
      k.prev=row[0]-.2;k.s=row[0]+.2;k.d=k.lateral=row[1]
      expect(r.powers.collect(k,r.field,i)).toBe(false)
      expect(k.power.slot).toBe(5)
    }
    expect(k.power.cluster).toBe(4)
  }
})
it('collects only an empty slot on a valid crossing, never changes occupied inventory',()=>{
  for(const mode of ['jump','miss','occupied','empty']){
    const r=setup(32,28),k=r.player
    if(mode!=='occupied')k.power.slot=0
    k.prev=63.8;k.s=64.13;k.d=k.lateral=mode==='miss'?5.8:0
    k.height=mode==='jump'?1.3:0
    expect(r.powers.collect(k,r.field,r.tick)).toBe(mode==='empty')
    if(mode==='occupied')expect(k.power.slot).toBe(5)
  }
})
it('credits the placer once for a delayed trap, cancels a packed owner and records a missed projectile',()=>{
  for(const removed of [false,true]){
    const r=setup(109,-10)
    const [a,b]=r.field
    a.power.slot=4
    r.step({...idle,item:true})
    const activation=r.facts.find(e=>e.outcome==='fired')!.activation
    if(removed){a.active=false;r.powers.remove(0)}
    for(let i=0;i<24;i++)r.step(idle)
    expect(b.power.slip>0).toBe(!removed)
    expect(r.history.filter(e=>e.activation===activation&&e.outcome==='hit'&&e.target===1&&e.source===0)).toHaveLength(removed?0:1)
  }
  const r=setup(101,8,6.3)
  r.field[1].control.steer=.8
  r.player.power.slot=3
  r.step({...idle,item:true})
  for(let i=0;i<tune.shotLife && r.powers.shots[0].life;i++)r.step(idle)
  expect(r.history.filter(e=>e.outcome==='missed')).toHaveLength(1)
  expect([r.player.stats.used,r.player.stats.hits]).toEqual([1,0])
})
it('keeps mixed pulse victims and three-way rail contact separate',()=>{
  const r=setup(1040,3)
  const [a,b,c,d]=r.field
  c.s=a.s-3;d.s=a.s;d.d=3
  r.step({...idle,item:true})
  expect([a.stats.used,a.stats.hits,a.stats.helps]).toEqual([1,2,1])
  expect(b.power.push>0 && c.power.push<0 && d.power.side>0).toBe(true)
  for(let i=0;i<120;i++){
    if(!i)for(const [j,k] of [b,c,d].entries()){k.d=6.2-j*.8;k.s=1040;k.slip=6-j}
    r.step(idle)
    for(const k of r.field)expect(Math.abs(k.d)<=r.road.rail && Math.abs(k.slip)<=8).toBe(true)
  }
})

it('clears an expired pulse and its directional effect',()=>{
  const r=setup(110,3,1)
  const [a,b]=r.field
  r.step({...idle,item:true})
  expect(a.stats.helps).toBe(1)
  expect(b.power.push).toBeGreaterThan(0)
  for(let i=0;i<30;i++)r.step(idle)
  expect([b.power.wave,b.power.push,b.power.side]).toEqual([0,0,0])
})
it('credits a forward shove even at the engine speed cap, without stacking a second shove',()=>{
  for(const speed of [22.35,26]){
    const r=setup(110,3,1)
    const [a,b,c]=r.field
    b.speed=speed
    r.step({...idle,item:true})
    const outcome=r.facts.find(f=>f.item===5 && f.target===b.id)!
    expect(outcome.outcome).toBe('assisted')
    expect(a.stats.helps).toBe(1)
    expect(b.power.assisted).toBe(outcome.outcome==='assisted')
    expect(b.power.side).toBeGreaterThan(0)
    const {push,side}=b.power
    c.s=b.s-3;c.d=b.d-1;c.power.slot=5;c.control.itemPress=true
    b.power.immunity=0
    r.step(idle)
    expect([b.power.push,b.power.side,b.power.wave]).toEqual([push,side,tune.wave-1])
  }
})
