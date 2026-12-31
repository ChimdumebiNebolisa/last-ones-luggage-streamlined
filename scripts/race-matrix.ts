import { Race,settleField } from '../src/race/sim.ts'
import { roads } from '../src/race/course.ts'
import { openSetup } from '../src/race/cup.ts'
import { writeFileSync,mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const dir=process.argv[2]||'output/v21/balance'
if(import.meta.main)mkdirSync(dir,{recursive:true})
export function target(r:Race,belt=true){
  const {s,d}=r.player
  const {road}=r
  let x=Math.sign(road.segment(s+16).turn)*3.7
  for(const [a,b,c] of road.belts)if(s>a-23 && s<b+11 && (belt || road.belts.length===1))x=c
  for(const [a,c] of road.jumps)if(s>a-38 && s<a+35)x=c
  if(road.separated(s+15))x=-4.6
  for(const [a,side] of road.bags)if(a>s-3 && a<s+20 && Math.abs(x-side)<1.52)x+=x<side?-1.86:1.86
  for(const [a,b,side] of road.slicks)if(s>a-13 && s<b && x*side>2.45)x=1.72*side
  const dx=x-d-r.player.slip*.2
  return Math.abs(dx)<.45?0:Math.sign(dx)
}
export function trial(road:number,driver:number,body:number,seed:number,mode:number,capture=false){
  const r=new Race(openSetup({road,driver,body,seed}))
  const k=r.player
  let opportunities=0,behind=false
  const trace=[],cuts=[],casts=[]
  while(!r.result){
    if(r.tick===k.ready)opportunities++
    const steer=mode>=5?[0,-1,1][mode-5]:target(r,mode!==4)
    const delay=mode===2?192:mode===1?0:k.driver===1&&!k.draft?95:k.driver===2?64:k.driver===3 && !r.road.segment(k.s).turn?50:0
    const boost=mode!==3 && mode<5 && r.tick>=k.ready+delay && r.tick%6===0
    const item=mode!==3 && mode<5 && (mode===1?r.tick%2===0:r.tick%39===0)
    r.step({steer,boost,item})
    assert(r.tick<r.limit)
    if(r.tick>340 && r.place>=3)behind=true
    if(capture && r.tick%6===0)trace.push([r.tick,k.s,k.d,k.speed,k.height,r.place,r.road.point(k.s,k.d).y])
    for(const f of r.facts){
      if(f.outcome==='packed')cuts.push([r.tick,r.field[f.target].driver])
      if(f.outcome==='special' && !f.source)casts.push(f.tick)
    }
  }
  if(capture)writeFileSync(dir+'/trace-'+[road,driver,body,seed,mode].join('-')+'.json',JSON.stringify({road,driver,body,seed,mode,trace,commands:r.replay.commands}))
  return {road,driver,body,seed,mode,place:r.place,margin:r.result.margin,time:r.result.time,champion:r.field[settleField(r)[0].id].driver,cuts,castTicks:casts,opportunities,behind,...k.stats}
}
if(import.meta.main){
  const idle=[],failures=[]
  const count=Number(process.argv[3]||24)
  for(let road=Number(process.env.FIRST_ROAD||0);road<roads.length;road++){
    const cells=[]
    for(let driver=0;driver<4;driver++)for(let body=0;body<4;body++){
      const rows:ReturnType<typeof trial>[]=[]
      for(let i=0;i<count;i++)for(let mode=0;mode<5;mode++){
        const seed=i<20?9+i:1000+i
        const r=trial(road,driver,body,seed,mode)
        rows.push(r)
      }
      for(let seed=9;seed<=13;seed++)for(let mode=5;mode<=7;mode++){
        const r=trial(road,driver,body,seed,mode)
        idle.push(r)
        if(r.place===1) failures.push(r)
      }
      const wins=Array.from({length:5},(_,i)=>rows.filter(r=>r.mode===i&&r.place===1).length)
      console.log(road,driver,body,wins)
      cells.push({driver,body,wins,rows})
      writeFileSync(dir+'/road-'+road+'.json',JSON.stringify(cells))
    }
    if(!cells.some(c=>c.wins[3]>0))failures.push({road,error:'No steering win'})
    writeFileSync(dir+'/idle.json',JSON.stringify(idle))
    for(let i=0;i<5;i++){
      const r=cells.flatMap(c=>c.rows).find(r=>r.mode===i && r.place===1 && r.behind)??cells.flatMap(c=>c.rows).find(r=>r.mode===i&&r.place===1)
      if(r)trial(road,r.driver,r.body,r.seed,i,true)
    }
  }
  assert.equal(idle.length,1440)
  assert.deepEqual(failures,[])
}
