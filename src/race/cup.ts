import { roads } from './course.ts'
import { rules } from './drivers.ts'
import { pointsByPlace } from './score.ts'
import { raceTickLimit,replay,settleField,type Race,type Setup } from './sim.ts'
import { summary } from './voice.ts'

export type Ticket={road:number,driver:number,body:number,seed:number,standard?:boolean,prix?:boolean,contenders?:number[],practice?:boolean,legacyId?:string}
export type Stop={place:number,time:number,stats:string,best:number|null}
export const schedules=[[0,1,2],[3,4,5],[0,1,2,3,4,5]]
export const series=['Apron Cup','Freight Cup','Grand Prix']
type Round=Stop & {order:Race['standings']}
export type Cup={version:string,id:string,itinerary:number[],driver:number,body:number,seeds:number[],stop:number,kind:number,rounds:Round[],leaders:number[],sprint:number,
  winner?:number,interrupted?:boolean,revision:number,saved?:{tick:number,commands:number[][],session:number}}
let owner='guest'
export function useOwner(id:string){owner=id}
export const ownerKey=(version=rules)=>'barely:cup:'+version+':'+owner
const memory=new Map<string,string>()
export function read(key:string){
  try{return memory.get(key)??localStorage.getItem(key)}catch{return memory.get(key)}
}
export function save(key:string,value:string){
  try{localStorage.setItem(key,value);memory.delete(key);return true}catch{memory.set(key,value);return false}
}
export function openSetup(t:Ticket):Partial<Setup>{
  if(t.standard)return {driver:t.driver,body:t.body}
  return {...t,road:roads[t.road],policy:t.seed%3,lane:t.seed%4,assignment:t.seed%6}
}
export const fixedStandard=(t?:Ticket)=>!t || !!t.standard && t.driver===0 && t.body===0
export function rememberBest(t:Ticket,time:number){
  const key=['barely',rules,owner,t.driver,t.body,t.road,t.seed,...(t.standard?['standard']:[])].join(':')
  const road=roads[t.road]
  if(!road || !slot(t.driver) || !slot(t.body) || !Number.isInteger(t.seed) || t.seed<9 || t.seed>13)return null
  const valid=(n:number)=>Number.isFinite(n) && n>=road.length/26 && n<=raceTickLimit(road.length)/60
  const n=Number(read(key))
  if(valid(time) && (!valid(n) || time<n)){
    save(key,String(time))
    return time
  }
  return valid(n)?n:null
}
export function personalBest(t:Ticket,game:Race,eligible:boolean){
  return rememberBest(t,eligible && game.place===1?game.result!.time:Infinity)
}


