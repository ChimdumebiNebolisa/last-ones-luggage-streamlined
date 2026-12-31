import { roads } from './course.ts'
import { drivers,rules } from './drivers.ts'
import { openSeed,singleRace } from './open.ts'
import { raceTickLimit,type Race } from './sim.ts'

export const key='last-ones-luggage-streamlined:times:v1:'+rules
export const trackIds=['gate-expectations','carousel-6','last-connection','terminal-rush','frozen-freight','duty-free-for-all'] as const
export type TrackId=typeof trackIds[number]
export type Board={track:TrackId,day:string}
export type Entry=Board & {
  id:string,name:string,time:number,completed:number,rules:string,driver:number,body:number,hits:number,taken:number
}

export function localDay(date=new Date()){
  const part=(n:number)=>String(n).padStart(2,'0')
  return date.getFullYear()+'-'+part(date.getMonth()+1)+'-'+part(date.getDate())
}

const slot=(n:number)=>Number.isInteger(n) && n>=0 && n<drivers.length
const count=(n:number)=>Number.isSafeInteger(n) && n>=0
const id=(s:string)=>typeof s==='string' && /^[\w-]{1,80}$/.test(s)
const alias=(s:string)=>typeof s==='string' && /^[A-Z0-9]{0,3}$/i.test(s)
const compare=(a:Entry,b:Entry)=>a.time-b.time || a.completed-b.completed || (a.id<b.id?-1:a.id>b.id?1:0)

export function sorted(raw:unknown,board:Board){
  const road=roads[trackIds.indexOf(board.track)]
  if(!road || !Array.isArray(raw))return []
  // A tick can advance at most 0.433333 m plus a 0.175 m shove, in any loadout.
  const fastest=road.length/(60*.608333),slowest=raceTickLimit(road.length)/60
  const seen=new Set<string>()
  return (raw as Entry[]).filter(e=>e &&
    e.track===board.track && e.day===board.day && e.rules===rules &&
    id(e.id) && typeof e.name==='string' && /^(GUEST|[A-Z0-9]{1,3})$/.test(e.name) &&
    Number.isFinite(e.time) && e.time>=fastest && e.time<=slowest &&
    count(e.completed) && /^\d{4}-\d{2}-\d{2}$/.test(e.day) &&
    slot(e.driver) && slot(e.body) && count(e.hits) && count(e.taken)
  ).sort(compare).filter(e=>!seen.has(e.id) && seen.add(e.id)).slice(0,20)
}

export class Records {
  memory=false
  private boards=new Map<string,Entry[]>()
  private saved=new WeakSet<Race>()
  private queue=Promise.resolve()

  save(race:Race,ranked:boolean,runId:string,completed=new Date()){
    const result=race.result
    const {driver,body,seed,pickups,lane,assignment,policy}=race.setup
    const road=roads.indexOf(race.road)
    if(road<0 || !ranked || this.saved.has(race) || result?.place!==1 || race.player.bot ||
      race.fullField || race.tick>race.limit || !pickups || seed!==openSeed) return
    const expected=singleRace({road,driver,body})
    if(lane!==expected.lane || assignment!==expected.assignment || policy!==expected.policy)return
    const entry:Entry={
      track:trackIds[road],day:localDay(completed),completed:completed.getTime(),rules,
      id:runId,name:'GUEST',time:result.time,driver,body,hits:race.player.stats.hits,taken:race.player.stats.taken
    }
    if(!sorted([entry],entry).length)return
    this.saved.add(race)
    return this.sync(entry,rows=>rows.some(row=>row.id===runId)?rows:sorted([...rows,entry],entry))
      .then(rows=>({entry,rows}))
  }

  rename(board:Board,runId:string,initials:string){
    if(!alias(initials))return
    return this.sync(board,rows=>rows.map(row=>row.id===runId?{...row,name:initials.toUpperCase()||'GUEST'}:row))
  }

  // Reads never write. Every change reads and updates inside one exclusive transaction.
  sync(board:Board,change?:(rows:Entry[])=>Entry[]){
    const bucket=board.track+':'+board.day,mirror=key+':'+bucket
    const next=this.queue.then(async()=>{
      let fallback=this.boards.get(bucket)
      if(!fallback){
        try { fallback=sorted(JSON.parse(localStorage.getItem(mirror)??'[]'),board) }
        catch { fallback=[] }
      }
      if(!this.memory) try {
        return await new Promise<Entry[]>((resolve,reject)=>{
          const req=indexedDB.open(key,1)
          let blocked=false
          req.onupgradeneeded=()=>req.result.createObjectStore('times')
          req.onerror=()=>reject(req.error)
          req.onblocked=()=>{blocked=true;reject(new Error('Times database blocked'))}
          req.onsuccess=()=>{
            const db=req.result
            try {
              if(blocked)return
              const tx=db.transaction('times',change?'readwrite':'readonly')
              const store=tx.objectStore('times'),read=store.get(bucket)
              let rows:Entry[]=[]
              read.onsuccess=()=>{
                rows=read.result===undefined?fallback:sorted(read.result,board)
                if(change){rows=change(rows);store.put(rows,bucket)}
              }
              tx.onabort=()=>reject(tx.error)
              tx.oncomplete=()=>{
                this.boards.set(bucket,rows)
                if(change) try { localStorage.setItem(mirror,JSON.stringify(rows)) } catch { /* IndexedDB committed. */ }
                resolve(rows)
              }
            } catch(error) { reject(error) }
            finally { db.close() }
          }
        })
      } catch { this.memory=true }
      const rows=change?change(fallback):fallback
      this.boards.set(bucket,rows)
      return rows
    })
    this.queue=next.then(()=>{})
    return next
  }
}
