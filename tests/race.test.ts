import { expect,it } from 'vitest'
import assert from 'node:assert/strict'
import { crossings,Judge } from '../src/race/score.ts'
import { segment,point,lines,surface,rail,roads } from '../src/race/course.ts'
import { Clock,Race } from '../src/race/sim.ts'
import { choose,clusters,protectedAt,tune,weights } from '../src/race/items.ts'
import { sorted,trackIds,localDay,type Entry } from '../src/race/records.ts'
import { rules } from '../src/race/drivers.ts'
import { run,pilot } from '../scripts/race-sweep.ts'

it('explains which tiebreak packed the last driver at a gate',()=>{
  for(const same of [true,false]){
    const j=new Judge()
    const line=lines[0]*1e6
    j.marks=[{id:2,tick:0,num:1,den:4},{id:0,tick:0,num:same?1:2,den:4}]
    const field=[0,1,2,3].map(id=>({id,priority:id===0?3:id-1,marker:99,
      from:line-5,to:line+([0,2].includes(id)?5:10)}))
    expect(j.resolve(field,2)).toBe(0)
    expect(j.tiebreak).toBe(same?'grid priority':'the 10 m marker')
    expect(j.result?.by).toBe(2)
  }
})

function orders<T>(items:T[]):T[][]{
  return items.length?items.flatMap((item,i)=>orders(items.filter((_,j)=>j!==i)).map(rest=>[item,...rest])):[[]]
}
it('resolves sub-tick crossings before marker rank and seeded priority in every permutation',()=>{
  for(const [line,values,expected] of [
    [370000,[[369900,370300,4,3],[369800,370200,1,2],[369840,370160,1,0],[369999,370380,5,1]],[3,0,2,1]],
    [690000,[[689800,690200,1,1],[689830,690170,3,0],[689820,690180,1,2]],[0,2,1]]
  ] as const){
    const field=values.map(([from,to,marker,priority],id)=>({id,from,to,marker,priority}))
    for(const f of orders(field)) expect(crossings(f,line,1,true).map(h=>h.id)).toEqual(expected)
  }
  for(const tie of [false,true]){
    const f=[{from:tie?1119820:1119880,to:tie?1120180:1120280},{from:1119800,to:1120200}]
      .map((c,id)=>({...c,from:c.from*1000,to:c.to*1000,id,marker:0,priority:1-id}))
    for(const field of orders(f)){
      const j=new Judge()
      j.stage=2
      j.resolve(field,4)
      expect(j.result?.shared).toBe(tie)
      expect(j.result?.time).toBeCloseTo((4+(tie?.5:.3))/60,12)
      expect(j.result?.place).toBe(1)
    }
  }
})
it('covers 288 full-field paths, boundaries and every ordered survivor pair',()=>{
  const counts=[0,0,0,0],pairs=new Set()
  for(const a of orders([0,1,2,3])) for(const b of orders(a.slice(0,3))) for(const c of orders(b.slice(0,2))){
    const judge=new Judge()
    for(const [stage,order] of [a,b,c].entries()){
      const line=lines[stage]*1e6
      const field=order.map((id,i)=>({id,from:line-1-i,to:line+50,marker:0,priority:id}))
      judge.resolve(field,stage,-1)
      assert.equal(judge.packed[stage],order.at(-1))
      assert.equal(judge.tickets[stage].length,3-stage)
      assert.equal(judge.resolve(field,stage,-1),undefined)
      assert.equal(judge.packed.length,stage+1)
    }
    counts[judge.packed.includes(0)?3-judge.packed.indexOf(0):0]++
    if(!judge.packed.slice(0,2).includes(0)) pairs.add(judge.packed.slice(0,2).join())
  }
  expect(counts).toEqual([72,72,72,72])
  expect(pairs.size).toBe(6)
  const f=[{id:1,from:99,to:100,priority:0,marker:0}]
  expect(crossings(f,100,1,true)).toHaveLength(1)
  expect(crossings(f,99,1,true)).toHaveLength(0)
})
it('samples a continuous banked road at metre intervals with safe cut separation',()=>{
  for(let i=0;i<1120;i++){
    const a=point(i),b=point(i+1),r=point(i,1),u=point(i,0,1)
    assert(Math.abs(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-1)<1e-9)
    assert(Math.abs((r.x-a.x)*(u.x-a.x)+(r.y-a.y)*(u.y-a.y)+(r.z-a.z)*(u.z-a.z))<1e-9)
    assert.equal(a.width,14.4)
  }
  expect(690/26-370/18).toBeCloseTo(5.98)
  expect(1120/26-690/18).toBeCloseTo(4.74)
  expect(Math.abs(segment(515).bank)).toBeGreaterThan(.12)
  expect(surface(471,-4)).toBe('ice')
  expect(surface(512,4)).toBe('belt')
  expect(surface(512,6)).toBe('shoulder')
})
it('gives a useful belt gain, bounded draft, handling penalties, ballistic jump and landing',()=>{
  function travel(s:number,d:number,target:number,draft=false){
    const r=new Race()
    const k=r.player
    k.s=s;k.d=d
    for(const a of r.field.slice(1)) a.active=false
    let high=0,landed=0
    while(k.s<target){
      if(draft){
        const a=r.field[1];a.active=true;a.s=k.s+6;a.d=k.d
      }
      r.step({steer:segment(k.s).turn*292/(7.8*k.statsTune.grip),boost:false})
      high=Math.max(high,k.height)
      if(r.events.some(e=>e.cue==='land')) landed++
      assert(Math.abs(k.d)<=rail && Math.abs(k.slip)<=8)
    }
    return {ticks:r.tick,high,landed,speed:k.speed}
  }
  const belt=travel(480,4.2,575)
  expect(travel(480,0,575).ticks-belt.ticks).toBeGreaterThan(13)
  expect(travel(480,2.45,575).ticks-belt.ticks).toBeGreaterThan(17)
  expect(travel(480,6,575).ticks).toBeGreaterThan(belt.ticks)
  expect(travel(322,0,347,true).speed).toBeCloseTo(new Race().player.statsTune.cruise+.58,2)
  const jump=travel(755,0,832)
  expect(jump.high).toBeGreaterThan(1)
  expect(jump.landed).toBe(1)
})
it('reaches every place with legal input and wins with steering alone after a mistake',()=>{
  expect(run(0,24,false,{lane:1})).toMatchObject({place:1,early:true,comeback:true})
  expect(run(1,2)).toMatchObject({place:1,comeback:true})
  expect([run(7,10).place,run(6,9).place,run(3,9).place]).toEqual([2,3,4])
})
it('matches full authoritative state at 30–144 Hz and under jitter, and rejects a 251 ms gap',()=>{
  const controls=run(5,9,true).trace
  let ref=''
  for(const rate of [30,60,90,120,144,0]){
    const r=new Race(),clock=new Clock()
    let i=0,n=0
    while(!r.result){
      clock.advance(rate?1000/rate:[11,17,38,4,22][n++%5],()=>{
        if(r.result) return
        if(controls[i+1]?.[0]===r.tick)i++
        const [,steer,boost,item]=controls[i]
        r.step({steer,boost:!!boost,item:!!item})
      })
    }
    ref ||= JSON.stringify(r)
    expect(JSON.stringify(r)).toBe(ref)
    expect(clock.advance(251,()=>assert.fail())).toBe(false)
    expect(clock.bank).toBe(0)
  }
})
it('filters malformed race records and orders numeric times stably',()=>{
  const date=new Date(2026,5,1,12)
  const entry:Entry={time:48.0001,id:'ab',name:'A',track:trackIds[0],day:localDay(date),completed:+date,rules,driver:0,body:0,hits:0,taken:0}
  expect(sorted([null,{...entry,time:3},entry,entry,{...entry,id:'b'},{...entry,id:'c',time:48}],entry).map(e=>e.id)).toEqual(['c','ab','b'])
})

