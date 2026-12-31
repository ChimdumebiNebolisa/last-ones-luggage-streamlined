import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import {cabinet,journal,passport,preserveTrophies,record,trainingCount,train,merge} from '../src/race/passport.ts'
import {fixedStandard,newCup,openSetup,ownerKey,rememberBest,useOwner,settle,nextStop} from '../src/race/cup.ts'
import {Race,replay,settleField,cloneRace,fixed} from '../src/race/sim.ts'
import {pilot} from '../scripts/race-sweep.ts'
import {stamp} from '../src/race/icons.ts'

beforeEach(()=>{
  const data=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)})
})
afterEach(()=>{useOwner('guest');vi.unstubAllGlobals();vi.restoreAllMocks()})

function run(policy=5){
  const race=new Race()
  while(!race.result)race.step(pilot(race,policy))
  const copy=replay({},race.replay.commands,race.tick)
  expect(settleField(copy)).toEqual(settleField(race))
  return copy
}
function earned(title:string,h=journal()){
  const [, ,n,total]=passport(h).stamps.find(([name])=>name===title)!
  return n>=total
}

it('keeps earned trophies after a restart and scopes them to the owner',()=>{
  const win=run(),loss=run(3)
  for(const [kind,result] of [win,loss].entries()){
    const series=newCup(0,0,[9,9,9],kind)
    for(let round=0;round<3;round++){
      expect(settle(series,cloneRace(result),null)).toBe(true)
      nextStop(series)
    }
  }
  const trophies=[{kind:0,driver:0,body:0}]
  expect(cabinet()).toEqual(trophies)
  expect(preserveTrophies()).toBe(true)
  newCup(1,1,[9,9,9])
  expect(cabinet()).toEqual(trophies)
  expect(merge(journal(),journal()).trophies).toEqual(trophies)
  useOwner('next-player')
  expect(cabinet()).toEqual([])
  localStorage.setItem(ownerKey('9.0')+':passport',JSON.stringify({trips:[],training:[],trophies}))
  expect(cabinet()).toEqual(trophies)
})

it('uses Standard grid rules with a custom driver and vehicle and isolates its best time',()=>{
  const setup={road:0,seed:9,driver:2,body:3,standard:true}
  const race=new Race(openSetup(setup))
  expect(race.setup).toEqual({...fixed,driver:2,body:3})
  expect(fixedStandard(setup)).toBe(false)
  expect(fixedStandard({...setup,driver:0,body:0})).toBe(true)
  expect(rememberBest(setup,48)).toBe(48)
  expect(rememberBest({...setup,standard:false},53)).toBe(53)
  expect(rememberBest(setup,Infinity)).toBe(48)
})

