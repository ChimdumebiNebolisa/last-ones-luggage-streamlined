import { begin,rank,verify,type Attempt } from '../src/race/ranking.ts'
import { newCup,openSetup,settle,nextStop,ticket,schedules,totals,checkpoint,loadCup,recover } from '../src/race/cup.ts'
import { Race } from '../src/race/sim.ts'
import { target } from './race-matrix.ts'
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'

const log=[]
for(const [kind,schedule] of schedules.entries()){
  let tiebreak=false
  for(let sample=0;sample<16;sample++){
    const driver=sample%4,body=sample>>2,board=kind+7
    const c=newCup(driver,body,schedule.map(()=>9),kind)
    let a:Attempt=begin(board,driver,body)
    const rounds=[]
    do{
      const start=ticket(c),r=new Race(openSetup(start))
      assert.equal(a.round,c.stop)
      assert.equal(a.sprint,c.sprint)
      assert.equal(schedule[a.round],start.road)
      if(a.sprint)tiebreak=true
      while(!r.result){
        r.step({steer:target(r),boost:r.tick%6===0,item:r.tick%39===0})
        if(r.tick===360){
          checkpoint(c,r,false)
          const saved=loadCup(kind)!
          assert(saved)
          const restored=recover(saved)
          assert.equal(restored.tick,r.tick)
          assert.deepEqual(restored.field,r.field)
          assert.deepEqual(restored.history,r.history)
        }
      }
      const before=structuredClone(a)
      const outcome=verify(a,r.tick,r.replay.commands,r.tick/60+2.5)
      assert.deepEqual(a,before)
      if(!sample && !c.stop){
        const prove=(state:Attempt,commands:number[][])=>verify(state,r.tick,commands,r.tick/60+2.5)
        assert.throws(()=>prove({...a,version:'past'},r.replay.commands))
        assert.throws(()=>prove(a,r.replay.commands.slice(1)))
        assert.throws(()=>prove(a,[...r.replay.commands].reverse()))
        assert.throws(()=>prove(a,[r.replay.commands[0],...r.replay.commands]))
        assert.throws(()=>prove({...a,round:schedule.length},r.replay.commands))
      }
      rounds.push({round:a.round,sprint:a.sprint,track:r.road.name,tick:r.tick,commands:r.replay.commands.length,place:r.place,outcome})
      settle(c,r,null)
      if(outcome.next){
        assert.equal(c.winner,undefined)
        a=outcome.next
        nextStop(c)
        assert.deepEqual(a.leaders,c.leaders)
        assert.equal(a.points[driver],totals(c).find(v=>v.driver===driver)!.points)
      }else{
        assert.notEqual(c.winner,undefined)
        const points=totals(c).find(v=>v.driver===driver)!
        const time=c.rounds.reduce((n,v)=>n+(v.place===1?v.time:0),0)
        assert.deepEqual(outcome.score,{board,driver,body,time,wins:points.wins,points:points.points})
      }
      assert(rounds.length<schedule.length+12)
    }while(c.winner===undefined)
    log.push({board,driver,body,winner:c.winner,rounds})
  }
  console.log(kind+7,'16 complete events, title sprint',tiebreak)
}
const scores=Array.from({length:63},(_,i)=>({uid:String(i),name:'SAMEPRINT009',board:0,driver:0,body:0,time:50+Math.floor(i/2),points:10,wins:1}))
const board=rank(scores,0)
assert.deepEqual(board.slice(-3).map(r=>r.place),[61,61,63])
assert.equal(rank([],0).length,0)
writeFileSync(process.argv[2],JSON.stringify(log))
console.log('Settled, restored and verified',log.reduce((n,x)=>n+x.rounds.length,0),'rounds. Duplicate display names and tied ranks passed.')