const idle={boost:false,steer:0,item:false}
function duel(s=100){
  const r=new Race()
  r.player.s=s
  r.player.d=0
  const rival=r.field[1]
  rival.s=s+4
  rival.d=0
  r.field[2].s=s-10;r.field[3].s=s-20
  return r
}
for(let item=1;item<=10;item++) it('uses pickup '+item+' independently of native special',()=>{
  const r=duel(),k=r.player
  r.tick=300;k.power.slot=item
  r.step({steer:0,boost:true,item:true})
  expect(k.effect).toBe(0)
  expect(k.stats.casts).toBe(1)
  expect(k.power.slot).toBe(item===10?10:0)
  const a=r.field[1]
  const effects=[0,k.power.coffee,k.power.bubble,r.powers.shots[0].life,r.powers.traps[0].life,
    k.power.pulse,a.power.drag,r.powers.strips[0].life,k.power.flash,r.powers.barriers[0].life,k.power.swap]
  expect(effects[item]).toBeGreaterThan(0)
  if(item===5) expect(a.power.push).toBeGreaterThan(0)
  k.power.slot=item
  r.step({steer:0,boost:true,item:true})
  expect(k.power.slot).toBe(item)
  expect(k.stats.casts).toBe(1)
})
it('blocks a projectile, intercepts overlapping hazards and cleans up eliminated racers',()=>{
  const r=duel(),a=r.field[1]
  r.player.power.slot=3;a.power.bubble=300
  r.step({...idle,item:true})
  for(let i=0;i<24 && a.power.bubble;i++) r.step(idle)
  expect(a.power.bubble).toBe(0)
  expect(a.power.hit).toBe(0)
  expect(a.power.immunity).toBe(75)
  for(const owner of [1,2,3]) Object.assign(r.powers.traps[owner],{life:100,owner,d:r.player.d,s:r.player.s+.05})
  r.step(idle)
  expect(r.player.power.slip).toBe(Math.round(42*r.player.statsTune.penalty))
  expect(r.events.filter(e=>e.cue==='hit')).toHaveLength(1)
  Object.assign(r.powers.shots[0],{life:40,owner:0,target:1})
  r.powers.remove(1)
  expect(r.powers.shots[0].life+r.powers.traps[1].life).toBe(0)
})
it('protects every approach, allows thrust and defence, discards invalid attacks and clears harm',()=>{
  for(const line of lines) for(let item=1;item<=6;item++){
    const r=duel(line-52.1),p=r.player.power
    expect(protectedAt(line-52)).toBe(true)
    p.slip=p.drag=p.hit=40
    r.step(idle)
    expect(p.slip+p.drag+p.hit).toBe(0)
    p.slot=item
    r.step({...idle,item:true})
    expect(p.slot).toBe(0)
    if(item>2)expect(r.facts.some(f=>f.outcome==="rejected" && f.effect.startsWith("Discarded"))).toBe(true)
  }
})
it('sweeps each pickup once, spending old items before collection and retaining inventory through cuts',()=>{
  const r=duel(63.9),k=r.player
  k.speed=26;k.power.slot=1
  r.step({...idle,item:true})
  expect(k.power.cluster).toBe(1)
  expect(k.power.slot).toBeGreaterThan(0)
  const slot=k.power.slot
  expect(r.powers.collect(k,r.field,2)).toBe(false)
  for(const a of r.field) a.s=369.92-a.id*.05
  r.step({...idle,item:true,boost:true})
  expect(k.power.slot).toBe(slot)
  r.step({...idle,item:true,boost:true})
  expect(new Race().player.power.slot).toBe(0)
  expect(clusters).toHaveLength(7)
})
it('renormalizes each remaining position, excluding leader attacks and last-place traps',()=>{
  for(const count of [2,3,4]) for(let rank=1;rank<=count;rank++){
    const row=weights[rank===1?0:rank===count?2:1],counts=Array(10).fill(0)
    for(let i=0;i<10000;i++) counts[choose(rank,count,0,0,(i+.5)/10000)-1]++
    expect(counts).toEqual(row.map(w=>w*100))
  }
})

