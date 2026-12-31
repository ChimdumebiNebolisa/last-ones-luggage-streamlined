import assert from 'node:assert/strict'
import { mkdirSync,writeFileSync } from 'node:fs'
import { Race,seed,type Input } from '../src/race/sim.ts'
import { segment,rail } from '../src/race/course.ts'
import { items as pickups } from '../src/race/items.ts'
import type { Setup } from '../src/race/sim.ts'

export const policies=['clean','recovery','neutral','left','right','inside','late','contact','spam','tour']
export function pilot(r:Race,policy:number):Input{
  const {s,d,slip,ready}=r.player
  const bend=Math.sign(r.road.segment(s+13).turn)
  let target=bend*(policy===1?2.5:3.6)
  if(s>462 && s<561) target=4.22
  if(s>800 && s<945) target=-1.65
  if(s>=419 && s<462) target=1
  if(s>945 && s<992) target=.1
  if(policy===5) target=bend*5
  if(policy===7) target=r.field.find(a=>a.id && a.active)!.d
  if(policy===9) target=0
  if(policy===7 && s>775)target=-6
  if(policy===6 && s>395 && s<646) target=-6
  if(policy===0 || policy===1 || policy===5){
    target=Math.sign(r.road.segment(s+(policy===5?26:23)).turn)*(policy===1?2.5:policy===5?5:2)
    if(s>455 && s<565)target=4.2
    if(s>800 && s<945)target=-1.65
    if(s>945 && s<992)target=.1
    if(s>=419 && s<455)target=1
    if(policy===1 && s>115 && s<145)target=-6
  }
  const dx=target-d-slip*.2
  let steer=Math.abs(dx)<.45?0:Math.sign(dx)

  if(policy===6 && r.tick%120<70) steer=0
  if(policy>=2 && policy<=4) steer=[0,-1,1][policy-2]
  const use=![0,1,2,3,4].includes(policy)
  return {steer,boost:use && r.tick>=ready && (policy===8?r.tick%2===0:r.tick%37===0),
    item:use && (policy===8?r.tick%2===0:r.tick%39===0)}
}

export function run(policy:number,n=seed,log=false,setup:Partial<Setup>={}){
  const r=new Race({seed:n,...setup}),trace:number[][]=[],items=Array(pickups.length).fill(0)
  let prior='',passes=0,hits=0,behind=false,early=false,place=1
  while(!r.result){
    const action=pilot(r,policy)
    const key=[action.steer,+action.boost,Number(action.item)]
    if(log && key.join()!==prior){trace.push([r.tick,...key]);prior=key.join()}
    r.step(action)
    if(r.tick>r.limit) throw Error('Race exceeded physical bound')
    for(const k of r.field) if(k.active){
      if(!(k.speed>=18 && k.speed<=26 && Math.abs(k.d)<=rail && (k.power.freeze?k.s===k.prev:k.s>k.prev) && k.height>=0)) throw Error('Out of bounds')
    }
    if(r.place<place && !r.result){passes+=place-r.place; if(r.tick<300) early=true}
    if(r.tick>450 && r.place>=3) behind=true
    place=r.place
    for(const e of r.events){
      if(e.cue==='hit') hits++
      if(e.cue==='pickup') items[r.field[e.id].power.last]++
    }
  }
  const result=r.result
  r.step({steer:0,boost:false})
  assert.equal(r.result,result)
  assert.equal(r.events.length,0)
  assert.equal(new Set(r.judge.packed).size,r.judge.packed.length)
  assert.equal(r.judge.stage,Math.min(3,5-place))
  return {place,time:result.time,cuts:r.judge.packed.join(''),passes,early,hits,items,comeback:place===1 && behind,trace}
}
if(import.meta.main){
  const dir=process.argv[3]??'output/race-'+Date.now()
  mkdirSync(dir,{recursive:true})
  const count=Number(process.argv[2]??10000)

  for(const mode of ['on','off']){

    const cuts:Record<string,number>={}
    const stats=policies.map(name=>({name,places:[0,0,0,0],passes:0,hits:0,comebacks:0,times:[] as number[],items:Array(pickups.length).fill(0)}))
    for(let i=0;i<count;i++){
      const p=i%policies.length,n=seed+Math.floor(i/policies.length),row=stats[p]
      const data=run(p,n,i<policies.length,{pickups:mode==='on'})
      if(i<policies.length){
        writeFileSync(dir+'/'+mode+'-'+row.name+'.json',JSON.stringify({seed:n,...data}))
        console.log(mode,row.name,data.place,data.time.toFixed(3),data.cuts,data.early,data.hits)
      }
      row.places[data.place-1]++
      row.passes+=data.passes
      row.comebacks+=+data.comeback
      row.hits+=data.hits
      if(data.place===1) row.times.push(data.time)
      data.items.forEach((v,j)=>row.items[j]+=v)
      cuts[data.cuts]=(cuts[data.cuts]??0)+1
    }
    writeFileSync(dir+'/'+mode+'.json',JSON.stringify({count,cuts,stats}))
    console.table(stats.map(r=>({name:r.name,places:r.places.join('/'),passes:r.passes,hits:r.hits,comebacks:r.comebacks})))
    if(count>=10000){
      assert.equal(stats[3].places[0]+stats[4].places[0],0)
      assert(stats[0].places[0]>stats[2].places[0])
      for(const id of ['1','2','3']) assert(Object.keys(cuts).some(c=>c.startsWith(id)))
    }
  }

}
