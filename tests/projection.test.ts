import { expect,it } from 'vitest'
import { Vector3 } from 'three'
import { chase,fit,laneX,LANE,rowZ } from '../src/three/projection.ts'
import { frame,receiver } from '../scripts/formation/presentation.ts'
import { Run, HALF_WIDTH } from '../scripts/formation/core.ts'

it('projects all five centres and both tolerance edges under the portrait crop',()=>{
  const camera=chase(false)
  for(const distance of [145,7,0,-7]) {
    const z=rowZ(105,105-distance)
    const p=(lane:number)=>new Vector3(laneX(lane),0,z).project(camera)
    expect(p(-HALF_WIDTH).x*1.28).toBeGreaterThan(-1)
    expect(p(4+HALF_WIDTH).x*1.28).toBeLessThan(1)
    for(let i=0;i<4;i++) expect(p(i+1).x).toBeGreaterThan(p(i).x)
    expect(p(2).x).toBe(0)
    expect(p(2).y).toBeGreaterThan(-.8)
    expect(p(2).y).toBeLessThan(.5)
  }
  expect(laneX(2+HALF_WIDTH)).toBeCloseTo(LANE*HALF_WIDTH,12)
  expect(rowZ(105,105)).toBe(0)
})

it('switches from forecast to occupation at the half-open interval and expires the award',()=>{
  const run=new Run('A')
  const gate=run.gates[0]
  for(let i=0;i<744+114;i++){
    run.step(0)
    const f=frame(run,false,run.tick-1-(run.ledger.at(-1)?.tick??-100),false)
    if(run.pass===0 && f.sample===103) {
      expect(f.hit?.tier).toBe(1)
      expect(frame(run,false,33,false).hit).toBe(f.hit)
      expect(frame(run,false,34,false).hit).toBeUndefined()
    }
    if(run.pass===1 && !run.rest) {
      const center=receiver(run,gate,1)
      expect(center.owner).toBe(0)
      expect(center.contact).toBe(f.sample>=98 && f.sample<113)
      expect(center.live).toBe(center.contact)
      expect(f.hit).toBeUndefined()
    }
  }
})

it('uses the authored role at both Convergence anchors',()=>{
  const run=new Run('convergence')
  for(const i of [2,5]){
    const gate=run.gates[i]
    expect(gate.pads.map((_,j)=>receiver(run,gate,j).eligible)).toEqual(gate.roles?.map(role=>role===0))
  }
})

it('extends the mobile view without changing lane centres or the contact line',()=>{
  const camera=chase(false)
  const lane=new Vector3(laneX(4),0,0)
  const before=lane.clone().project(camera)
  fit(camera,390*1.28/(844*.66))
  const after=lane.clone().project(camera)
  expect(after.x).toBeCloseTo(before.x,12)
  expect(after.y*844*.66).toBeCloseTo(before.y*390*1.28*9/16,10)
})

it('marks only the remaining pad, and never promises a trio for coincident paths',()=>{
  for (const split of [true,false]) {
    const run = new Run('A')
    while (run.pass<2 || run.rest) run.step(split && run.pass===0 && run.tick<29 ? -1 : 0)
    const gate = run.gates[0]
    const targets = () => gate.pads.filter((_,i)=>receiver(run,gate,i).aim)
    expect(targets()).toEqual(split ? [3] : [])
    while (run.tick<gate.at) run.step(0)
    expect(targets()).toEqual([])
  }
})
