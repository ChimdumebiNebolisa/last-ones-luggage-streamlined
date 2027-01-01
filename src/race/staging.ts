import { clamp } from './course.ts'
import { drivers,specialCooldown } from './drivers.ts'
import type { Kart,Race } from './sim.ts'

export const arrivalsAt=1.82
export const resultAt=2.82
export const boardingApproach=100

export function departureDuration(game:Race){
  if(!game.result || game.result.shared || game.fullField)return 0
  return game.result.place===1?7.1:2.74
}

export type FinishScene={
  mode:'arrival'|'cup'|'prix'|'campaign'
  title:string
  subtitle:string
  champion?:number
  order?:readonly {id:number,place:number}[]
}
export const arrivalScene:FinishScene={mode:'arrival',title:'Arrivals',subtitle:'Final standings'}
export const podiumBands=['#ffc94d','#c8d5df','#cb8254']
const prixParade=1.62

export function medallists<T extends {place:number}>(order:readonly T[]){
  return order.filter(row=>row.place>=1 && row.place<=3)
}

export function podiumAt({mode,champion}:FinishScene){
  return mode==='prix'?prixParade:champion!==undefined?.42:mode==='cup'?.48:mode==='campaign'?1.08:arrivalsAt
}

export function podiumRise(scene:FinishScene,elapsed:number,place:number,reduce:boolean){
  if(reduce || scene.mode==='arrival')return 1
  const age=elapsed-podiumAt(scene)-(scene.champion!==undefined?4-place:place-1)*.11
  return .24+.76*ease(clamp(age/.62,0,1))
}

export function paradePosition(finish:number,slot:number,entrants:number,elapsed:number){
  return [finish-16+20*clamp(elapsed/prixParade,0,1)-slot*1.25,(slot-(entrants-1)/2)*2.65] as const
}

export function ease(t:number){
  return t*t*(3-2*t)
}

export function gateOpening(game:Race,alpha:number,reduce:boolean){
  const finish=game.road.length
  let leader=-Infinity
  for(const k of game.field){
    if(k.active || k.s>=finish)leader=Math.max(leader,k.prev+(k.s-k.prev)*alpha)
  }
  const distance=finish-leader
  if(reduce)return distance<=boardingApproach?1:0
  return ease(clamp((boardingApproach-distance)/47,0,1))
}

export function gearExtension(k:Kart,tick:number,reduce:boolean){
  if(reduce)return k.timer?1:0
  if(!k.stats.casts)return 0
  const age=tick-(k.ready-specialCooldown)
  const remaining=drivers[k.driver].ticks+17-age
  return ease(clamp(Math.min((age+1)/14,remaining/17),0,1))
}

// Right and left gestures follow the character and the actual place earned.
const idleArms=[[.18,.31],[.14,.09],[.29,.21],[.12,.24]]
const cheers=[[1.92,1.52],[.24,2.33],[1.78,1.83],[.37,1.46]]
const closeCalls=[[.33,.84],[.58,.18],[.74,.49],[.24,.42]]

export function gesture(driver:number,rank:number,left:boolean,t:number,reduce:boolean){
  const side=left?0:1
  const arms=rank===1?cheers:rank===2?closeCalls:idleArms
  const swing=reduce?0:Math.sin(t*(rank===1?5:2.2)+driver+side*.75)
  return arms[driver][side]+swing*(rank===1?.16:rank===4?.018:.05)
}

export function steppingOn(elapsed:number,rank:number,reduce:boolean,start=arrivalsAt){
  return reduce?1:ease(clamp((elapsed-start-(rank-1)*.11)/.58,0,1))
}
