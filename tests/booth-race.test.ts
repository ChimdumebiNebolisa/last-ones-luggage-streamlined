import { expect,it } from 'vitest'
import { pilot } from '../scripts/race-sweep.ts'
import { roads } from '../src/race/course.ts'
import { rules } from '../src/race/drivers.ts'
import { openSetup } from '../src/race/cup.ts'
import { items } from '../src/race/items.ts'
import { defaultSelection,singleRace } from '../src/race/open.ts'
import { Records,localDay,sorted,trackIds,type Entry } from '../src/race/records.ts'
import { Race } from '../src/race/sim.ts'
import { winningContext } from '../src/race/feed.ts'
import { lateralTilt,mobilePreferences,tiltIntent } from '../src/race/mobile.ts'

const day=new Date(2026,11,31,23,59,59)
const nextDay=new Date(2027,0,1)
const first={track:trackIds[0],day:localDay(day)}

function finish(road:number,policy:number,body=0){
  const race=new Race(singleRace({road,driver:0,body}))
  while(!race.result && race.tick<race.limit)race.step(pilot(race,policy))
  expect(race.result).toBeDefined()
  return race
}

it('gives the Quick Race field room to launch without suppressing an overtake',()=>{
  const race=new Race(singleRace(defaultSelection))
  const start=race.field.map(k=>k.d)
  for(let tick=0;tick<30;tick++)race.step({steer:0,boost:false})
  for(const k of race.field.filter(k=>k.bot)){
    expect(Math.abs(k.d-start[k.id])).toBeLessThan(.5)
    expect(k.stats.contacts).toBe(0)
  }
  const place=race.place
  for(let tick=0;tick<30;tick++)race.step({steer:0,boost:false})
  expect(race.place).toBeLessThan(place)
})

it('uses the competitive Open Race grid across all 96 setups',()=>{
  expect(items.slice(1)).toHaveLength(10)
  expect(roads).toHaveLength(trackIds.length)
  expect(new Set(trackIds).size).toBe(6)
  for(let road=0;road<6;road++)for(let driver=0;driver<4;driver++)for(let body=0;body<4;body++){
    const choice={road,driver,body}
    const setup=singleRace(choice)
    expect(setup).toEqual(openSetup({...choice,seed:9}))
    const race=new Race(setup)
    expect(race.road).toBe(roads[road])
    expect(race.road.lines).toHaveLength(3)
    expect(race.powers.rows.every(row=>row.length===5)).toBe(true)
    expect(race.field.filter(k=>k.bot)).toHaveLength(3)
    expect(race.field.filter(k=>k.active)).toHaveLength(4)
    expect([race.player.driver,race.player.body,race.tick,race.player.power.slot]).toEqual([driver,body,0,0])
    expect(race.fullField).toBe(false)
  }
})

it('uses terminal simulation results, preserves exact time, and updates initials in place',async()=>{
  const records=new Records()
  const win=finish(0,5)
  const loss=finish(0,3)
  const abandoned=new Race(singleRace(defaultSelection))
  for(let i=0;i<50;i++)abandoned.step(pilot(abandoned,5))
  expect(win.result?.place).toBe(1)
  expect(loss.result?.place).toBeGreaterThan(1)
  expect(records.save(loss,true,'loss',day)).toBeUndefined()
  expect(records.save(abandoned,true,'abandoned',day)).toBeUndefined()
  expect(records.save(finish(0,5),false,'interrupted',day)).toBeUndefined()
  const saved=records.save(win,true,'first',day)
  expect(records.save(win,true,'duplicate',day)).toBeUndefined()
  const {entry,rows}=(await saved)!
  expect(entry.time).toBe(win.result?.time)
  expect(entry.time).not.toBe(Number(entry.time.toFixed(3)))
  expect(rows).toEqual([entry])
  expect(entry.name).toBe('GUEST')
  expect(records.memory).toBe(true)
  expect(await records.rename(entry,'first','a9')).toEqual([{...entry,name:'A9'}])
  expect(await records.rename(entry,'missing','z')).toHaveLength(1)
  expect(await records.sync(first)).toHaveLength(1)
  expect((await records.save(finish(0,5),true,'first',day))?.rows).toHaveLength(1)
})

