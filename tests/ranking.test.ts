import { expect,it } from 'vitest'
import { begin,boards,rank,verify } from '../src/race/ranking.ts'
import { Race,replay } from '../src/race/sim.ts'
import { backup,combine,switchCup,checkpoint,loadCup,newCup,openSetup,ticket } from '../src/race/cup.ts'
import { passport,merge } from '../src/race/passport.ts'
import { pilot } from '../scripts/race-sweep.ts'

const first={uid:'a',board:2,name:'JET',driver:0,body:1,points:10,wins:1,time:46}
it('filters before keeping one personal best and awards competitive ranks',()=>{
  expect(boards).toHaveLength(10)
  const runs=[first,{...first,driver:1,time:47},{...first,uid:'b',driver:1,time:47},{...first,uid:'c',driver:1,time:48}]
  expect(rank(runs,2).map(r=>r.time)).toEqual([46,47,48])
  expect(rank(runs,2,1,1).map(r=>r.place)).toEqual([1,1,3])
  expect(rank(runs,2,-1,0)).toEqual([])
  const cup=runs.slice(1).map(r=>({...r,board:7,points:27,wins:2}))
  expect(rank(cup,7).map(r=>r.place)).toEqual([1,1,1])
  expect(rank(cup.map(r=>({...r,points:30,wins:3})),7).map(r=>r.place)).toEqual([1,1,3])
})
it('recalculates a complete fixed race and rejects shortened or stalled submissions',()=>{
  const r=new Race(),a=begin(0,0,0)
  while(!r.result)r.step(pilot(r,5))
  const proof=(tick=r.tick,time=tick/60)=>verify(a,tick,r.replay.commands,time)
  expect(proof().score?.time).toBe(r.result.time)
  expect(()=>proof(r.tick-1)).toThrow()
  expect(()=>proof(r.tick,2)).toThrow()
  expect(()=>proof(r.tick,80)).toThrow()
  expect(()=>begin(0,2,1)).toThrow()
  expect(()=>begin(10,0,0)).toThrow()
})
it('preserves the newer checkpoint on a stale sequential write',()=>{
  const c=newCup(0,0,[9,9,9]),stale=loadCup()!,r=new Race(openSetup(ticket(c)))
  r.step({steer:1,boost:false})
  checkpoint(c,r,true)
  r.step({steer:0,boost:false})
  expect(checkpoint(stale,r,false)).toBe(false)
  expect(loadCup()!.saved!.tick).toBe(1)
})
it('requires beating the packing rival on the next meeting and merges duplicate races once',()=>{
  const loss={id:'1',at:1,place:4,driver:0,body:0,road:1,marks:[],win:false,by:2,rivals:[4,2,1,3],used:[]}
  const win={...loss,id:'2',at:2,place:1,win:true,by:-1,rivals:[1,4,3,2]}
  const h={trips:[loss,win],training:[5]}
  const merged=merge(h,h)
  expect(merged).toEqual(h)
  expect(passport(merged).stamps.find(s=>s[0]==='Return Ticket')![2]).toBe(1)
  expect(passport({trips:[loss,{...loss,by:1},win],training:[]}).rivals[2].losses).toBe(2)
  expect(passport({trips:[loss,{...loss,by:-1},win],training:[]}).stamps.find(s=>s[0]==='Return Ticket')![2]).toBe(0)
})

it('keeps a competing synced championship available without replacing the active one',()=>{
  const local=newCup(0,0,[9,10,11])
  const remote=backup()
  remote[0].current!.id='other-device'
  combine(remote)
  expect(loadCup()?.id).toBe(local.id)
  switchCup(0)
  expect(loadCup()?.id).toBe('other-device')
  expect(loadCup()?.interrupted).toBe(true)
  expect(backup()[0].other?.id).toBe(local.id)
})
it('replays the last input through an all-computer title sprint',()=>{
  const setup=openSetup({road:4,driver:0,body:3,seed:26,contenders:[1,3]})
  const r=new Race(setup)
  while(!r.result)r.step({steer:0,boost:false})
  expect(r.standings).toHaveLength(2)
  expect(replay(setup,r.replay.commands,r.tick).standings).toEqual(r.standings)
})
