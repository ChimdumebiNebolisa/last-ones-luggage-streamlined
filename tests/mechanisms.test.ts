import { it, expect } from 'vitest'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { aperture, end, move, Run, start, visible } from '../src/core.ts'
import { move as formationMove } from '../scripts/formation/core.ts'
import { LEVELS } from '../src/courses.ts'
import { demonstration, frame, HULL, receiver } from '../src/presentation.ts'
import { chase, fit, laneX, rowZ } from '../src/three/projection.ts'
import { canvasHull, section } from '../src/track.ts'
import { fly, inputs, routes } from '../scripts/relay.ts'

it('replays only recorded samples and never mutates the demo or double pays',()=>{
  const run=demonstration()
  expect(run.done).toBe(true)
  const before=JSON.stringify(run)
  for(let t=0;t<run.duration;t++) {
    const view=frame(run,false,t,false,true)
    for(const [i,path] of view.paths.entries())assert.equal(path,run.tracks[[2,0,1][i]].positions)
    const gate=run.course.flights[1][0]
    const event=run.ledger[0]
    const power=receiver(run,gate,t)!.opening
    assert.equal(power,Math.min(1,Math.max(0,(t-event.tick)/24)))
    run.step(1)
  }
  expect(JSON.stringify(run)).toBe(before)
})

it('rejects each missing or late prerequisite, including either echo at every exit',()=>{
  for(const level of LEVELS){
    const steer=inputs(level,routes(level)[0].choices)
    for(const pass of [1,2]){
      const good=fly(new Run(level.id),steer,pass)
      for(const row of level.flights[pass]) for(const id of row.requires??[]){
        const role='AOP'.indexOf(id[0])
        const track=good.tracks[role]
        for(const missing of [false,true]){
          good.retry(pass)
          good.tracks[role]={...track,events:missing ? track.events.filter(e=>e.id!==id) :
            track.events.map(e=>e.id===id?{...e,tick:start(row)-23}:e)}
          assert(good.power(row,start(row))<1)
          fly(good,steer,pass+1)
          assert(good.failed && !good.done,level.name+' '+id+' -> '+row.id)
          assert(!good.ledger.some(e=>e.id===row.id))
          good.tracks[role]=track
        }
      }
    }
  }
})

it('requires both strips for every tick, including the last',()=>{
  for(const level of LEVELS.slice(20)){
    const steer=inputs(level,routes(level)[0].choices)
    for(const row of level.flights[1].filter(t=>t.kind==='sync')){
      for(const tick of [start(row),row.tick,end(row)]){
        const run=fly(new Run(level.id),steer,1)
        const first=run.tracks[0]
        const positions=first.positions.slice()
        positions[tick]=positions[tick]>2 ? 0 : 4
        run.tracks[0]={...first,positions}
        fly(run,steer)
        assert.equal(run.failed?.id,row.id)
        assert.equal(run.tick,tick+1)
      }
    }
  }
})

it('cannot latch on a short contact, use a future fork or reuse the rejected take',()=>{
  const run=new Run('academy')
  const row=run.gates[0]
  expect(aperture(run.gates[1],run.choices,0)).toBeUndefined()
  for(let i=0;i<start(row)+5;i++)run.step(i<30?-1:0)
  expect(run.dwell).toBe(5)
  expect(run.choices).toEqual({})
  run.step(0)
  expect(run.choices.a).toBe('L')
  expect(run.ledger[0].tick).toBe(start(row)+5)
  for(let t=0;t<200;t++)run.step(0)
  expect(run.failed?.id).toBe('A2')
  const elapsed=run.elapsed
  run.step(1)
  expect(run.elapsed).toBe(elapsed)
  run.retry()
  expect(run.choices).toEqual({})
  expect(run.score).toBe(0)
  expect(run.path).toEqual([])
  const right=inputs(LEVELS[0],{a:'R'})
  fly(run,right)
  expect(run.choices.a).toBe('R')
  expect(run.score).toBe(1800)
})

it('checks the entire sweep and tunnel, projects the craft clearance once and keeps the final sample visible',()=>{
  let moving=0, extended=0
  for(const level of LEVELS){
    const {choices}=routes(level)[0]
    for(const [pass,leg] of level.flights.entries())for(const row of leg){
      if(end(row)>row.tick+22)extended++
      if(!row.toX && !(level.id==='A' && row.id==='P2'))continue
      const changes=inputs(level,choices)
      const halfway=Math.floor((start(row)+end(row))/2)
      changes[pass]=changes[pass].filter(([t])=>t<halfway)
      changes[pass].push([halfway,row.toX?0:-1])
      const run=fly(new Run(level.id),changes)
      if(row.toX) moving++
      assert.equal(run.failed?.id,row.id)
      for(const t of [start(row),halfway,end(row)]){
        assert(visible(row,t))
        const a=aperture(row,choices,t)!
        const f=receiver(run,row,t)!
        assert.equal(f.center,a.x+(a.to-a.x)*(t-start(row))/(row.span!-1))
        assert.equal(rowZ(t,t),0)
        for(const span of [134,166]) {
          const cut=section(f,t,span,1)
          assert.equal(cut.at,1)
          for(const side of [-1,1])assert(Math.abs(f.center*span+side*cut.gap-((f.center+side*f.r)*span+side*canvasHull))<1e-9)
          assert(Number.isFinite(cut.rear) && cut.rear>0)
        }
        for(const aspect of [16/9,390*1.28/(844*.66)])for(const replay of [false,true]){
          const camera=chase(false)
          if(replay){ camera.position.set(0,13.5,25.5);camera.rotation.x=-.331;camera.updateMatrixWorld() }
          fit(camera,aspect)
          for(const s of [-1,1]){
            const edge=laneX(a.center)+s*(4*a.r+HULL)
            const wing=laneX(a.center+s*a.r)+s*HULL
            const project=(x:number)=>new Vector3(x,.65,0).project(camera).x
            assert(Math.abs(project(edge)-project(wing))<1e-10)
          }
        }
      }
      assert(visible(row,end(row)+22) && !visible(row,end(row)+23))
    }
  }
  expect([moving,extended]).toEqual([28,31])
})

it('keeps the original acceleration, limits and braking from the first sample',()=>{
  for(const x of [0,.01,1.97,3.99,4])for(const v of [-.035,0,.035])for(const input of [-1,0,1]){
    assert.deepEqual(move(x,v,input),formationMove(x,v,input))
  }
  const run=new Run('academy')
  run.step(-1)
  assert.equal(run.path[0],formationMove(2,0,-1).x)
  assert.equal(run.tracks[0].inputs[0],-1)
})
