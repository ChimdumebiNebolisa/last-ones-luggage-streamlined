import { it,expect } from 'vitest'
import { Race,roster } from '../src/race/sim.ts'
import { roads } from '../src/race/course.ts'
import { tune } from '../src/race/items.ts'
import { Coach,lesson } from '../src/race/school.ts'
import { freezeTicks } from '../src/race/drivers.ts'

const coast={steer:0,boost:false}
function scene(driver=0,s=135,road=0){
  const r=new Race({driver,road:roads[road],pickups:false})
  r.tick=300
  for(const k of r.field){
    k.active=k.id<2
    k.bot=false
    k.d=k.lateral=0
    k.s=k.prev=s+5*k.id
    k.speed=22
  }
  return r
}
it.each(['centre','dodge','shield','jump','gate','split'])('resolves the same 5 m suitcase launch with %s',mode=>{
  const r=scene(0,mode==='gate'?310:mode==='split'?445:135,mode==='split'?3:0)
  const [k,a]=r.field
  k.power.slot=3
  if(mode==='dodge')a.d=4
  if(mode==='shield'){a.power.slot=2;a.control.item=true}
  if(mode==='jump'){a.rise=6.4;a.air=r.road.point(a.s,0).y+1.8;a.height=1.8}
  if(mode==='split'){k.d=-1.2;a.d=1.2}
  r.step({...coast,item:true})
  for(let i=0;i<38;i++)r.step(coast)
  expect(r.history.some(e=>e.outcome==='hit' && e.item===3 && e.target===1)).toBe(mode==='centre')
  expect(a.stats.blocks).toBe(mode==='shield'?1:0)
  expect(r.powers.shots.some(b=>b.life)).toBe(false)
  expect(k.power.slot).toBe(0)
})
it('clears a Heavy Trunk at the protection boundary and spends a shield at impact',()=>{
  for(const s of [135,311])for(const shield of [true,false]){
    const r=scene(0,s),[k,a]=r.field
    k.power.slot=6
    if(shield){a.power.slot=2;a.control.item=true}
    r.step({...coast,item:true})
    expect(a.power.drag>0).toBe(!shield)
    const first=a.power.drag
    for(let i=0;i<9;i++)r.step(coast)
    expect(a.power.drag).toBe(shield || s===311?0:first-9)
    expect(a.stats.blocks).toBe(+shield)
  }
})
it('uses the same impact for the Priority Boarding recovery comparison',()=>{
  const after=[false,true].map(boost=>{
    const r=scene(),k=r.player
    k.scrub=k.power.hit=25
    r.step({...coast,boost})
    return [k.scrub,k.power.hit,k.timer,k.speed]
  })
  expect(after[1][0]).toBeLessThan(after[0][0])
  expect(after[1][1]).toBeLessThan(after[0][1])
  expect(after[1][2]).toBe(72)
  expect(after[1][3]).toBeGreaterThan(after[0][3])
})
it('keeps regular bumper contact inside and outside approach protection while Hugh is invulnerable',()=>{
  for(const s of [136,321]){
    const kicks=[false,true].map(boost=>{
      const r=scene(2,s),[k,a]=r.field
      a.s=k.s;a.d=1.68;k.slip=3
      r.step({steer:1,boost})
      expect(k.stats.contacts).toBe(1)
      if(boost)expect(k.timer).toBe(roster[2].ticks)
      return a.slip
    })
    expect(kicks[1]).toBeCloseTo(kicks[0],8)
  }
})
it('lays the entire belt ahead and lets grounded racers boost from entry to exit',()=>{
  const r=scene(0,88.5),[k,a]=r.field
  a.s=k.s-6
  k.power.slot=7
  const start=k.s
  r.step({...coast,item:true})
  const belt=r.powers.strips[0]
  expect(belt.s).toBe(start+tune.stripLead)
  expect(k.power.belt).toBe(0)
  const samples=new Map<number,number>()
  for(let i=0;i<68;i++){
    const s=k.s
    r.step(coast)
    if(k.power.belt===tune.stripBoost)samples.set(s,k.power.belt)
  }
  const points=[...samples.keys()]
  expect(points[0]).toBeGreaterThanOrEqual(belt.s)
  expect(points[0]-belt.s).toBeLessThan(.44)
  expect(belt.s+tune.stripLength-points.at(-1)!).toBeLessThan(.44)
  expect(k.power.coffee).toBe(0)
  expect(belt.life).toBeGreaterThan(0)
  a.s=belt.s;a.power.belt=0;a.height=1
  r.powers.rideStrips(r)
  expect(a.power.belt).toBe(0)
  a.height=0
  r.powers.rideStrips(r)
  expect(a.power.belt).toBe(tune.stripBoost)
})
it('lets Bread Alert dodge a suitcase and steer in the air without adding thrust',()=>{
  const [ground,hop,coffee]=['ground','hop','coffee'].map(mode=>{
    const r=scene(1),[k,a]=r.field
    a.s=a.prev=k.s-6;a.power.slot=3;a.control.item=true
    if(mode==='coffee')k.power.slot=1
    r.step({...coast,boost:mode==='hop',item:mode==='coffee'})
    return r
  })
  expect(hop.player.speed).toBe(ground.player.speed)
  expect(hop.player.speed).toBeLessThan(coffee.player.speed)
  expect(hop.player.flying).toBe(true)
  for(let i=0;i<36;i++){ground.step(coast);hop.step(coast)}
  expect(ground.player.stats.bagsHit).toBe(1)
  expect(hop.player.stats.bagsHit).toBe(0)
  expect(hop.player.height).toBeGreaterThan(1.3)
  const lane=hop.player.d
  for(let i=0;i<25;i++)hop.step({...coast,steer:1})
  expect(hop.player.d-lane).toBeGreaterThan(1.5)
  for(let i=0;i<38;i++)hop.step(coast)
  expect(hop.player.flying).toBe(false)
  expect(hop.player.height).toBe(0)
})
it('makes Hugh invulnerable to pickups for exactly four seconds, without spending his bubble',()=>{
  const r=scene(2),[k,a]=r.field
  k.power.slip=k.power.drag=k.power.hit=25
  k.power.bubble=100
  a.s=k.s-6;a.power.slot=6;a.control.item=true
  r.step({...coast,boost:true})
  expect(k.scrub+k.power.slip+k.power.drag+k.power.hit).toBe(0)
  expect(k.timer).toBe(240)
  expect(k.power.bubble).toBe(99)
  expect(r.facts.at(-1)).toMatchObject({item:6,target:0,outcome:'resisted',effect:'Invulnerable'})
  expect(k.stats.blocks).toBe(0)
  for(let t=1;t<240;t++)r.step(coast)
  expect(k.timer).toBe(1)
  a.s=k.s-6;a.control.itemPress=true;a.power.slot=6
  r.step(coast)
  expect(k.timer).toBe(0)
  expect(k.power.drag).toBeGreaterThan(0)
})
it('freezes exactly one rival for half a second across the course, through gate and item immunity',()=>{
  const r=scene(3,450),[k,a,b]=r.field
  a.s=a.prev=1082
  b.active=true;b.s=b.prev=1077;b.d=b.lateral=3
  b.height=1;b.rise=.6;b.air=r.road.point(b.s,b.d).y+1;b.power.immunity=20
  b.control.steer=1
  r.step({...coast,boost:true})
  const position=[b.s,b.d,b.height]
  expect(freezeTicks).toBe(30)
  expect([a.power.freeze,b.power.freeze]).toEqual([0,freezeTicks])
  expect(r.facts.find(f=>f.signature===3 && f.outcome==='hit')).toMatchObject({target:2,duration:freezeTicks})
  for(let t=1;t<freezeTicks;t++)r.step(coast)
  expect([b.s,b.d,b.height]).toEqual(position)
  expect(b.power.freeze).toBe(1)
  r.step(coast)
  expect(b.power.freeze).toBe(0)
  expect(b.s).toBeGreaterThan(position[0])
  expect(k.stats.casts).toBe(1)
})
it.each(['shield','Hugh','no rival'])('keeps racers moving when Sleet Feet meets %s',mode=>{
  const r=scene(3,135),[k,a]=r.field
  const rival=mode==='Hugh'?r.field.find(o=>o.driver===2)!:a
  if(mode==='shield'){
    a.s=k.s-12;a.power.slot=2;a.control.item=true
  }else if(mode==='Hugh'){
    a.active=false;rival.active=true;rival.s=k.s+10;rival.control.boost=true
  }else a.active=false
  r.step({...coast,boost:true})
  expect(rival.power.freeze).toBe(0)
  expect(rival.stats.blocks).toBe(Number(mode==='shield'))
  expect(k.stats.casts).toBe(Number(mode!=='no rival'))
  if(mode!=='no rival')expect(r.facts.find(f=>f.signature===3 && f.target===rival.id)?.outcome).toBe(mode==='Hugh'?'resisted':'shielded')
})
it('holds Employee Benefits through recharge without earning a second cast',()=>{
  const r=lesson(3),c=new Coach(3)
  for(let i=0;i<350;i++)c.update(r,coast)
  expect(c.wait).toBe('special')
  c.update(r,{steer:0,boost:true,boostPress:true})
  const recharged=r.player.ready
  for(let i=0;i<1100;i++)c.update(r,{steer:0,boost:true,boostPress:false})
  expect(r.tick).toBe(recharged)
  expect(c.wait).toBe('special')
  expect(r.player.stats.casts).toBe(1)
  c.update(r,coast)
  c.update(r,{steer:0,boost:true,boostPress:true})
  expect(r.player.stats.casts).toBe(2)
})

it('records the applied Espresso duration including the Priority Boarding overlap',()=>{
  for(const driver of [0,1,2,3])for(const delay of [-1,0,24,120]){
    const r=scene(driver)
    r.player.power.slot=1
    for(let i=0;i<=Math.max(0,delay);i++)r.step({...coast,boost:i===0 && delay>=0,item:i===Math.max(0,delay)})
    const fired=r.facts.find(f=>f.outcome==='fired' && f.item===1)
    expect(r.player.power.coffee).toBe(driver===0 && delay>=0 && delay<72?102:84)
    expect(fired?.duration).toBe(r.player.power.coffee)
  }
})
