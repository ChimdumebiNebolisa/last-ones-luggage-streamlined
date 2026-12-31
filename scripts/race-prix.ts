import { Race } from '../src/race/sim.ts'
import { roads } from '../src/race/course.ts'
import { openSetup } from '../src/race/cup.ts'
import { target } from './race-matrix.ts'
import assert from 'node:assert/strict'

for(const [road,track] of roads.entries()){
  const results=[]
  for(let driver=0;driver<4;driver++)for(let body=0;body<4;body++){
    const r=new Race(openSetup({road,driver,body,seed:9,prix:true}))
    while(!r.result){
      assert(r.tick<r.limit)
      r.step({steer:target(r,true),boost:r.tick%37===0,item:r.tick%39===0})
      if(!r.result)assert.equal(r.judge.packed.length,0)
    }
    assert.equal(r.lap,2)
    assert.equal(r.road.length,2*track.length)
    assert.equal(r.judge.tickets[2].length,4)
    assert.equal(r.standings.length,4)
    results.push({driver,body,place:r.place,time:r.result.time})
  }
  console.log(JSON.stringify({road:track.name,results}))
}
