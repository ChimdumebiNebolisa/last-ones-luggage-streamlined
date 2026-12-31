import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Race } from '../src/race/sim.ts'
import { roads } from '../src/race/course.ts'
import { openSetup } from '../src/race/cup.ts'
import { target } from './race-matrix.ts'

const dir=process.argv[2]
mkdirSync(dir,{recursive:true})
const lines=['Road,Driver,Body,Lane,Policy,Player,Seed,Ticks,Metres,Corner samples,Inside m,Ice ticks,Belt ticks,Draft ticks,Near rail,Wall ticks,Longest wall run,Jump approaches,Takeoffs,Bumps,Pass crossings,Special ticks,First out,Player place']
for(const [road,track] of roads.entries()){
  const traces=[]
  for(let driver=0;driver<4;driver++)for(let body=0;body<4;body++)for(const seed of [9,10,11,12,13,1023]){
    const r=new Race(openSetup({road,driver,body,seed}))
    const bots=r.field.slice(1).map(k=>({k,ticks:0,corners:0,inside:0,ice:0,belt:0,draft:0,near:0,wall:0,chain:0,worst:0,jumps:0,air:0,bumps:0,passes:0,specials:[] as number[],line:[] as number[][]}))
    while(!r.result){
      r.step({steer:target(r),boost:r.tick%6===0,item:r.tick%39===0})
      assert(r.tick<=r.limit)
      for(const a of bots){
        const {k}=a
        if(!k.active)continue
        a.ticks++
        const turn=track.segment(k.s).turn,mat=track.surface(k.s,k.d)
        if(Math.abs(turn)>.004){a.corners++;a.inside+=k.d*Math.sign(turn)}
        if(mat==='ice')a.ice++
        if(mat==='belt')a.belt++
        if(k.draft)a.draft++
        if(Math.abs(k.d)>track.rail-.5)a.near++
        if(Math.abs(k.d)>=track.rail){
          a.wall++
          a.worst=Math.max(a.worst,++a.chain)
        }else a.chain=0
        for(const [s] of track.jumps)if(k.prev<s && k.s>=s){
          a.jumps++
          if(k.rise>0)a.air++
        }
        for(const b of r.field)if(b.active && b!==k && k.prev<=b.prev && k.s>b.s)a.passes++
        if(r.events.some(e=>e.cue==='bump' && e.id===k.id))a.bumps++
        if(r.facts.some(f=>f.source===k.id && f.outcome==='special'))a.specials.push(r.tick)
        if(driver===body && r.tick%12===0)a.line.push([r.tick,k.s,k.d,k.control.steer,k.speed,k.height,+k.draft])
      }
    }
    for(const a of bots){
      const {k}=a
      lines.push([road,k.driver,k.body,(k.id+r.setup.lane)%4,k.policy,driver,seed,a.ticks,k.s,a.corners,a.inside.toFixed(3),a.ice,a.belt,a.draft,a.near,a.wall,a.worst,a.jumps,a.air,a.bumps,a.passes,a.specials.join(' '),Number(r.judge.packed[0]===k.id),r.place].join(','))
      if(a.line.length)traces.push({driver,body,seed,bot:k.driver,commands:r.replay.commands,line:a.line})
    }
  }
  writeFileSync(dir+'/road-'+road+'.json',JSON.stringify(traces))
  console.log(track.name,traces.length)
}
assert.equal(lines.length,1729)
writeFileSync(dir+'/traffic.csv',lines.join('\n')+'\n')
