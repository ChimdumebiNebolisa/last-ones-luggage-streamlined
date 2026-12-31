import { expect,it,vi,afterEach } from 'vitest'
import { aim,tune } from '../src/race/items.ts'
import { Race,replay,settleField } from '../src/race/sim.ts'
import { roads } from '../src/race/course.ts'
import { openSetup,loadCup,newCup,save,archiveCup,checkpoint,recover,useOwner,backup,combine,settle,ticket,nextStop,totals } from '../src/race/cup.ts'
import { begin,rank,verify } from '../src/race/ranking.ts'
import { target } from '../scripts/race-matrix.ts'
import { pilot } from '../scripts/race-sweep.ts'

afterEach(()=>{vi.unstubAllGlobals();useOwner('guest')})
function storage(){
  const data=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)})
}
function paired(s:number,prix=false){
  const r=new Race({prix})
  for(const k of r.field){k.active=k.id<2;k.bot=false;k.s=k.prev=s+12*k.id;k.d=k.lateral=k.id*2}
  r.player.power.slot=3
  return r
}
const go={steer:0,boost:false}
it('applies protection through the exact 52 metre boundary only at decisive lines',()=>{
  for(const line of [370,690,1120,2240])for(const margin of [51.99,52,52.01]){
    const r=paired(line-margin-12,line===2240)
    expect(!aim(r,r.player).reason).toBe(margin>52)
  }
  for(const s of [315,365,685,1069,1410,1805]){
    const r=paired(s,true)
    expect(aim(r,r.player).reason,'Grand Prix '+s).toBe('')
  }
  // Lap one is not a decisive line in Grand Prix.
  const line=paired(1114,true)
  expect(aim(line,line.player).reason).toBe('')
})
it('Car Swap exchanges progress and lane, keeping each racer, kart and held pickup',()=>{
  const r=paired(80),[a,b]=r.field
  a.power.slot=10;b.power.slot=1
  r.powers.rows=[[85,0,2],[100,0,2]]
  a.control={...go,item:true,itemPress:true}
  r.powers.activate(r,a)
  for(let i=1;i<tune.swap;i++)r.powers.resolveSwaps(r)
  expect([a.s,b.s]).toEqual([80,92])
  r.powers.resolveSwaps(r)
  expect([a.s,a.prev,a.d,a.lateral,b.s,b.prev,b.d,b.lateral]).toEqual([92,92,2,2,80,80,0,0])
  expect([a.power.slot,b.power.slot,a.power.cluster,b.power.cluster]).toEqual([0,1,1,0])
  expect([a.driver,b.driver]).toEqual([0,1])
  expect(r.facts.at(-1)).toMatchObject({source:0,target:1,item:10,effect:'Positions swapped'})
})
it('allows a last-moment shield and rechecks the track before Car Swap moves either racer',()=>{
  for(const mode of ['shield','packed','protected','airborne','range','traffic']){
    const r=paired(80),[a,b,c]=r.field
    a.power.slot=10;a.control={...go,item:true,itemPress:true}
    r.powers.activate(r,a)
    for(let i=1;i<tune.swap;i++)r.powers.resolveSwaps(r)
    if(mode==='shield')b.power.bubble=2
    if(mode==='packed')b.active=false
    if(mode==='protected'){a.s=313;b.s=325}
    if(mode==='airborne')b.height=2
    if(mode==='range')b.s=a.s+tune.swapRange+.1
    if(mode==='traffic'){c.active=true;c.s=b.s;c.d=b.d}
    const before=[a.s,b.s]
    r.powers.resolveSwaps(r)
    expect([a.s,b.s]).toEqual(before)
    expect(a.power.slot).toBe(0)
    expect(r.facts.at(-1)?.outcome).toBe(mode==='shield'?'shielded':'missed')
  }
})
it('skips occupied rows without changing the held item and collects the next row only',()=>{
  const r=paired(80),[a,b]=r.field
  r.powers.rows=[[85,0,2],[111,0,2]]
  a.prev=84.9;a.s=85.1
  expect(r.powers.collect(a,r.field,20)).toBe(false)
  expect(a.power.slot).toBe(3)
  expect(a.power.cluster).toBe(1)
  a.power.slot=0;a.prev=85.1;a.s=85.2
  expect(r.powers.collect(a,r.field,21)).toBe(false)
  a.prev=110.9;a.s=111.1
  expect(r.powers.collect(a,r.field,90)).toBe(true)
  expect(a.power.cluster).toBe(2)
  expect(b.power.cluster).toBe(0)
})
it('allows two drivers to collect their own items from the same row',()=>{
  const r=paired(80),[a,b]=r.field
  r.powers.rows=[[93,0,2]]
  for(const k of [a,b]){
    k.power.slot=0;k.prev=92.9;k.s=93.1
    k.d=k.lateral=k===a?0:2
    expect(r.powers.collect(k,r.field,20)).toBe(true)
    expect(k.power.cluster).toBe(1)
    expect(k.power.slot).toBeGreaterThan(0)
    expect(k.power.slot).toBeLessThanOrEqual(10)
  }
})
it('keeps the original Cup readable and rejects corrupted podium and itinerary data',()=>{
  useOwner('guest')
  const old={id:'old-cup',seeds:[9,10,11],driver:1,body:2,stop:0}
  for(let i=0;i<3;i++){
    save('barely:cup:3.1',JSON.stringify({...old,stop:i}))
    save('barely:cup:3.1:old-cup:'+i,JSON.stringify({place:i+1,time:46,stats:'ok',best:null}))
    expect(archiveCup()).toContain('Place '+(i+1))
  }
  const c=newCup(0,0,[9,9,9])
  for(const broken of [{version:'4.0'},{stop:1.5},{rounds:[{order:[]}]},{seeds:[9,9,9,9]},{revision:-1},{leaders:[0,0]},{id:''},{itinerary:[2,1,0]}]){
    expect(loadCup(0,JSON.stringify({...c,...broken}))).toBeUndefined()
  }
})
it('restores a mid-sprint save without changing scheduled points',()=>{
  storage();useOwner('sprint')
  const c=newCup(0,0,[9,9,9])
  for(let n=0;n<3;n++){
    const r=new Race(openSetup(ticket(c)))
    while(!r.result)r.step(go)
    settleField(r)
    const order=[[0,1,2,3],[1,2,0,3],[2,0,1,3]][n]
    r.standings=order.map((id,i)=>({id,place:i+1,points:[10,7,5,2][i],time:46+i}))
    expect(settle(c,r,null)).toBe(true)
    if(n<2)nextStop(c)
  }
  expect(c.leaders).toEqual([0,1,2])
  const before=totals(c),r=new Race(openSetup(ticket(c)))
  for(let t=0;t<180;t++)r.step({...go,steer:1})
  expect(checkpoint(c,r,true)).toBe(true)
  const stored=loadCup(0)!,copy=recover(stored)
  expect(copy.field).toEqual(r.field)
  while(!copy.result)copy.step(go)
  expect(settle(stored,copy,null)).toBe(true)
  expect(totals(stored)).toEqual(before)
  expect(stored.rounds.length).toBe(3)
})
it('does not let an older device displace the newest checkpoint of the same attempt',()=>{
  storage();useOwner('devices')
  const c=newCup(0,0,[9,9,9])
  const r=new Race(openSetup(ticket(c)))
  r.step(go);checkpoint(c,r,false)
  const prior=backup()
  r.step(go);checkpoint(c,r,false)
  combine(prior)
  expect(loadCup()?.saved?.tick).toBe(2)
  expect(backup()[0].other).toBeUndefined()
})
it('ranks the current player below page one without leaking a different pairing',()=>{
  const rows=Array.from({length:55},(_,i)=>({uid:String(i),name:'JET',driver:0,body:0,board:1,time:43+i*.1,points:10,wins:1}))
  const pair={...rows[54],body:1,time:42}
  expect(rank([...rows,pair],1,0,0).at(-1)?.place).toBe(55)
  expect(rank([...rows,pair],1)[0].uid).toBe('54')
  expect(rank(rows,0)).toHaveLength(0)
})
it.each([0,1,2,3,4,5,6,7,8,9])('derives board %i from full scheduled attempts',board=>{
  const body=board===3?3:0
  let a=begin(board,0,body)
  const schedule=board===9?[0,1,2,3,4,5]:board===8?[3,4,5]:board===7?[0,1,2]:[Math.max(0,board-1)]
  for(let n=0;n<12;n++){
    const road=schedule[a.round]
    const setup=board?openSetup({road,driver:0,body,seed:9+a.sprint*17,prix:board===9&&!a.sprint,contenders:a.sprint?a.leaders:[]}):{}
    let r:Race
    for(let mode=0;;mode++){
      r=new Race(setup)
      while(!r.result){
        const t=r.tick
        const strategy=board>0 && board<7?mode-10:mode
        r.step(!board?pilot(r,5):strategy<0?pilot(r,mode):
          {steer:target(r,strategy%7!==6),item:t%(2+(strategy%8)*6)===0,boost:t>=r.player.ready+Math.floor(strategy/8)*18 && t%6===0})
      }
      if(board>=7 || r.place===1)break
      if(mode>70)throw Error('No winning route for '+roads[road].name)
    }
    const input=r.replay.commands
    const proof=verify(a,r.tick,input,r.tick/60+2)
    expect(()=>verify({...a,version:'old'},r.tick,input,r.tick/60)).toThrow()
    expect(()=>replay(setup,input.slice().reverse(),r.tick)).toThrow()
    if(proof.score){
      expect(n+1).toBeGreaterThanOrEqual(schedule.length)
      expect(proof.score.board).toBe(board)
      expect(proof.score.body).toBe(body)
      expect(proof.score.points).toBeGreaterThanOrEqual(schedule.length*2)
      return
    }
    a=proof.next!
  }
  throw Error('Championship did not settle')
},30000)