it('keeps an actual comeback separate from a draw, a new guest, and a duplicated import',()=>{
  const a=run(3),b=run()
  vi.spyOn(Date,'now').mockReturnValue(1)
  record(a,0)
  expect(journal().trips[0].by).toBe(a.field[a.result!.by].driver)
  expect(earned('First Departure')).toBe(false)
  expect(earned('Return Ticket')).toBe(false)
  record(b,0)
  record(b,0)
  const h=journal()
  expect(h.trips).toHaveLength(2)
  expect(merge(h,h)).toEqual(h)
  expect(earned('Return Ticket')).toBe(true)
  expect(earned('First Departure')).toBe(true)
  const [loss,win]=h.trips
  const draw={...win,rivals:win.rivals.map((x,i)=>i===loss.by?win.place:x)}
  expect(earned('Return Ticket',{...h,trips:[loss,draw]})).toBe(false)
  expect(earned('Return Ticket',{...h,trips:[loss,{...win,driver:loss.by},win]})).toBe(true)
  useOwner('other')
  expect(journal().trips).toEqual([])
  const other=run()
  expect(other.field).toEqual(b.field)
  expect(other.history).toEqual(b.history)
  expect(other.standings).toEqual(b.standings)
})
it('uses four official places, even with mixed ties, and ignores a missing legacy opponent list',()=>{
  const trip={id:'finish',at:1,driver:0,body:3,road:0,place:2,by:-1,win:false,marks:[],used:[],rivals:[2,4,1,2]}
  const h={trips:[trip,{...trip,id:'old',rivals:[]}],training:[]}
  const view=passport(h)
  expect(view.rivals.map(r=>[r.wins,r.losses,r.draws])).toEqual([[0,0,0],[1,0,0],[0,1,0],[0,0,1]])
  expect(earned('Baggage Handler',h)).toBe(false)
})
it('counts Ground Crew once per distinct lesson without granting race credit',()=>{
  for(const n of [0,1,2,3,4,4,-1,6,1.5])train(n)
  expect(trainingCount(journal())).toBe(5)
  train(5);train(5)
  expect(trainingCount(journal())).toBe(6)
  expect(passport(journal()).stamps.every(([, ,n])=>n===0)).toBe(true)
  expect(new Set(Array.from({length:24},(_,i)=>stamp(i))).size).toBe(24)
})
it('checks the exact earning threshold for collections and milestones',()=>{
  record(run(),0)
  const win=journal().trips[0]
  const wins=Array.from({length:100},(_,i)=>({...win,id:String(i),body:i%4,driver:i%4,road:i%6,
    rivals:[0,1,2,3].map(j=>(j+4-i%4)%4+1),used:[i%10+1],marks:['Connecting Flights']}))
  for(const [title,n] of [['All Aboard',4],['Fleet Manager',4],['International Traveller',6],['Full Service',10],
    ['Regular Customer',3],['Baggage Handler',2],['Overbooked',5],['Frequent Flyer',100],['Excess Baggage',10]] as const){
    const trips=title==='Excess Baggage'?wins.map(t=>({...t,win:false,place:4,packed:true})):wins
    expect(earned(title,{trips:trips.slice(0,n-1),training:[]}),title).toBe(false)
    expect(earned(title,{trips:trips.slice(0,n),training:[]}),title).toBe(true)
  }
})
it('checks individual stamp boundaries by varying one fact of the same settled replay',()=>{
  const win=run()
  const variants:[string,(r:Race,yes:boolean)=>void][]=[
    ['Window Seat',(r,v)=>r.judge.result={...r.result!,margin:v?.999:1}],
    ['Photo Finish',(r,v)=>r.judge.result={...r.result!,shared:v}],
    ['Final Boarding Call',(r,v)=>r.player.lastPlace=v?4:3],
    ['Against All Odds',(r,v)=>{r.judge.tickets[0].at(-1)!.id=0;r.judge.tickets[1].at(-1)!.id=v?0:1}],
    ['Hand Luggage Only',(r,v)=>{r.player.stats.pickups=1;r.player.stats.used=v?0:1}],
    ['No Checked Bags',(r,v)=>{r.player.stats.used=0;r.player.stats.pickups=v?0:1}],
    ['Nothing to Declare',(r,v)=>r.player.stats.contacts=v?0:1],
    ['Early Arrival',(r,v)=>r.judge.result={...r.result!,time:r.road.length/23-(v?.001:0)}],
    ['Black Ice',(r,v)=>r.iceClean=v?30:29],
    ['Wrong Terminal',(r,v)=>r.serviceLane=v]
  ]
  for(const [title,change] of variants)for(const yes of [false,true]){
    useOwner(title+yes)
    const race=cloneRace(win)
    change(race,yes)
    record(race,0)
    expect(earned(title),title).toBe(yes)
  }
})
it('requires a third completed official round for Connecting Flights and three wins for Priority Passenger',()=>{
  const win=run(),loss=run(3)
  for(const all of [false,true]){
    useOwner(String(all))
    const cup=newCup(0,0,[9,9,9])
    for(let i=0;i<3;i++){
      const r=cloneRace(all || i!==1?win:loss)
      expect(settle(cup,r,null)).toBe(true)
      record(r,i,cup)
      expect(earned('Connecting Flights')).toBe(i===2)
      expect(earned('Priority Passenger')).toBe(all && i===2)
      nextStop(cup)
    }
  }
})
