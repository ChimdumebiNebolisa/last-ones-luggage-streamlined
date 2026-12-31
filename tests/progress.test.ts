import { afterEach, expect, it, vi } from 'vitest'
import { Board } from '../src/board.ts'
import { COURSE, RANKED } from '../src/courses.ts'
import { Campaign, Pilot, medal } from '../src/progress.ts'

afterEach(()=>vi.unstubAllGlobals())

it('tracks each pilot independently from device saves and clears every course on handoff',()=>{
  const data = new Map()
  vi.stubGlobal('sessionStorage',{getItem:(key:string)=>data.get(key),setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)})
  const pilot = new Pilot()
  expect(pilot.finish('A',0)).toBeUndefined()
  expect(pilot.get('A')).toBeUndefined()
  expect(pilot.finish('A',1500)).toBeUndefined()
  expect(pilot.finish('interlock',3000)).toBeUndefined()
  expect(pilot.finish('A',1200)).toBe(1500)
  pilot.finish('academy',1800)
  expect(pilot.get('academy')).toBeUndefined()
  const restored = new Pilot()
  expect(restored.get('interlock')).toBe(3000)
  expect(restored.get('A')).toBe(1500)
  restored.reset()
  expect(new Pilot().get('A')).toBeUndefined()
  expect(restored.get('interlock')).toBeUndefined()
})

it('isolates the original board bytes and bounds each board',async ()=>{
  const raw = '[{"id":"old","name":"ME","score":3000}]'
  const data = new Map([['youx3:board:v1:A-v1',raw]])
  vi.stubGlobal('localStorage',{getItem:(key:string)=>data.get(key),setItem:(k:string,v:string)=>data.set(k,v)})
  for (const v of RANKED) {
    const {id,ceiling,medals} = COURSE[v]
    const board = new Board(id)
    expect(await board.save('bad','ERR',ceiling+100)).toBe(0)
    expect(medal(v,medals.bronze-100)).toBe('')
    expect(medal(v,medals.bronze)).toBe('Bronze')
    expect(medal(v,medals.silver)).toBe('Silver')
    expect(medal(v,ceiling)).toBe('Gold')
    expect(await board.save('new','NEW',ceiling)).toBe(1)
  }
  expect(data.get('youx3:board:v1:A-v1')).toBe(raw)
  expect(await new Board('A-v1').save('reject','OLD',3000)).toBe(0)
  await new Board('A-v1').clear()
  expect(data.get('youx3:board:v1:A-v1')).toBe(raw)
  expect(data.get('youx3:board:v1:A-v1')).toBe(raw)
  expect(await new Board('academy-relay-v1').save('x','BAD',100)).toBe(0)
  expect(medal('academy',1800)).toBe('')
})

it('counts out-of-order clears once and preserves medals through score clears and handoff',async()=>{
  const data=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k),setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)})
  const progress=new Campaign()
  progress.finish('summit',4500,false)
  expect(progress.count).toBe(0)
  progress.finish('summit',4500,true)
  progress.finish('summit',1500,true)
  progress.finish('academy',1800,false)
  expect(progress.award('summit')).toBe('Gold')
  expect(progress.remaining[0].number).toBe(2)
  await new Board('summit-relay-v1').clear()
  const restored=new Campaign()
  expect(restored.count).toBe(2)
  vi.stubGlobal('localStorage',undefined)
  for(const key of RANKED) restored.finish(key,COURSE[key].ceiling,true)
  expect(restored.count).toBe(30)
  expect(restored.remaining).toEqual([])
})

it('keeps the better medal when a late tab publishes a lower clear',()=>{
  const data=new Map<string,string>()
  vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v)})
  const key='youx3:campaign:v1:A'
  new Campaign().finish('A',3000,true)
  data.set(key,'3')
  const restored=new Campaign()
  expect(restored.award('A')).toBe('Gold')
  expect(restored.count).toBe(1)
})

it('reads existing clears but skips impossible medals and malformed progress',()=>{
  const data:Record<string,string>={A:'3',academy:'4',summit:'1',interlock:'2.0',convergence:'2'}
  vi.stubGlobal('localStorage',{getItem:(key:string)=>data[key.slice('youx3:campaign:v1:'.length)]??null})
  const restored=new Campaign()
  expect(restored.count).toBe(2)
  expect(restored.award('A')).toBe('Silver')
  expect(restored.award('convergence')).toBe('Bronze')
  expect(restored.remaining[0].id).toBe('academy')
})