import { rehearsal } from '../src/race/school.ts'
it.each([5,4,3,2,1,0])('demonstrates lesson %i in isolation through its actual completion',i=>{
  const preview=rehearsal(i)
  for(let n=0;n<3900 && preview.step();n++){}
  expect(preview.caption()).toBe('Cleared')
})

import { prixRoad } from '../src/race/course.ts'
it.each([1,2,3])('uses the physical arc of both branches and joins on both laps of road %i',i=>{
  const base=roads[i],gp=prixRoad(base)
  const [start,end,wall]=base.divider
  const paths=[wall-1.5,wall+1.5].map(d=>{
    let total=0
    for(let s=start;s<end;s++){
      const a=base.point(s,d),b=base.point(s+1,d)
      const actual=Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
      expect(base.metres(s,d)).toBeCloseTo(actual,8)
      expect(gp.metres(s+base.length,d)).toBeCloseTo(actual,8)
      total+=actual
    }
    return total
  })
  expect(Math.abs(paths[0]-paths[1])).toBeGreaterThan(.1)
  for(const offset of [0,base.length])for(const s of [start-1,start,(start+end)/2,end]){
    const a={s:s+offset,d:wall-1.5},b={s:s+offset,d:wall+1.5}
    expect(gp.connected(a,b)).toBe(s<start || s>=end)
  }
})