function key(kind:number){return ownerKey()+':'+kind}
const slot=(v:number)=>Number.isInteger(v) && v>=0 && v<4
const validId=(v:string)=>typeof v==='string' && /^[a-zA-Z0-9_-]{1,80}$/.test(v)
function validRound(s:Round){
  return slot(s.place-1) && Number.isFinite(s.time) && s.time>0 && typeof s.stats==='string' &&
    Array.isArray(s.order) && s.order.length===4 && new Set(s.order.map(o=>o.id)).size===4 &&
    s.order.every((o,i)=>slot(o.id) && Number.isFinite(o.time) && o.time>0 &&
      (o.place===i+1 || i>0 && o.place===s.order[i-1].place) && o.points===pointsByPlace[o.place])
}
export function loadCup(kind=0,source=read(key(kind)),version=rules):Cup|undefined{
  try{
    const c:Cup=JSON.parse(source??'null'),schedule=schedules[kind]
    if(!c || c.version!==version || !schedule || c.kind!==kind || !validId(c.id) || !slot(c.driver) || !slot(c.body) ||
      !Number.isInteger(c.stop) || c.stop<0 || c.stop>=schedule.length || !Number.isSafeInteger(c.revision) || c.revision<0 ||
      !Array.isArray(c.rounds) || c.rounds.length<c.stop || c.rounds.length>c.stop+1 || !c.rounds.every(validRound) ||
      !Array.isArray(c.seeds) || c.seeds.length!==schedule.length || !c.seeds.every(n=>Number.isInteger(n)&&n>=9&&n<=13) ||
      !Array.isArray(c.leaders) || !c.leaders.every(slot) || c.leaders.length!==new Set(c.leaders).size ||
      !Number.isSafeInteger(c.sprint) || c.sprint<0 || c.sprint && c.rounds.length!==schedule.length ||
      c.winner!==undefined && (!slot(c.winner) || c.rounds.length!==schedule.length || c.leaders[0]!==c.winner) ||
      c.saved && (!Number.isSafeInteger(c.saved.tick) || c.saved.tick<0 || !Array.isArray(c.saved.commands) ||
        c.saved.commands.length>c.saved.tick || !Number.isSafeInteger(c.saved.session)))return
    if(JSON.stringify(c.itinerary)===JSON.stringify(schedule))return c
  }catch{ /* Keep unrecognized saves untouched. */ }
}
export function pastChampions(){
  const keys=new Set(memory.keys())
  try{for(const k of Object.keys(localStorage))keys.add(k)}catch{ /* Tab-only saves are still available. */ }
  const champions=backup().flatMap(({current,other})=>[current,other]).filter((c):c is Cup=>!!c && c.winner===c.driver)
  for(const stored of keys){
    if(!stored.startsWith('barely:cup:'))continue
    const version=stored.split(':',3)[2]
    const prefix='barely:cup:'+version+':'+owner+':'
    if(!stored.startsWith(prefix))continue
    const kind=stored.slice(prefix.length).split(':',1)[0]
    if(!/^[0-2]$/.test(kind))continue
    const c=loadCup(Number(kind),read(stored),version)
    if(c && c.winner===c.driver)champions.push(c)
  }
  return champions
}
const continuation=(id:string,i:number)=>ownerKey()+':legacy:'+id+':'+i
export function legacyItinerary(){
  if(owner!=='guest')return
  try{
    const old='barely:cup:3.1',c=JSON.parse(read(old)??'null')
    if(!c || !validId(c.id) || !slot(c.driver) || !slot(c.body) || !Array.isArray(c.seeds) || c.seeds.length!==3 ||
       !c.seeds.every((v:number)=>Number.isInteger(v)&&v>=9&&v<=13) || ![0,1,2].includes(c.stop))return
    const stops=roads.slice(0,3).map((road,i)=>{
      try{
        const s=JSON.parse(read(old+':'+c.id+':'+i)??'null')
        if(s && [1,2,3,4].includes(s.place) && Number.isFinite(s.time) && s.time>=road.lines[0]/26 &&
          s.time<=road.length/18 && typeof s.stats==='string' && (s.best===null||Number.isFinite(s.best)))return s as Stop
      }catch{ /* A damaged stop cannot erase the other stops. */ }
      try{
        const s=JSON.parse(read(continuation(c.id,i))??'null')
        if(s && slot(s.place-1) && Number.isFinite(s.time) && s.time>=road.lines[0]/26 &&
          s.time<=road.length/18 && typeof s.stats==='string')return s as Stop
      }catch{ /* Keep the original separate from this continuation. */ }
    })
    return {id:c.id as string,driver:c.driver as number,body:c.body as number,seeds:c.seeds as number[],stops}
  }catch{return}
}
export function continueLegacy():Ticket|undefined{
  const old=legacyItinerary()
  if(!old)return
  const road=old.stops.findIndex(s=>!s)
  if(road>=0)return {road,driver:old.driver,body:old.body,seed:old.seeds[road],legacyId:old.id,practice:true}
}
export function finishLegacy(t:Ticket,r:Race){
  const pending=continueLegacy()
  if(!r.result || !pending || pending.legacyId!==t.legacyId || pending.road!==t.road ||
    pending.driver!==r.player.driver || pending.body!==r.player.body || pending.seed!==r.setup.seed || r.road!==roads[t.road])return false
  return save(continuation(t.legacyId!,t.road),JSON.stringify({place:r.place,time:r.result.time,stats:summary(r),best:null}))
}
export function archiveCup(){
  const c=legacyItinerary()
  if(!c)return
  return (c.stops.every(Boolean)?'Completed. ':'')+c.stops.map((s,i)=>roads[i].name+': '+
    (s?'Place '+s.place+' ('+s.time.toFixed(3)+' s)':'Pending')).join(' / ')
}
function commit(c:Cup){
  const prev=loadCup(c.kind)
  if(!prev || prev.id!==c.id || prev.revision!==c.revision)return false
  c.revision++
  return save(key(c.kind),JSON.stringify(c))
}
export function newCup(driver:number,body:number,seeds:number[],kind=0):Cup{
  const old=loadCup(kind)
  if(old)save(key(kind)+':'+old.id,JSON.stringify(old))
  const cup={version:rules,kind,driver,body,seeds:[...seeds],itinerary:[...schedules[kind]],stop:0,id:crypto.randomUUID(),rounds:[],leaders:[],sprint:0,revision:0}
  save(key(kind),JSON.stringify(cup))
  return cup
}
export function ticket(c:Cup):Ticket{
  return {driver:c.driver,body:c.body,seed:c.seeds[c.stop]+c.sprint*17,road:c.itinerary[c.stop],
    prix:c.kind===2&&!c.sprint,contenders:c.sprint?c.leaders:[]}
}
export function totals(c:Cup){
  return [0,1,2,3].map(driver=>{
    const results=c.rounds.map(r=>r.order.find(x=>x.id===driver)!)
    return {driver,points:results.reduce((n,x)=>n+x.points,0),wins:results.filter(x=>x.place===1).length}
  }).sort((a,b)=>b.points-a.points)
}
export function checkpoint(c:Cup,r:Race,interrupted:boolean){
  if(c.winner!==undefined || r.result || !c.sprint && c.rounds[c.stop])return false
  c.interrupted ||= interrupted
  c.saved={tick:r.tick,commands:r.replay.commands,session:r.setup.session}
  return commit(c)
}
export function recover(c:Cup){
  const s=c.saved!
  return replay({...openSetup(ticket(c)),session:s.session},s.commands,s.tick)
}
export function nextStop(c:Cup){
  if(!c.sprint && c.rounds[c.stop] && c.stop+1<c.seeds.length){c.stop++;commit(c)}
}
export function settle(c:Cup,g:Race,best:number|null){
  if(!g.result || c.winner!==undefined || c.rounds[c.stop] && !c.sprint)return false
  const order=settleField(g).map(row=>({...row,id:g.field[row.id].driver}))
  if(c.sprint){
    c.leaders=order.filter(r=>r.place===1).map(r=>r.id)
  }else{
    c.rounds.push({place:g.place,time:g.result.time,stats:summary(g),best,order})
    if(c.rounds.length===c.seeds.length){
      const table=totals(c)
      c.leaders=table.filter(row=>row.points===table[0].points).map(row=>row.driver)
    }
  }
  if(c.leaders.length===1)c.winner=c.leaders[0]
  else if(c.leaders.length>1)c.sprint++
  c.saved=undefined
  return commit(c)
}
export function stop(c:Cup,i:number){return c.rounds[i]}

