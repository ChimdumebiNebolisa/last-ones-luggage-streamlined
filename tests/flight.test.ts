import { it,expect } from 'vitest'
import { lesson,learned,lapPreview } from '../src/race/school.ts'

it('rejects a mirror glance after blocking the demonstrated shot',()=>{
    const r=lesson(5)
    for(let t=0;t<132;t++) r.step({steer:0,boost:false,item:t===4,rear:t>=128})
    expect(r.player.stats.blocks).toBe(1)
    expect(Boolean(learned(5,r,true))).toBe(false)
})

import { Race,roster } from '../src/race/sim.ts'
import { roads } from '../src/race/course.ts'
import { items } from '../src/race/items.ts'

it('loads the six schedules and all 10 distinct pickups',()=>{
  expect(roads.map(r=>r.name)).toEqual(['Gate Expectations','Carousel 6','Last Connection','Terminal Rush','Frozen Freight','Duty Free-for-All'])
  expect(new Set(items.slice(1)).size).toBe(10)
})
const idle={steer:0,boost:false}
it('demonstrates Car Swap with and without a shield, and discards it when no one is ahead',()=>{
  for(const mode of ['swap','shield','no target']){
    const r=demonstration(9),a=r.field[1]
    if(mode==='shield')a.power.bubble=90
    if(mode==='no target')a.active=false
    for(let i=0;i<60;i++)demoStep(r)
    expect(r.history.some(f=>f.effect==='Positions swapped')).toBe(mode==='swap')
    expect(r.player.power.slot).toBe(0)
    expect([...r.usedItems]).toEqual(mode==='no target'?[]:[10])
    expect(a.stats.blocks).toBe(Number(mode==='shield'))
  }
})

import { Coach,demonstration,demoStep,guide } from '../src/race/school.ts'
import { replay,settleField } from '../src/race/sim.ts'
import { podium } from '../src/race/score.ts'
import { checkpoint,newCup,recover,loadCup,settle,totals,openSetup,ticket } from '../src/race/cup.ts'

it('settles survivors once while the packed racer keeps the result and pose',()=>{
  const r=new Race()
  while(!r.result)r.step({...idle,steer:-1})
  const pose=JSON.stringify(r.field),result=r.result
  expect(result.place).toBe(4)
  expect(settleField(r).map(o=>o.place)).toEqual([1,2,3,4])
  expect(JSON.stringify(r.field)).toBe(pose)
  expect(settleField(r)).toBe(r.standings)
  expect(r.result).toBe(result)
})
it('awards full points on all eight exact tie patterns',()=>{
  for(const [ranks,points] of [['1234','10,7,5,2'],['1134','10,10,5,2'],['1224','10,7,7,2'],['1233','10,7,5,5'],['1114','10,10,10,2'],['1222','10,7,7,7'],['1133','10,10,5,5'],['1111','10,10,10,10']]){
    const order=podium([...ranks].map((n,id)=>({id,tick:30,num:+n,den:9})))
    expect(order.map(o=>o.points).join()).toBe(points)
  }
})
it('reconstructs lap two after ten seconds of held input and settles only once',()=>{
  const cup=newCup(2,3,[9,10,11,12,13,9],2)
  const r=new Race(openSetup(ticket(cup)))
  while(r.lap===1)r.step(idle)
  for(let i=0;i<601;i++)r.step({...idle,steer:1})
  checkpoint(cup,r,true)
  const saved=loadCup(2)!
  const restored=recover(saved)
  expect(r.tick-r.replay.commands.at(-1)![0]).toBe(601)
  expect(restored.field).toEqual(r.field)
  expect(restored.powers).toEqual(r.powers)
  while(!restored.result)restored.step(idle)
  expect(restored.judge.tickets[2]).toHaveLength(4)
  expect(restored.field.every(k=>!('charge' in k) && !('bonus' in k))).toBe(true)
  settle(saved,restored,null)
  settle(saved,restored,null)
  expect(saved.rounds).toHaveLength(1)
  expect(totals(saved).map(row=>row.points)).toEqual([10,7,5,2])
  expect(()=>replay(r.setup,[[0,2,0]],100)).toThrow()
})
it('plays each item and signature in a production simulation',()=>{
  expect(guide).toHaveLength(14)
  for(let i=0;i<14;i++){
    const r=demonstration(i)
    for(let j=0;j<75;j++)demoStep(r)
    expect(r.history.some(e=>e.source===0 && (i<10?e.outcome==='fired' && e.item===i+1:e.outcome==='special' && e.signature===i-10)),guide[i][0]).toBe(true)
  }
})
it.each([0,1,2,3,4,5])('waits for player action in lesson %i',i=>{
  const r=lesson(i),coach=new Coach(i)
  let stops=0
  for(let j=0;j<2900 && !coach.done;j++){
    const a=coach.wait
    if(a && a!=='release'){
      const tick=r.tick
      for(let n=0;n<1800;n++)coach.update(r,idle)
      expect(r.tick).toBe(tick)
      stops++
    }
    coach.update(r,{steer:a==='right'||i===0 && coach.phase===1 && !a?1:a==='left'?-1:0,
      boost:a==='special',boostPress:a==='special',item:a==='item',
      itemPress:a==='item',rear:a==='rear'})
  }
  expect(coach.done,JSON.stringify([r.tick,coach.phase,coach.wait,r.player.stats,r.player.s,r.player.d])).toBe(true)
  expect(stops).toBeGreaterThan(0)
})

