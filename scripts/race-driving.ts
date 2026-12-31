import { Race } from '../src/race/sim.ts'
import { writeFileSync } from 'node:fs'
const rows:{powers:boolean,policy:number,period:number,phase:number,threshold:number,place:number,time:number,cuts:number[],passes:number,changes:number,hits:number,contacts:number,track:string}[]=[]
for(const powers of [false,true]){
  function trial(policy:number,period:number,phase:number,threshold=0){
    const r=new Race(9)
    let steer=0,changes=0,hits=0,contacts=0,passes=0,prior=1,track=''
    while(!r.result){
      if(!r.tick || r.tick%period===phase){
        const dx=r.player.d
        const {s,slip}=r.player
        let target=Math.sign(r.road.segment(s+13).turn)*(policy===5?5:3.6)
        if(policy===9)target=0
        if(policy===0){
          if(s>462 && s<561)target=4.22
          if(s>800 && s<945)target=-1.65
          if(s>=419 && s<462)target=1
          if(s>945 && s<992)target=.1
        }
        const delta=target-dx-slip*.2
        const next=threshold?(Math.abs(dx)>threshold?-Math.sign(dx):0):Math.abs(delta)<.45?0:Math.sign(delta)
        if(next!==steer){changes++;track+=r.tick+':'+next+','}
        steer=next
      }
      r.step({steer,item:powers && r.tick%39===0,boost:powers && r.tick%37===0})
      if(!r.result && r.place<prior) passes+=prior-r.place
      prior=r.place
      for(const e of r.events){
        if(e.cue==='hit')hits++
        if(e.cue==='bump')contacts++
      }
    }
    rows.push({powers,policy,period,phase,threshold,place:r.place,time:r.result.time,cuts:r.judge.packed,passes,changes,hits,contacts,track})
  }
  for(const policy of [0,5,9]) for(const period of [1,6,9,12,15,18]) for(let phase=0;phase<period;phase++) trial(policy,period,phase)
  for(const threshold of [1,2,3,4])for(const period of [12,18,24,30])for(const phase of [0,3,6,9])trial(9,period,phase,threshold)
  for(const centre of [false,true]){
    const data=rows.filter(r=>r.powers===powers && !!r.threshold===centre)
    console.log({powers,centre,n:data.length,places:[1,2,3,4].map(p=>data.filter(r=>r.place===p).length),...Object.fromEntries((['passes','changes','hits','contacts'] as const).map(k=>[k,data.reduce((n,r)=>n+r[k],0)]))})
  }
}
for(const v of [2,4,7.8]){
  const r=new Race()
  for(const k of r.field.slice(1))k.active=false
  Object.assign(r.player,{s:330,d:0,steer:v/7.8,slip:v})
  let ticks=0
  for(let i=0;i<60;i++){
    r.step({steer:0,boost:false})
    if(!ticks && r.player.slip<1)ticks=r.tick
  }
  console.log(v,r.player.d,ticks*1000/60)
}
writeFileSync(process.argv[2],JSON.stringify(rows))
