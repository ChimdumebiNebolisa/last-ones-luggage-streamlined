import * as T from 'three'
import {describe,it,expect} from 'vitest'
import {buggy,standingPilot} from '../src/race/art.ts'
import {icon,specialIconId} from '../src/race/icons.ts'
import {boardingApproach,gateOpening,gearExtension,medallists,paradePosition} from '../src/race/staging.ts'
import {Race,roster} from '../src/race/sim.ts'
import {pilot} from '../scripts/race-sweep.ts'

describe('race presentation cues',()=>{
  it('shows only medal places and keeps tied finishers on the same tier',()=>{
    const order=[{id:0,place:1},{id:2,place:2},{id:3,place:2},{id:1,place:4}]
    expect(medallists(order)).toEqual(order.slice(0,3))
    expect(medallists([{id:1,place:3},{id:2,place:3}])).toHaveLength(2)
    expect(order).toHaveLength(4)
  })
  it('centers the Grand Prix parade for a full field or a two-driver title sprint',()=>{
    for(const count of [2,3,4]){
      const lanes=Array.from({length:count},(_,slot)=>paradePosition(280,slot,count,.8)[1])
      expect(lanes.reduce((sum,lane)=>sum+lane,0)).toBeCloseTo(0)
      expect(lanes[1]-lanes[0]).toBeCloseTo(2.65)
      expect(paradePosition(280,0,count,0)[0]).toBeLessThan(280)
      expect(paradePosition(280,0,count,1.62)[0]).toBeGreaterThan(280)
    }
  })
  it('opens the final boarding gate for the approaching field, with no pre-opening at lap one',()=>{
    for(const prix of [false,true]){
      const race=new Race({prix}),[player,leader]=race.field
      const finish=race.road.length
      const move=(s:number)=>{leader.s=leader.prev=s}
      player.s=player.prev=finish-180
      if(prix){
        move(race.setup.road.length)
        expect(gateOpening(race,1,false)).toBe(0)
      }
      move(finish-boardingApproach-.1)
      expect(gateOpening(race,1,false)).toBe(0)
      move(finish-boardingApproach+14)
      const partly=gateOpening(race,1,false)
      expect(partly).toBeGreaterThan(0)
      expect(partly).toBeLessThan(1)
      expect(gateOpening(race,1,true)).toBe(1)
      move(finish-52)
      expect(gateOpening(race,1,false)).toBe(1)
      leader.active=false
      expect(gateOpening(race,1,false)).toBe(0)
      move(finish)
      expect(gateOpening(race,1,false)).toBe(1)
    }
  })
  it('deploys each bot’s own gear when it casts and retracts gear without extending the effect',()=>{
    const race=new Race({seed:10}),seen=new Set<number>()
    while(!race.result){
      const tick=race.tick
      race.step(pilot(race,5))
      for(const f of race.facts)if(f.outcome==='special' && f.source!==0){
        const bot=race.field[f.source],end=tick+roster[bot.driver].ticks
        expect(bot.effect).toBe(bot.driver)
        expect(bot.timer).toBe(roster[bot.driver].ticks)
        expect(gearExtension(bot,tick+13,false)).toBe(1)
        expect(gearExtension(bot,end+8,false)).toBeGreaterThan(0)
        expect(gearExtension(bot,end+17,false)).toBe(0)
        seen.add(bot.id)
      }
    }
    const rivals=race.field.filter(k=>k.bot)
    expect(rivals.every(k=>k.stats.used>0 && seen.has(k.id))).toBe(true)
  })
})

describe('standalone character and vehicle art',()=>{
  it('builds four complete freestanding mascots with separate arm poses',()=>{
    for(let id=0;id<4;id++){
      const model=standingPilot(id),bounds=new T.Box3().setFromObject(model.group)
      expect(model.group.children.length).toBe(4)
      expect(model.head.parent).toBe(model.group)
      expect(model.arms).toHaveLength(2)
      expect(model.arms.every(a=>a.parent===model.group)).toBe(true)
      // Character meshes include a body, head and both arms, not a vehicle chassis.
      expect(bounds.min.y).toBeGreaterThan(-.15)
      expect(bounds.max.y-bounds.min.y).toBeGreaterThan(1.8)
      expect(bounds.max.z-bounds.min.z).toBeLessThan(1.65)
    }
  })
  it('can hide the driver and grips while retaining the empty car and wheel',()=>{
    const car=buggy(0,new T.Texture())
    expect(car.rider.parent).toBe(car.body)
    expect(car.grip.parent).toBe(car.steering)
    car.rider.visible=false;car.grip.visible=false
    expect(car.steering.visible).toBe(true)
    expect(car.body.visible).toBe(true)
    expect(car.wheels).toHaveLength(4)
  })
  it('has ten distinct pickup silhouettes and preserves separate specials',()=>{
    const pickups=Array.from({length:10},(_,i)=>icon(i+1))
    const specials=Array.from({length:4},(_,i)=>icon(specialIconId(i)))
    expect(new Set([...pickups,...specials]).size).toBe(14)
    expect(pickups.every(s=>s.includes('<svg') && !s.includes('undefined'))).toBe(true)
    expect(icon(11)).toBe(icon(0))
  })
})