import { continueLegacy,finishLegacy,rememberBest,read } from '../src/race/cup.ts'
import { importProgress,journal,passport,record } from '../src/race/passport.ts'
it.each([0,1,2])('continues from old stop %i without rewriting its source or repeating an award',start=>{
  storage()
  const old=JSON.stringify({id:'source-'+start,driver:0,body:1,seeds:[9,10,11],stop:start})
  save('barely:cup:3.1',old)
  for(let i=0;i<start;i++)save('barely:cup:3.1:source-'+start+':'+i,JSON.stringify({place:1,time:49,stats:'clean',best:null}))
  for(let i=start;i<3;i++){
    const t=continueLegacy()!
    expect(t.road).toBe(i)
    const r=new Race(openSetup(t))
    while(!r.result)r.step(go)
    expect(finishLegacy(t,r)).toBe(true)
    expect(finishLegacy(t,r)).toBe(false)
    expect(read('barely:cup:3.1')).toBe(old)
  }
  expect(continueLegacy()).toBeUndefined()
  expect(archiveCup()).toContain('Completed')
  expect(journal().trips).toEqual([])
})
it('imports a personal best once, scopes it to the correct pairing and never replaces a faster time',()=>{
  storage();useOwner('original')
  const r=new Race()
  while(!r.result)r.step(pilot(r,5))
  settleField(r)
  record(r,0,undefined,true)
  const trips=journal()
  useOwner('destination')
  const t={road:0,driver:0,body:0,seed:9}
  importProgress(trips);importProgress(trips)
  expect(journal().trips).toHaveLength(1)
  expect(rememberBest(t,Infinity)).toBe(r.result.time)
  expect(rememberBest({...t,body:1},Infinity)).toBeNull()
  rememberBest(t,48)
  importProgress(trips)
  expect(rememberBest(t,Infinity)).toBe(48)
})
it('does not count a Grand Prix loss as getting packed',()=>{
  storage();useOwner('lap')
  const r=new Race({prix:true})
  while(!r.result)r.step(go)
  expect(r.place).toBeGreaterThan(1)
  record(r,0)
  expect(passport(journal()).stamps.find(s=>s[0]==='Excess Baggage')![2]).toBe(0)
})

