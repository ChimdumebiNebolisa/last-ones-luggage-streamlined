import {drive} from './race-inputs.mjs'
import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {Race} from '../src/race/sim.ts'
import {openSetup} from '../src/race/cup.ts'
import {target} from './race-matrix.ts'
import {pilot} from './race-sweep.ts'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const url=process.argv[2],dir=process.argv[3]||'output/v21/flights'
const browser=await chromium.launch({channel:'chromium'})
mkdirSync(dir,{recursive:true})
const c=await browser.newContext({viewport:{width:1280,height:720}})
const display=await c.newPage(),p=await c.newPage(),d=driver(p)
const errors=[],report=[]
for(const page of [display,p]){
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
}
const shot=(n,page=p)=>page.screenshot({path:dir+'/'+n+'.jpg',quality:88})
function route(road,seed){
  let best
  for(let mode=0;mode<60;mode++){
    const race=new Race(road?openSetup({road,driver:0,body:0,seed}):{})
    const events=[],k=race.player,landmarks=new Map()
    const targets=[[22,83,141,169,433,484],[125,211,249,288,462,489,521,570,698,744,786,864,943,1004],[78,317,450,491,574,614,660,701,911,977,1038]][road]?.slice()
    while(!race.result){
      const t=race.tick
      let cmd=pilot(race,5)
      if(road){
        const steer=target(race,mode%7!==6)
        cmd={steer,boost:t>=k.ready+Math.floor(mode/8)*18&&t%6===0,item:t%(2+mode%8*6)===0}
      }
      if(t>174 && t<290)cmd.rear=true
      race.step(cmd)
      if(targets?.length && k.s>=targets[0])landmarks.set(race.tick,'metre-'+targets.shift())
      for(const e of race.facts)if(e.source===0||e.target===0||e.outcome==='packed')events.push(e)
    }
    if(!best||race.place<best.race.place)best={race,events,landmarks}
    if(race.place===1)break
  }
  return best
}
try{
  await d.clock()
  await display.goto(new URL('?display',url).href)
  await p.goto(url)
  await d.wait('home')
  for(const road of [0,1,2,3,4,5]){
    if(road){await d.click('#garage');await d.click('#road'+road);await d.click('#openRace')}
    else await d.startStandard()
    const seed=+await p.getAttribute('#play','data-seed')
    const {race,events,landmarks}=route(road,seed)
    console.log('Route',race.road.name,seed,race.place)
    const steps=new Map([[0,'grid'],[195,'lookBack'],[227,'rear'],[276,'rear2'],[322,'special']])
    for(const [a,,,end] of race.road.jumps){
      const crossed=s=>track.find(k=>k[1]>=s)?.[0]
      const r=new Race(race.setup),track=[]
      let n=0
      while(!r.result){
        if(r.replay.commands.length && race.replay.commands[n+1]?.[0]===r.tick)n++
        const [,steer,flags]=race.replay.commands[n]
        r.step({steer,boost:!!(flags&1),item:!!(flags&2)})
        track.push([r.tick,r.player.s,r.player.height])
      }
      for(const s of [a-8,a+12,end])if(crossed(s))steps.set(crossed(s),'jump-'+s)
    }
    for(const [i,cut] of events.filter(e=>e.outcome==='packed').entries()){
      if(i<2)for(const dt of [2,17,31,46])steps.set(cut.tick+dt,'cut-'+i+'-'+dt)
    }
    for(const f of events.filter(e=>e.outcome==='fired'||e.outcome==='hit'||e.outcome==='shielded'))steps.set(f.tick+6,f.outcome+'-'+f.item+'-'+f.tick)
    for(const [tick,name] of landmarks)steps.set(tick,name)
    const commands=race.replay.commands
    await p.evaluate(()=>window.pressed=[])
    let end
    for(const [tick,name] of [...steps].sort((a,b)=>a[0]-b[0])){
      if(tick>=race.tick)continue
      end=await drive(p,commands,tick)
      assert.equal(+end.tick,tick)
      if(name==='rear')assert.equal(end.rear,'true')
      await shot(road+'-'+name)
      if(name==='cut-0-17')await shot(road+'-watch',display)
    }
    end=await drive(p,commands,race.tick+1)
    assert.equal(end.state,'result')
    assert.equal(Number(end.finish[0]),race.place)
    assert.equal(+end.tick,race.tick)
    if(!road)assert.equal(race.place,1)
    assert.equal(Number(end.stage),race.judge.stage)
    for(const dt of [70,240,480,1500]){
      await d.jump(dt)
      await shot(road+'-finish-'+dt)
    }
    await shot(road+'-result-display',display)
    if(!road){
      for(const [width,height] of [[360,800],[390,844],[844,390],[1024,576],[1366,768],[1920,1080],[1280,720]]){
        await p.setViewportSize({width,height})
        await d.jump(20)
        await shot('result-'+width)
        for(const id of ['again','next'])assert(await p.locator('#'+id).isVisible())
      }
    }
    report.push({road,seed,end,events,commands})
    await d.click('#again')
    assert.equal(await p.getAttribute('#play','data-seed'),String(seed))
    await d.click('#pause');await d.click('#back')
  }
  assert.deepEqual(errors,[])
}finally{
  writeFileSync(dir+'/runs.json',JSON.stringify({errors,report}))
  await browser.close()
}
