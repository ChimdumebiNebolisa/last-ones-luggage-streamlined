import { drivers } from './drivers.ts'
import { items } from './items.ts'
import { pastChampions,rememberBest,ownerKey,read,save,type Cup } from './cup.ts'
import type { Race } from './sim.ts'

type Trip={id:string,at:number,driver:number,body:number,road:number,place:number,by:number,rivals:number[],
  win:boolean,used:number[],marks:string[],cup?:string,seed?:number,time?:number,packed?:boolean,standard?:boolean}
type Trophy={kind:number,driver:number,body:number}
export type History={trips:Trip[],training:number[],trophies?:Trophy[]}
export function journal(key=ownerKey()):History{
  try{
    const data=JSON.parse(read(key+':passport')??'null')
    if(Array.isArray(data?.trips)&&Array.isArray(data?.training))return data
  }catch{ /* no readable journal */ }
  return {trips:[],training:[]}
}
export function merge(a:History,b:History):History{
  const trophies=uniqueTrophies([...(Array.isArray(a.trophies)?a.trophies:[]),...(Array.isArray(b.trophies)?b.trophies:[])])
  return {trips:[...new Map([...a.trips,...b.trips].map(t=>[t.id,t])).values()].sort((a,b)=>a.at-b.at),
    training:[...new Set([...a.training,...b.training])],...(trophies.length?{trophies}:{})}
}
export function writeJournal(h:History){return save(ownerKey()+':passport',JSON.stringify(h))}
function uniqueTrophies(entries:Trophy[]){
  const trophies=new Map<number,Trophy>()
  for(const t of entries){
    if(!t || !Number.isInteger(t.kind) || t.kind<0 || t.kind>=3 || trophies.has(t.kind))continue
    if(Number.isInteger(t.driver) && Number.isInteger(t.body) && drivers[t.driver] && drivers[t.body])trophies.set(t.kind,t)
  }
  return [...trophies.values()].sort((a,b)=>a.kind-b.kind)
}
export function cabinet(h=journal()){
  const earned=pastChampions().map(c=>({kind:c.kind,driver:c.driver,body:c.body}))
  const prior=journal(ownerKey('9.0')).trophies
  return uniqueTrophies([...(Array.isArray(h.trophies)?h.trophies:[]),...(Array.isArray(prior)?prior:[]),...earned])
}
export function preserveTrophies(){
  const h=journal(),trophies=cabinet(h)
  if(trophies.length && JSON.stringify(trophies)!==JSON.stringify(h.trophies))return writeJournal({...h,trophies})
}
export function trainingCount(h:History){
  return new Set(h.training.filter(i=>Number.isInteger(i) && i>=0 && i<6)).size
}
export function train(i:number){
  if(!Number.isInteger(i) || i<0 || i>=6)return
  const h=journal()
  if(!h.training.includes(i)){h.training.push(i);writeJournal(h)}
}
export function importProgress(source:History){
  const merged=merge(journal(),source)
  for(const t of source.trips)if(t.win && !t.cup && t.seed!==undefined && t.time!==undefined){
    rememberBest({...t,seed:t.seed},t.time)
  }
  return writeJournal(merged)
}
const recorded=new WeakSet<Race>()
export function record(r:Race,road:number,c?:Cup,open=false,standard=false){
  if(!r.result || r.sprint || r.standings.length!==4 || recorded.has(r))return
  recorded.add(r)
  const h=journal(),k=r.player,s=k.stats,win=r.place===1,marks:string[]=[]
  const id=c?c.id+'-'+c.stop:crypto.randomUUID()
  if(h.trips.some(t=>t.id===id))return
  if(win){
    if(k.lastPlace===4)marks.push('Final Boarding Call')
    if(!r.fullField && !r.result.shared && r.result.margin>0 && r.result.margin<1)marks.push('Window Seat')
    if(!r.fullField && r.judge.tickets.slice(0,2).every(row=>row.at(-1)?.id===0))marks.push('Against All Odds')
    if(!s.used)marks.push('Hand Luggage Only')
    if(!s.pickups)marks.push('No Checked Bags')
    if(!s.contacts)marks.push('Nothing to Declare')
    if(r.result.time<r.road.length/23)marks.push('Early Arrival')
  }
  if(r.result.shared)marks.push('Photo Finish')
  if(r.iceClean>=30)marks.push('Black Ice')
  if(r.serviceLane)marks.push('Wrong Terminal')
  if(c && c.kind<2 && c.rounds.length===3){
    marks.push('Connecting Flights')
    if(c.rounds.every(o=>o.place===1))marks.push('Priority Passenger')
  }
  const rivals=[0,0,0,0]
  for(const row of r.standings)rivals[r.field[row.id].driver]=row.place
  h.trips.push({id,at:Date.now(),driver:k.driver,body:k.body,road,place:r.place,win,marks,packed:!r.fullField && !win,...(open && win?{seed:r.setup.seed,time:r.result.time,...(standard?{standard:true}:{})}:{}),
    by:!r.fullField && r.place>=3?r.field[r.result.by].driver:-1,rivals,used:[...r.usedItems],cup:c?.id})
  return writeJournal(h)
}
export function passport(h:History){
  const wins=h.trips.filter(t=>t.win),marks=new Set(h.trips.flatMap(t=>t.marks))
  const rivals=drivers.map(()=>({wins:0,losses:0,draws:0,due:false,streak:0}))
  let streak=0,best=0
  for(const t of h.trips){
    streak=t.win?streak+1:0;best=Math.max(best,streak)
    rivals.forEach((r,i)=>{
      if(i===t.driver || !t.rivals?.[i])return
      const delta=t.rivals[i]-t.place
      if(delta>0 && r.due)marks.add('Return Ticket')
      r.due=t.by===i
      r.streak=delta<0?r.streak+1:0
      if(delta>0)r.wins++
      else if(delta<0)r.losses++
      else r.draws++
    })
  }
  const stamps:[string,string,number,number][]=[
    ['First Departure','Win a race',wins.length,1],
    ['All Aboard','Win with each driver',new Set(wins.map(t=>t.driver)).size,4],
    ['Fleet Manager','Win in every buggy',new Set(wins.map(t=>t.body)).size,4],
    ['Full Service','Use every pickup',new Set(h.trips.flatMap(t=>t.used)).size,items.length-1],
    ['International Traveller','Win on every road',new Set(wins.map(t=>t.road)).size,6],
    ['Excess Baggage','Get packed ten times',h.trips.filter(t=>t.packed??(!t.cup&&!t.win)).length,10],
    ['Frequent Flyer','Finish 100 races',h.trips.length,100],
    ['Overbooked','Win five in a row',best,5],
    ['Regular Customer','Finish three Cups',h.trips.filter(t=>t.marks.includes('Connecting Flights')).length,3],
    ['Baggage Handler','Finish ahead of each of the four drivers. Switch drivers to face them all.',rivals.filter(r=>r.wins).length,4]
  ]
  for(const [title,tip] of Object.entries({
    'Window Seat':'Win by less than a metre at the plane','Photo Finish':'Share an exact finish',
    'Final Boarding Call':'Win after running fourth past five seconds','Against All Odds':'Qualify last at both gates and win',
    'Hand Luggage Only':'Win without using a pickup','No Checked Bags':'Win without collecting a case',
    'Nothing to Declare':'Win without a collision','Early Arrival':'Win averaging above 23 m/s',
    'Black Ice':'Stay on ice for half a second without a scrape','Wrong Terminal':'Take the left service road on Last Connection',
    'Connecting Flights':'Complete a Cup','Priority Passenger':'Win every race in one Cup',
    'Return Ticket':'Beat the rival who knocked you out at your next meeting'
  }))stamps.push([title,tip,Number(marks.has(title)),1])
  return {stamps,rivals}
}
