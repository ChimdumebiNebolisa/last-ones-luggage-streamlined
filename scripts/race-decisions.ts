import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { roads } from '../src/race/course.ts'
import { Race,replay } from '../src/race/sim.ts'
import { openSetup } from '../src/race/cup.ts'
import { target } from './race-matrix.ts'

const sessions=[],places=new Set(),nativeSpecials=new Set()
let fastest=0,slowest=Infinity
for(const [road,track] of roads.entries()){
  for(let line=1;line<3;line++)assert(track.lines[line]/26-track.lines[line-1]/18>1/60)
  for(let driver=0;driver<4;driver++)for(let body=0;body<4;body++)for(const seed of [9,1022]){
    const session:number=sessions.length+1
    const r=new Race({...openSetup({road,driver,body,seed}),session})
    const facts=[],gates=[]
    let sequence=0
    while(!r.result){
      const before=r.field.map(k=>k.s),live=r.field.map(k=>k.active),stage=r.judge.stage
      r.step({steer:target(r),boost:r.tick%6===0,item:r.tick%39===0})
      assert(r.tick<=r.limit && r.history.length<=96)
      for(const f of r.facts){
        assert.equal(f.seq,++sequence)
        assert.equal(f.session,session)
        assert.equal(f.tick,f.outcome==='packed'?r.tick:r.tick-1)
        if(f.outcome==='special'){
          assert.equal(f.signature,r.field[f.source].driver)
          nativeSpecials.add(f.signature)
        }
        facts.push(f)
      }
      for(const [i,k] of r.field.entries())if(live[i]){
        const delta=Math.round((k.s-before[i])*1e6)
        assert(k.speed>=18 && k.speed<=26)
        {
          fastest=Math.max(fastest,delta)
          slowest=Math.min(slowest,delta)
          assert(delta>=300000 && delta<=433333,JSON.stringify({road,driver,body,seed,i,delta,events:r.facts}))
        }
      }
      if(stage!==r.judge.stage){
        const stamps=r.judge.tickets[stage],packed=r.judge.packed.at(-1)
        assert.equal(new Set(stamps.map(s=>s.id)).size,stamps.length)
        assert.equal(stamps.length,3-stage+(r.judge.result?.shared?1:0))
        const last=stamps.at(-1)!
        assert(last.num>0 && last.num<=last.den && last.tick===r.tick-1)
        if(stage!==2){
          assert.equal(r.field.filter(k=>k.active).length,3-stage)
          assert.equal(!!r.judge.result,packed===0)
          if(packed===0)assert.equal(r.standings.length,0)
        }
        if(r.judge.result)assert.equal(r.judge.result.time,(last.tick+last.num/last.den)/60)
        gates.push({stage,tick:r.tick,qualified:stamps.map(t=>t.id),packed})
      }
    }
    const finish=r.judge.result!
    const copy=replay(r.setup,r.replay.commands,r.tick)
    assert.deepEqual(copy.field,r.field)
    assert.deepEqual(copy.judge,r.judge)
    assert.deepEqual(copy.history,facts.slice(-96))
    assert.deepEqual(copy.standings,r.standings)
    places.add(finish.place)
    sessions.push({road,driver,body,seed,session,ticks:r.tick,events:sequence,gates,finish})
  }
}
assert.equal(places.size,4)
assert.equal(nativeSpecials.size,4)
writeFileSync(process.argv[2],JSON.stringify({slowest,fastest,nativeSpecials:[...nativeSpecials],sessions},null,2))
console.log(sessions.length,'replayed races, all six courses, 16 pairings, all ranks, four native specials.',slowest,fastest,'micrometres per step')
