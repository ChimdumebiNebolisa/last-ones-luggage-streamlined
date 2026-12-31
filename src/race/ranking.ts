import { roads } from './course.ts'
import { rules } from './drivers.ts'
import { openSetup,schedules,series } from './cup.ts'
import { replay,settleField } from './sim.ts'

export const boards=['Standard',...roads.map(r=>r.name),...series]
export type Score={uid:string,name:string,board:number,driver:number,body:number,time:number,points:number,wins:number}
export function rank(scores:Score[],board:number,driver=-1,body=-1){
  function compare(a:Score,b:Score){
    if(board<7)return a.time-b.time
    return b.points-a.points || b.wins-a.wins || (a.points===(board===9?60:30)?a.time-b.time:0)
  }
  const seen=new Set<string>()
  const rows=scores.filter(s=>s.board===board && (driver<0||s.driver===driver) && (body<0||s.body===body)).sort(compare)
    .filter(s=>!seen.has(s.uid) && seen.add(s.uid))
  let place=1
  return rows.map((s,i)=>{
    if(i && compare(s,rows[i-1]))place=i+1
    return {...s,place}
  })
}
export type Attempt={board:number,driver:number,body:number,version:string,round:number,leaders:number[],points:number[],wins:number,time:number,sprint:number}
export function begin(board:number,driver:number,body:number):Attempt{
  if(!Number.isInteger(board)||!boards[board]||![driver,body].every(n=>Number.isInteger(n)&&n>=0&&n<4)||!board && (driver||body))throw Error('Setup')
  return {board,driver,body,version:rules,round:0,leaders:[],points:[0,0,0,0],wins:0,time:0,sprint:0}
}
export function verify(a:Attempt,ticks:number,commands:number[][],elapsed:number){
  const {board,driver,body,round,sprint,leaders}=a
  const schedule=board>=7?schedules[board-7]:[Math.max(0,board-1)]
  const road=schedule[round]
  if(a.version!==rules || road===undefined || !Number.isFinite(elapsed) || elapsed<ticks/60-.25 || elapsed>ticks/60+9)throw Error('Attempt')
  const setup=board===0?{}:openSetup({road,driver,body,seed:9+sprint*17,prix:board===9&&!sprint,contenders:sprint?leaders:[]})
  const r=replay(setup,commands,ticks)
  if(!r.result || board<7 && r.place!==1)throw Error('Ineligible')
  const order=settleField(r)
  const next=structuredClone(a)
  if(sprint)next.leaders=order.filter(o=>o.place===1).map(o=>r.field[o.id].driver)
  else{
    for(const o of order)next.points[r.field[o.id].driver]+=o.points
    if(r.place===1){next.time+=r.result.time;next.wins++}
    if(round+1<schedule.length){next.round++;return {next}}
    if(board>=7)next.leaders=[0,1,2,3].filter(i=>next.points[i]===Math.max(...next.points))
  }
  if(next.leaders.length>1){next.sprint++;return {next}}
  return {score:{board,driver,body,points:next.points[driver],time:next.time,wins:next.wins}}
}