// Keep competing attempts side by side. Only a player can replace the active save.
export function backup(){
  return schedules.map((_,kind)=>({current:loadCup(kind),other:loadCup(kind,read(key(kind)+':other')??'null')}))
}
export function combine(remote:ReturnType<typeof backup>){
  for(const [kind,slot] of remote.entries()){
    if(!schedules[kind])continue
    for(const incoming of [slot.current,slot.other]){
      if(!incoming)continue
      const c=loadCup(kind,JSON.stringify(incoming))
      if(!c)continue
      const current=loadCup(kind)
      if(!current)save(key(kind),JSON.stringify({...c,interrupted:true}))
      else if(current.id===c.id && JSON.stringify(current.rounds.slice(0,c.rounds.length))===JSON.stringify(c.rounds) &&
        current.revision>=c.revision && (current.rounds.length>c.rounds.length || current.stop>c.stop ||
         current.sprint>c.sprint || current.winner!==undefined || (current.saved?.tick??0)>=(c.saved?.tick??0) &&
         JSON.stringify(current.saved?.commands.slice(0,c.saved?.commands.length))===JSON.stringify(c.saved?.commands)))continue
      else if(JSON.stringify(current)!==JSON.stringify(c)){
        const old=loadCup(kind,read(key(kind)+':other')??'null')
        if(old && old.id!==c.id)save(key(kind)+':'+old.id,JSON.stringify(old))
        save(key(kind)+':other',JSON.stringify(c))
      }
    }
  }
}
export function switchCup(kind:number){
  const {current,other}=backup()[kind]
  if(!other || !current)return
  const archived=save(key(kind)+':other',JSON.stringify(current))
  const switched=save(key(kind),JSON.stringify({...other,interrupted:true}))
  if(archived!==switched){
    save(key(kind),JSON.stringify(current))
    save(key(kind)+':other',JSON.stringify(other))
  }
  return archived && switched
}
