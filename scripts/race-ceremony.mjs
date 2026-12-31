import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {drive} from './race-inputs.mjs'
import {pilot} from './race-sweep.ts'
import {Race} from '../src/race/sim.ts'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chromium'})
const p=await b.newPage({viewport:{width:1280,height:720}}),d=driver(p)
const errors=[],places=new Set()
p.on('pageerror',e=>errors.push(e.message))
const shot=id=>p.screenshot({path:dir+'/'+id+'.jpg',quality:94})
try{
  await d.clock()
  await p.goto(url)
  await d.wait('home')
  for(const mode of [5,3,6,7,0,8]){
    const r=new Race()
    while(!r.result)r.step(pilot(r,mode))
    if(places.has(r.place))continue
    places.add(r.place)
    await d.startStandard()
    await p.evaluate(()=>window.pressed=[])
    const end=await drive(p,r.replay.commands,r.tick+1)
    assert.equal(end.state,'result')
    assert.equal(+end.finish[0],r.place)
    const order=await p.locator('#podium li').evaluateAll(rows=>rows.map(e=>e.value))
    assert.deepEqual(order,[1,2,3,4])
    assert(await p.isVisible('#skipScene') && await p.isVisible('#handoff'))
    for(const dt of [120,490,520,525]){
      await d.jump(dt)
      await shot(r.place+'-'+dt)
    }
    await d.click('#skipScene')
    await shot(r.place+'-result')
    assert.equal(await p.locator('#breakdown').count(),0)
    assert.equal((await p.innerText('#result')).split(r.result.time.toFixed(3)).length,2)
    assert.match(await p.textContent('#stats'),/clean pass.*hit.*taken/)
    assert.equal(await p.textContent('#finish'),end.finish)
    for(const [width,height] of [[390,844],[844,390],[1280,720]]){
      await p.setViewportSize({width,height})
      await d.jump(30)
      await shot(r.place+'-result-'+width)
      assert(await p.isVisible('#next'))
    }
    console.log(mode,r.place,r.tick,end.finish,order)
    await d.click('#next')
  }
  assert.equal(places.size,4)
  assert.deepEqual(errors,[])
}finally{await b.close()}