it('retries the live mirror prompt with the original shot still in flight',()=>{
  const coach=new Coach(5),r=lesson(5)
  for(let i=0;i<40;i++)coach.update(r,idle)
  coach.update(r,{...idle,rear:true})
  coach.update(r,idle)
  const target=coach.seen,shots=structuredClone(r.powers.shots)
  coach.update(r,{...idle,item:true,itemPress:true})
  const again=coach.retry()!
  expect(again.tick).toBe(35)
  expect(again.powers.shots).toEqual(shots)
  expect(coach.seen).toBe(target)
  expect(coach.wait).toBe('item')
  expect(again.player.power.slot).toBe(2)
})

it('rejects a different projectile even when a shield blocks it after Rear',()=>{
  const coach=new Coach(5),r=lesson(5)
  for(let i=0;i<40;i++)coach.update(r,idle)
  coach.update(r,{...idle,rear:true})
  coach.update(r,idle)
  const shot=r.powers.shots.find(s=>s.life && s.target===0)!
  expect(shot.activation).toBe(coach.seen)
  shot.activation++
  coach.update(r,{...idle,item:true,itemPress:true})
  for(let i=0;i<160;i++)coach.update(r,idle)
  expect(r.player.stats.blocks).toBe(1)
  expect(coach.after).toBe(0)
  expect(coach.done).toBe(false)
})

it('clears both gates and requires only the driver’s native special',()=>{
  const r=lesson(4),coach=new Coach(4)
  while(!coach.wait && r.tick<2600)coach.update(r,{...idle,boost:true})
  expect(coach.wait).toBe('special')
  expect(r.judge.stage).toBe(2)
  expect(coach.prompt).toContain(roster[r.player.driver].boost)
  expect(r.player.stats.casts).toBe(0)
  expect(r.player).not.toHaveProperty('charge')
  expect(r.player).not.toHaveProperty('bonus')
  coach.update(r,{...idle,boost:true,boostPress:true})
  for(let i=0;i<50;i++)coach.update(r,{...idle,boost:true})
  expect(r.player.stats.casts).toBe(1)
  expect(coach.done).toBe(true)
})

import { itemFeedback,itemReason,line,margin,summary } from '../src/race/voice.ts'
import type { Fact } from '../src/race/drivers.ts'

it('describes confirmed item outcomes and explains why an item was discarded',()=>{
  const fact:Fact={session:1,seq:1,tick:500,source:0,target:1,item:3,signature:-1,activation:4,
    outcome:'hit',effect:'Bag',duration:28}
  expect(itemFeedback(fact,'Crumbs')).toBe('Hit Crumbs')
  expect(itemFeedback({...fact,outcome:'shielded'},'Crumbs')).toBe('Crumbs’s shield blocked it')
  expect(itemFeedback({...fact,outcome:'missed'},'Crumbs')).toBe('Suitcase missed')
  expect(itemFeedback({...fact,item:10,outcome:'missed'},'Crumbs')).toBe('Car Swap fell through')
  expect(itemFeedback({...fact,item:0,signature:3},'Crumbs')).toBe('Froze Crumbs')
  expect(itemFeedback({...fact,outcome:'fired'},'Crumbs')).toBe('')
  expect(itemFeedback({...fact,outcome:'rejected',effect:'Discarded: Attacks off'},'')).toBe('Item discarded. Item attacks are off near the gate')
  expect(itemReason('Target guarded')).toBe('That racer is protected')
})

it('keeps assists and blocks out of the three on-screen race counters',()=>{
  const r=new Race()
  Object.assign(r.player.stats,{passes:1,blocks:2,helps:2,used:3,hits:0,taken:1})
  expect(summary(r)).toBe('1 clean pass, 0 hits landed, 1 taken')
  expect(margin(.534506)).toBe('0.53 m')
  expect(margin(.004)).toBe('<0.01 m')
})

it('rotates lines across drivers without claiming an assist on the wrong rival',()=>{
  const r=new Race()
  r.judge.result={time:48,place:2,margin:3,by:2,shared:false}
  r.player.stats.assisted=2
  expect(line(r,1)).not.toContain('assisting')
  r.player.stats.assisted=4
  expect(line(r,1)).toContain('assisting')
  const next=new Race()
  next.judge.result=r.judge.result
  next.player.stats.assisted=4
  expect(line(next,1)).not.toContain('assisting')
  next.judge.result={...r.result!,margin:0,shared:true,place:1}
  const joint=[line(next,1),line(next,1)]
  expect(joint[0]).not.toBe(joint[1])
  for(const joke of joint)expect(joke).toMatch(/armrest|Two boarding|half|both/)
  const prix=new Race({prix:true})
  prix.judge.result=r.judge.result
  for(let i=0;i<10;i++)expect(line(prix,i)).not.toMatch(/cargo|assisting|seat|Packed/i)
})

