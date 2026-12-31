import { Race } from '../src/race/sim.ts'
import { roads } from '../src/race/course.ts'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Enter each approach from the same speed and lane. After a shove, the rival
// leaves the isolated trial so contact and drafting cannot change one run.
const rows=['Road,Entry,Exit,Side,Ice,Shoved,Driver,Body,Line,Exit speed,Seconds,Rail ticks,Ice ticks,Changes']
let failures=0
for(const [index,entry,exit,side] of [[0,100,214,1],[0,229,310,-1],[4,465,544,1],[4,923,1031,-1]]){
  const road=roads[index],ice=index===4
  assert.equal(Math.sign(road.segment(entry+25).turn),side)
  for(let driver=0;driver<4;driver++)for(let body=0;body<4;body++)for(const pushed of [false,true]){
    const times=[]
    for(const plan of ['clean','late','coast','rail']){
      const r=new Race({road,driver,body,pickups:false}),k=r.player
      r.judge.stage=road.lines.filter(s=>s<entry-9).length
      for(const other of r.field.slice(1))other.active=false
      k.s=k.prev=entry-9
      k.d=k.lateral=ice?3.7*side:0
      k.speed=22.35
      if(pushed){
        const rival=r.field[1]
        rival.bot=false;rival.active=true
        rival.s=rival.prev=k.s;rival.d=rival.lateral=k.d-2.6*side
        rival.power.slot=5;rival.control.item=true
        r.step({steer:0,boost:false})
        assert(k.power.side*side>0)
        rival.active=false
      }
      let wall=0,sliding=0,changes=0,last=0
      while(k.s<exit){
        const aim=side*(ice?2.08:4.6)
        const offset=aim-k.d-k.slip*.2
        // Sample a single left/right thumb every 100 ms. Aim between
        // the 1.34 m baggage clearance and the ice edge at 2.8 m.
        const steer=(r.tick-Number(pushed))%6?last:plan==='rail'?side:plan==='coast'||plan==='late' && k.s<entry+26?0:Math.abs(offset)<.45?0:Math.sign(offset)
        if(last!==steer)changes++
        last=steer
        r.step({steer,boost:false})
        if(Math.abs(k.d)===road.rail)wall++
        if(road.surface(k.s,k.d)==='ice')sliding++
        assert(!r.result && r.tick<500)
      }
      const time=(r.tick-1+(exit-k.prev)/(k.s-k.prev))/60
      times.push(time)
      rows.push([road.name,entry,exit,side,+ice,+pushed,driver,body,plan,k.speed,time,wall,sliding,changes].join(','))
    }
    if(times[0]>=Math.min(...times.slice(1))){
      failures++
      if(failures<=6)console.log('Review',entry,driver,body,pushed,times)
    }
  }
}
writeFileSync(process.argv[2],rows.join('\n'))
console.log('Matched approaches',(rows.length-1)/4,'clean line wins',(rows.length-1)/4-failures)
assert.equal(failures,0)
