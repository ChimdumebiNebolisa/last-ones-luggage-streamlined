import { lines } from './course.ts'

export const pointsByPlace:readonly number[]=[0,10,7,5,2]

export type Crossing={id:number,from:number,to:number,marker:number,priority:number}
export type Stamp={id:number,tick:number,num:number,den:number}
export function compare(a:Stamp,b:Stamp){
  return a.tick-b.tick || a.num*b.den-b.num*a.den
}
// Even a shove moves at most 608333 micrometres in a tick. Cross products fit safely in a JS integer.
export function crossings(field:Crossing[],line:number,tick:number,cut:boolean){
  return field.filter(c=>c.from<line && c.to>=line).map(c=>({
    id:c.id,tick,num:line-c.from,den:c.to-c.from,marker:c.marker,priority:c.priority
  })).sort((a,b)=>compare(a,b) || (cut ? a.marker-b.marker || a.priority-b.priority : 0))
}
export type Result=Readonly<{place:number,time:number,by:number,margin:number,shared:boolean}>
export class Judge {
  lines:number[]
  constructor(cuts=lines){this.lines=cuts}
  stage=0
  marks:Stamp[]=[]
  tiebreak=''
  tickets:Stamp[][]=[[],[],[]]
  packed:number[]=[]
  result?:Result
  resolve(field:Crossing[],tick:number,human=0){
    if(this.result || this.stage===3) return
    const i=this.stage,line=this.lines[i]*1e6,cut=i<2
    const stamps=this.tickets[i]
    if(cut){
      for(const hit of crossings(field,line-1e7,tick,false)){
        if(!this.marks.some(m=>m.id===hit.id)) this.marks.push(hit)
      }
      for(const c of field) {
        const stamp=this.marks.find(m=>m.id===c.id)
        if(stamp) c.marker=this.marks.findIndex(m=>compare(m,stamp)===0)
      }
    }
    const hits=crossings(field,line,tick,cut).filter(c=>!stamps.some(m=>m.id===c.id))
    if(!hits.length) return
    stamps.push(...hits.slice(0,3-i-stamps.length))
    if(stamps.length<3-i) return
    const last=stamps.at(-1)!
    const shared=!cut && hits.length===2 && compare(hits[0],hits[1])===0
    const loser=field.find(c=>!stamps.some(m=>m.id===c.id))!
    if(shared) stamps.push(hits[1])
    else this.packed.push(loser.id)
    this.tiebreak=''
    if(cut){
      const tied=hits.find(h=>h.id===loser.id && compare(h,last)===0)
      const ahead=hits.find(h=>h.id===last.id)
      if(tied && ahead)this.tiebreak=tied.marker===ahead.marker?'grid priority':'the 10 m marker'
    }
    this.marks=[]
    this.stage++
    const u=last.num/last.den
    if(!cut || loser.id===human) {
      this.result=Object.freeze({place:shared || last.id===human && !cut?1:4-i,
        by:last.id,time:(tick+u)/60,shared,margin:shared?0:(line-loser.from-(loser.to-loser.from)*u)/1e6})
    }
    return shared?-1:loser.id
  }
}

export function podium(stamps:Stamp[]){
  return stamps.slice().sort(compare).map(s=>{
    const place=1+stamps.filter(o=>compare(o,s)<0).length
    return {id:s.id,place,points:pointsByPlace[place],time:(s.tick+s.num/s.den)/60}
  })
}

// The camera faces the steps. Positive offsets appear on the viewer's left.
export function podiumSlot(order:readonly {place:number}[],slot:number){
  if(order.some((row,i)=>i>0 && row.place===order[i-1].place))return (order.length-1)/2-slot
  if(order.length===3)return [0,1,-1][slot]
  if(order.length===2)return .5-slot
  return (order.length-1)/2-slot
}