import { Coach,lesson,demonstration,demoStep } from '../src/race/school.ts'
it.each([0,1,2,3])('demonstrates each driver’s own special without another ability %i',i=>{
  const r=demonstration(10+i,0)
  expect(r.player.driver).toBe(i)
  demoStep(r)
  expect(r.player.stats.casts).toBe(1)
  expect(r.facts.filter(f=>f.outcome==='special').map(f=>f.signature)).toEqual([i])
  expect(r.player).not.toHaveProperty('charge')
  expect(r.player).not.toHaveProperty('bonus')
})
it('shows bubble expiration separately from blocking an incoming bag',()=>{
  for(const variant of [0,1]){
    const r=demonstration(1,variant)
    for(let n=0;n<315;n++)demoStep(r)
    expect(r.player.power.bubble).toBe(0)
    expect(r.history.some(e=>e.outcome==='shielded')).toBe(!variant)
  }
})

it.each([0,1,2,3,4,5])('holds all physics, shots and timers at decision %i until input',i=>{
  const race=lesson(i),coach=new Coach(i)
  for(let n=0;n<3000 && !coach.wait;n++)coach.update(race,go)
  expect(coach.wait).toBeTruthy()
  const snapshot=()=>JSON.stringify([race.tick,race.field,race.powers.shots,race.powers.traps,race.history])
  const frozen=snapshot()
  for(let n=0;n<1830;n++)coach.update(race,go)
  expect(snapshot()).toBe(frozen)
})

it('takes the Carousel conveyor over the earlier turn with clearance on both laps',()=>{
  const track=roads[1],grand=prixRoad(track)
  for(const [road,lap] of [[track,0],[grand,0],[grand,1]] as const){
    const offset=track.length*lap
    let closest=Infinity,height=0
    for(let s=252;s<330;s++)for(let t=750;t<820;t++){
      const a=road.point(offset+s),b=road.point(offset+t)
      const dist=Math.hypot(a.x-b.x,a.z-b.z)
      if(dist<closest){closest=dist;height=b.y-a.y}
    }
    expect(closest).toBeLessThan(1)
    expect(height).toBeGreaterThan(18)
  }
  expect(track.point(300).y).toBeLessThan(-16)
  expect(track.point(1100).yaw-track.point(952).yaw).toBeLessThan(-2.7)
})
it('keeps live baggage between survivors and matches independent uninterrupted physics after a cut',()=>{
  const simulate=()=>{
    const r=new Race()
    const [human,first,second,third]=r.field
    for(const k of r.field)k.s=k.prev=[356,369.9,369.8,352][k.id]
    r.step(go)
    expect(r.judge.tickets[0].length).toBe(2)
    first.s=first.prev=397
    second.s=second.prev=390
    third.s=third.prev=369.9
    Object.assign(r.powers.shots[second.id],{life:70,s:395,d:first.d,owner:second.id,target:first.id,activation:6})
    Object.assign(r.powers.traps[first.id],{life:125,s:394,d:second.d,owner:first.id,activation:7})
    r.step(go)
    expect(human.active).toBe(false)
    expect(r.powers.shots[second.id].life).toBe(69)
    expect(r.powers.traps[first.id].life).toBe(124)
    return r
  }
  const official=simulate(),full=simulate()
  const frozen=JSON.stringify([official.field,official.powers,official.result,official.tick,official.judge])
  full.judge.result=undefined
  let hit=false
  while(!full.result && full.tick<full.limit){
    full.step(go)
    hit ||= full.facts.some(f=>f.outcome==='hit' && f.item===3)
  }
  expect(hit).toBe(true)
  expect(full.standings.length).toBe(4)
  expect(settleField(official)).toEqual(full.standings)
  expect(settleField(official)).toBe(official.standings)
  expect(JSON.stringify([official.field,official.powers,official.result,official.tick,official.judge])).toBe(frozen)
})
it('requires a new press at tick 300 and after 900 ticks for each driver',()=>{
  for(let driver=0;driver<4;driver++){
    const r=new Race({driver})
    const k=r.player
    r.tick=299
    r.step({steer:0,boost:true})
    expect(k.timer).toBe(0)
    r.step({steer:0,boost:true})
    expect(k.timer).toBe(0)
    r.step(go)
    const t=r.tick
    r.step({steer:0,boost:true})
    expect(k.ready).toBe(t+900)
    expect(k.stats.casts).toBe(1)
    expect(r.facts.filter(f=>f.outcome==='special').map(f=>f.signature)).toEqual([driver])
    const r2=new Race({driver})
    r2.tick=300
    r2.step({steer:0,boost:true})
    expect(r2.player.ready).toBe(1200)
    const held=r2.player
    while(r2.tick<1199)r2.step(go)
    r2.step({steer:0,boost:true})
    expect(held.timer).toBe(0)
    expect(held.ready).toBe(1200)
    r2.step({steer:0,boost:true,boostPress:true})
    expect(held.ready).toBe(2100)
    expect(held.timer).toBeGreaterThan(0)
    expect(held.stats.casts).toBe(2)
  }
})