it('checks every item from every active position, including two-driver target rejection',()=>{
  for(const count of [2,3,4]) for(let rank=1;rank<=count;rank++) for(let item=1;item<=6;item++){
    const r=new Race()
    for(const a of r.field){
      a.active=a.id<count
      a.s=100+(!a.id?0:a.id<rank?2:-2)
      a.d=a.id*.5
    }
    r.player.power.slot=item
    r.powers.activate(r,r.player)
    expect(r.player.power.slot).toBe(item)
    r.player.control.item=true
    r.powers.activate(r,r.player)
    expect(r.player.power.slot).toBe(0)
    if(item===5) for(const a of r.field) assert(Math.abs(a.slip)<=4.8)
  }
})

it('gives each driver their own case and keeps an occupied inventory untouched',()=>{
  const r=new Race()
  for(const k of r.field){
    k.prev=63.74
    k.s=64.17
    k.d=k.lateral=clusters[0][k.id+1]
    assert(r.powers.collect(k,r.field,0))
    const slot=k.power.slot
    k.prev=196.8;k.s=197.2
    assert(!r.powers.collect(k,r.field,1))
    assert.equal(k.power.slot,slot)
    assert.equal(k.power.cluster,2)
  }
})

it('keeps one collected case empty for exactly 90 ticks without affecting its neighbor',()=>{
  const r=new Race(),[a,b,c,d]=r.field
  const [s,lane,neighbor]=clusters[0]
  for(const k of r.field){
    k.prev=s-.2;k.s=s+.2;k.d=k.lateral=k===d?neighbor:lane
  }
  expect(tune.pickupRespawn).toBe(90)
  expect(r.powers.collect(a,r.field,100)).toBe(true)
  expect(r.powers.pickupAge(0,0,100)).toBe(0)
  expect(r.powers.collect(d,r.field,100)).toBe(true)
  expect(r.powers.collect(b,r.field,189)).toBe(false)
  expect(b.power.slot).toBe(0)
  expect(r.powers.collect(c,r.field,190)).toBe(true)
  expect(r.powers.pickupAge(0,0,190)).toBe(0)
})