it('cycles through close-call quips before using the normal elimination lines',()=>{
  const r=new Race()
  r.judge.result={time:31,place:3,margin:.45,by:1,shared:false}
  expect([line(r,0),line(r,0),line(r,0)]).toEqual([
    'We could see you. We closed the doors anyway.',
    'Your bumper made a persuasive case. The gate denied it.',
    'Please direct complaints about that inch to the nearest carousel.'
  ])
  const regular=Array.from({length:8},()=>line(r,0))
  expect(new Set(regular).size).toBe(regular.length)
  expect(line(r,0)).not.toBe(regular.at(-1))
})

it('completes every guide variant with the advertised result and no unrelated pickup',()=>{
  for(let i=0;i<guide.length;i++)for(const v of [0,...([1,2,4,9,11,13].includes(i)?[1]:[]),...(i===2?[2]:[])]){
    const r=demonstration(i,v)
    let guarded=false
    for(let j=0;j<336;j++){
      demoStep(r)
      if(r.facts.some(f=>f.item===3 && f.outcome==='missed'))guarded=r.road.safe(r.field[1].s)
    }
    const tag=guide[i][0]+' variant '+v
    expect(r.tick,tag).toBe(636)
    expect(r.result,tag).toBeUndefined()
    expect(r.history.some(e=>e.outcome==='picked up'),tag).toBe(false)
    if(i===2){
      const impacts=r.history.filter(e=>e.item===3)
      expect(impacts.map(f=>f.outcome),tag).toEqual(['fired',v?'missed':'hit'])
      expect(impacts[0].target).toBe(impacts[1].target)
      expect(impacts[0].activation).toBe(impacts[1].activation)
      expect(guarded,tag).toBe(v===2)
    }
    if(i===8)expect(r.history.some(e=>e.item===9 && e.outcome==='hit'),tag).toBe(true)
    if(i===13)expect(r.history.some(e=>e.target===1 && e.signature===3 && e.outcome===(v?'shielded':'hit')),tag).toBe(true)
    if(i===12)expect(r.history.some(e=>e.target===0 && e.item===6 && e.effect==='Invulnerable'),tag).toBe(true)
    if(i===11 && v)expect(r.history.some(e=>e.item===3 && e.target===0 && e.outcome==='missed'),tag).toBe(true)
    if(i===4){
      expect(r.history.some(e=>e.item===5 && e.target===1 && e.outcome==='assisted'),tag).toBe(true)
      expect(r.history.some(e=>e.item===5 && e.target===2 && e.outcome===(v?'shielded':'hit')),tag).toBe(true)
    }
    if(i===9)expect(r.history.some(e=>e.item===10 && e.outcome===(v?'shielded':'hit')),tag).toBe(true)
    if(i>=10)expect(r.history.some(e=>e.outcome==='expired' && e.source===0 && e.effect==='Special'),tag).toBe(true)
  }
})

it('does not qualify a passive belt crossing or drift past the training approach',()=>{
  const r=lesson(0),coach=new Coach(0)
  Object.assign(r.player,{s:481.9,d:4.2})
  r.step(idle)
  expect(r.road.surface(r.player.s,r.player.d)).toBe('belt')
  expect(learned(0,r,false)).toBe(false)
  const retry=lesson(0)
  while(!coach.wait)coach.update(retry,idle)
  const start=retry.tick
  for(let n=0;n<160;n++){
    coach.update(retry,{...idle,steer:1})
    coach.update(retry,idle)
    expect(coach.wait).toBe('right')
    expect(retry.tick).toBe(start)
  }
  expect(coach.done).toBe(false)
})
it('holds physics at the one-tap item prompt and clears the lesson once',()=>{
  const r=lesson(1),coach=new Coach(1)
  while(!coach.wait)coach.update(r,idle)
  expect(coach.wait).toBe('item')
  const frozen=JSON.stringify(r)
  for(let i=0;i<60;i++)coach.update(r,{...idle,item:true,itemPress:false})
  expect(JSON.stringify(r)).toBe(frozen)
  coach.update(r,{...idle,itemPress:true,item:true})
  for(let i=0;i<50;i++)coach.update(r,{...idle,item:true})
  expect(coach.done).toBe(true)
  expect(r.player.stats.used).toBe(1)
  expect(r.player.stats.pickups).toBe(1)
})
it('keeps all four into lap two and shows real points only at the plane',()=>{
  const demo=lapPreview(),r=demo.race
  for(let n=0;n<120;n++)demo.step()
  expect(r.field.every(k=>k.s>r.setup.road.length && k.active)).toBe(true)
  expect(r.judge.packed).toEqual([])
  expect(r.standings).toEqual([])
  for(let n=0;n<180;n++)demo.step()
  expect(r.standings.map(row=>row.points)).toEqual([10,7,5,2])
  expect(demo.caption()).toContain('Carrie On: +10')
})