it('keeps completed wins on separate tracks and local days when a fresh race starts',async()=>{
  const records=new Records()
  const runs=[[0,0,5],[1,1,5],[2,0,5],[3,0,5],[4,0,5],[5,0,5]]
  for(const [road,body,policy] of runs){
    const win=finish(road,policy,body)
    expect(win.result?.place).toBe(1)
    const result=await records.save(win,true,'run-'+road,day)
    expect(result?.rows.map(row=>row.id)).toEqual(['run-'+road])
    expect(result?.entry.track).toBe(trackIds[road])
  }
  const fresh=new Race(singleRace(defaultSelection))
  expect(fresh.result).toBeUndefined()
  expect(fresh.player.stats.hits).toBe(0)
  expect(await records.sync({track:first.track,day:localDay(nextDay)})).toEqual([])
  await records.save(finish(0,5),true,'tomorrow',nextDay)
  expect((await records.sync(first))[0].id).toBe('run-0')
  expect((await records.sync({track:first.track,day:localDay(nextDay)}))[0].id).toBe('tomorrow')
})

it('sorts by exact time, completion and ID, discards malformed entries, and bounds each board',()=>{
  const base:Entry={...first,completed:+day,rules,id:'a',name:'AAA',time:49.0001,
    driver:0,body:0,hits:0,taken:0}
  const other:Entry={...base,id:'b',hits:20}
  const earlier:Entry={...base,id:'z',completed:+day-1}
  const sameDisplay:Entry={...base,id:'fast',time:49.00001}
  expect(sameDisplay.time.toFixed(3)).toBe(base.time.toFixed(3))
  const filler=Array.from({length:24},(_,i)=>({...base,id:'x'+i,time:51+i/10}))
  const scores=sorted([other,base,base,earlier,sameDisplay,...filler,
    {...base,id:'old',rules:'10.0'},{...base,id:'bad',driver:4},
    {...base,id:'wrong-day',day:localDay(nextDay)},{...base,id:'wrong-track',track:trackIds[1]},
    {...base,id:'impossible',time:5},{...base,id:'over-limit',time:400},null
  ],first)
  expect(scores.slice(0,4).map(row=>row.id)).toEqual(['fast','z','a','b'])
  expect(scores).toHaveLength(20)
  expect(scores.at(-1)?.id).toBe('x15')
  expect(winningContext(scores,base)).toEqual({rank:3,text:'Daily track rank #3. Daily best 49.000 s. Next faster time: <0.001 s ahead.'})
  expect(winningContext([earlier,base],base).text).not.toMatch(/next faster/i)
  expect(winningContext(scores,sameDisplay).text).toBe('Daily track rank #1. Daily best 49.000 s.')
  expect(winningContext(scores,filler[20])).toEqual({rank:0,text:'Outside the daily top 20. Daily best 49.000 s. Cutoff 52.500 s.'})
})

it('validates mobile preferences and maps the lateral tilt into bounded steering',()=>{
  expect(mobilePreferences(null)).toEqual({steering:'touch',sensitivity:'normal',neutral:undefined})
  expect(mobilePreferences({steering:'tilt',sensitivity:'high',neutral:{angle:90,value:.25}}))
    .toEqual({steering:'tilt',sensitivity:'high',neutral:{angle:90,value:.25}})
  expect(mobilePreferences({neutral:{angle:60,value:2}}).neutral).toBeUndefined()
  expect(lateralTilt(0,30,0)).toBeCloseTo(.5)
  expect(lateralTilt(0,30,180)).toBeCloseTo(-.5)
  expect(lateralTilt(30,0,90)).toBeCloseTo(.5)
  expect(lateralTilt(30,0,270)).toBeCloseTo(-.5)
  expect(tiltIntent(-.04,'high')).toBe(0)
  expect(tiltIntent(.2,'high')).toBeGreaterThan(tiltIntent(.2,'normal'))
  expect(tiltIntent(.2,'normal')).toBeGreaterThan(tiltIntent(.2,'low'))
  expect(tiltIntent(-.85,'normal')).toBe(-1)
})