it('awards a contested case to the racer who reached it first within the tick',()=>{
  const r=new Race(),[a,b,c,d]=r.field
  c.active=d.active=false
  const [s,lane]=clusters[0]
  for(const k of [a,b]){
    k.bot=false;k.d=k.lateral=lane
    k.s=s-(k===a?.3:.1)
  }
  r.step(idle)
  expect(a.power.slot).toBe(0)
  expect(b.power.slot).toBeGreaterThan(0)
  expect(r.facts.filter(f=>f.outcome==='picked up').map(f=>f.source)).toEqual([b.id])
})

it('does not collect a nearby case through a lane divider',()=>{
  const road=roads[2],r=new Race({road}),k=r.player
  const row=road.rows.findIndex(([s])=>road.separated(s))
  const [s]=road.rows[row]
  k.power.cluster=row
  k.prev=s-.2;k.s=s+.2;k.d=k.lateral=road.divider[2]-.01
  expect(r.powers.collect(k,r.field,100,road)).toBe(false)
  expect(k.power.slot).toBe(0)
})

it('prevents traps and shots bypassing protection or re-hitting an immune driver',()=>{
  const r=duel(317.9)
  Object.assign(r.powers.traps[1],{s:318,d:0,owner:1,life:5})
  Object.assign(r.powers.shots[1],{s:317.8,d:0,owner:1,target:0,life:12})
  r.step(idle)
  expect(r.powers.shots[1].life).toBe(0)
  expect(r.player.power.immunity+r.player.power.slip+r.player.power.hit).toBe(0)
  const other=duel()
  const player=other.player
  for(let i=0;i<2;i++){
    Object.assign(other.powers.traps[1],{s:player.s+.1,d:0,owner:1,life:5})
    other.step(idle)
  }
  expect(player.power.slip).toBe(Math.round(42*player.statsTune.penalty)-1)
  expect(player.power.immunity).toBe(74)
  Object.assign(other.powers.shots[1],{s:98,d:0,owner:1,target:0,life:12})
  other.powers.remove(1)
  expect(other.powers.shots[1].life).toBe(0)
})

it('does not require pickups or stack thrust past the common cap',()=>{
  const r=new Race()
  for(const k of r.field) k.power.cluster=clusters.length
  while(!r.result) r.step(pilot(r,0))
  expect(r.result.place).toBe(1)
  expect(r.field.every(a=>!a.power.last)).toBe(true)
  const fast=duel()
  fast.player.power.slot=1
  for(let i=0;i<90;i++){
    fast.step({steer:0,item:true,boost:true})
    assert(fast.player.speed<=26)
  }
  expect(fast.player.power.coffee+fast.player.timer).toBe(0)
})

it('has no inherited ability across cuts and activates only native special',()=>{
  for(const boost of [true,false]){
    const r=new Race()
    r.tick=300
    r.player.power.slot=2
    for(const k of r.field) k.s=369.94-k.id*.05
    r.step({steer:0,boost,item:true})
    expect(r.events.filter(e=>e.cue==='zip')).toHaveLength(1)
    expect(r.player.timer).toBe(boost?72:0)
    expect(r.player.effect).toBe(boost?r.player.driver:-1)
    expect(r.player.power.slot).toBe(0)
    expect(r.player.power.bubble).toBe(300)
    expect(r.player.stats.casts).toBe(+boost)
    expect(r.facts.some(f=>['received','replaced','modifier'].includes(f.outcome))).toBe(false)
    // Release and press again; surviving a gate must not refill cooldown or slots.
    r.step({steer:0,boost:false,item:false})
    r.step({steer:0,boost:true,item:true})
    expect(r.player.stats.casts).toBe(1)
    expect(r.player.effect).toBe(r.player.driver)
    expect(r.player.power.slot).toBe(0)
  }
})
