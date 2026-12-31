import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {Race} from '../src/race/sim.ts'
import {openSetup} from '../src/race/cup.ts'
import {target} from './race-matrix.ts'
import {drive} from './race-inputs.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const [,,url,dir]=process.argv
const tier=new URL(url).searchParams.get('graphics')
const browser=await chromium.launch({channel:'chromium'})
mkdirSync(dir,{recursive:true})
const p=await browser.newPage({viewport:{width:1280,height:720}}),d=driver(p)
const errors=[],runs=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const click=id=>d.click('#'+id)
try{
  await d.clock()
  await p.goto(url)
  await d.wait('home')
  await d.renderer(tier)
  for(let road=0;road<6;road++)for(let i=0;i<16;i++){
    const pilot=i>>2,body=i%4
    await click('garage')
    await click('pilot'+pilot)
    await click('body'+body)
    await click('road'+road)
    await click('openRace')
    assert.equal(await d.current(),'play')
    const seed=Number(await p.getAttribute('#play','data-seed'))
    const r=new Race(openSetup({road,driver:pilot,body,seed}))
    while(!r.result){
      const t=r.tick
      r.step({steer:target(r),boost:t%6===0 && t>=r.player.ready,item:t%39===0,rear:t>=185&&t<230})
    }
    await p.evaluate(()=>window.pressed=[])
    const commands=r.replay.commands
    const view=await drive(p,commands,211)
    assert.equal(view.rear,'true')
    assert.equal(view.road,r.road.name)
    assert.equal(+view.driver,pilot)
    assert.equal(+view.body,body)
    if(i%5===0)await p.screenshot({path:dir+'/'+road+'-'+i+'-mirror.jpg',quality:94})
    await drive(p,commands,491)
    if(i%5===0)await p.screenshot({path:dir+'/'+road+'-'+i+'-front.jpg',quality:94})
    const end=await drive(p,commands,r.tick+1)
    console.log(tier,road,pilot,body,seed,end.finish,r.place,r.tick,end.tick)
    assert.equal(end.state,'result')
    assert.equal(+end.tick,r.tick)
    assert.equal(+end.finish[0],r.place)
    assert.equal(await p.getAttribute('main','data-renderer'),tier)
    assert.equal(await p.locator('canvas').count(),1)
    runs.push({road,pilot,body,seed,view,end,commands,resources:await p.locator('canvas').getAttribute('data-resources')})
    writeFileSync(dir+'/grid.json',JSON.stringify({runs,errors,tier}))
    await click('next')
    await d.wait('home')
  }
  assert.equal(runs.length,96)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
