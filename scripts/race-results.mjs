import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {drive} from './race-inputs.mjs'
import {Race} from '../src/race/sim.ts'
import {ownerKey,openSetup,schedules} from '../src/race/cup.ts'
import {roads} from '../src/race/course.ts'
import {target} from './race-matrix.ts'
import {pilot} from './race-sweep.ts'
import { resultAt } from '../src/race/staging.ts'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
try{
  const context=await browser.newContext({viewport:{width:1280,height:720}})
  const p=await context.newPage(),d=driver(p),errors=[]
  const click=id=>d.click('#'+id)
  const photo=id=>p.screenshot({path:dir+'/'+id+'.jpg',quality:95})
  let booth
  const cup=kind=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),booth+':'+kind)
  const grid=()=>p.locator('#play').evaluate(el=>[el.dataset.seed,el.dataset.road,el.dataset.driver,el.dataset.body])
  const complete=async (r,delay=resultAt*1000+35)=>{
    await p.evaluate(()=>window.pressed=[])
    const state=await drive(p,r.replay.commands,r.tick+1)
    assert.equal(state.state,'result')
    assert.equal(+state.tick,r.tick)
    assert.equal(+state.finish[0],r.place)
    await d.jump(delay)
    return state
  }
  p.on('pageerror',e=>errors.push(e.message))
  await d.clock()
  await p.addInitScript(()=>{Math.random=()=>.2})
  await p.goto(url)
  await d.wait('home')
  await click('start')
  const first=await grid()
  const win=new Race()
  while(!win.result)win.step(pilot(win,5))
  assert.equal(win.place,1)
  await complete(win)
  await photo('first')
  const result=await p.innerText('#result')
  console.log(result)
  assert.equal(await p.locator('#breakdown').count(),0)
  assert.equal(result.split(win.result.time.toFixed(3)).length,2,'Repeated winning time')
  assert.match(result,/New session best/i)
  await click('again')
  assert.deepEqual(await grid(),first)
  await complete(win,420)
  await click('skipScene')
  assert.doesNotMatch(await p.innerText('#result'),/New session best/i)
  await click('next')
  assert.equal(await d.current(),'home')
  await click('garage')
  await click('road2')
  await click('openRace')
  const open=await grid()
  await p.evaluate(()=>{for(let i=0;i<550 && document.querySelector('main').dataset.state==='play';i++)advanceTime(200)})
  await click('skipScene')
  await click('again')
  assert.deepEqual(await grid(),open)
  await click('pause');await click('back')
  for(const kind of [0,1,2]){
    await click('campaign');await click('series'+kind);await click('openRace')
    const lineup=await grid(),road=schedules[kind][0]
    const setup=openSetup({road,driver:0,body:0,seed:+lineup[0],prix:kind===2})
    const rail=new Race(setup)
    while(!rail.result)rail.step({steer:-1,boost:false})
    assert.equal(rail.place,4)
    await complete(rail,350)
    assert(await p.isVisible('#quickContinue'))
    assert.equal(await p.textContent('#quickContinue'),await p.textContent('#continueCup'))
    await click('skipScene')
    booth=await p.evaluate(prefix=>Object.keys(localStorage).find(k=>k.startsWith(prefix) && k.endsWith(':0'))?.slice(0,-2),ownerKey().slice(0,-5)+'booth-')
    assert(booth)
    const before=await cup(kind)
    assert.equal(before.rounds.length,1)
    assert.equal(before.rounds[0].order.find(o=>o.id===0).points,2)
    await photo('scored-'+kind)
    assert(await p.isVisible('#continueCup.primary'))
    assert.equal(await p.textContent('#again'),'Practice track')
    await click('again')
    assert.deepEqual(await grid(),lineup)
    let practice
    for(const period of [39,6,12,15,24,33,9,18,27,21,30]){
      practice=new Race(setup)
      while(!practice.result)practice.step({steer:target(practice),boost:practice.tick>=practice.player.ready && practice.tick%6===0,item:practice.tick%period===0})
      if(practice.place===1)break
    }
    if(!kind)assert.equal(practice.place,1)
    await complete(practice)
    assert.match(await p.innerText('#best'),/Official scores unchanged/)
    assert.deepEqual(await cup(kind),before)
    await photo('practice-'+kind)
    await click('continueCup')
    assert.equal((await grid())[1],roads[schedules[kind][1]].name)
    await click('pause')
    assert.deepEqual((await cup(kind)).rounds,before.rounds)
    await click('back')
    await p.reload()
    await d.wait('home')
    await click('campaign');await click('series'+kind)
    assert(await p.isVisible('#resumeCup'),'Guest save inaccessible after reload')
    const prior=await cup(kind)
    p.once('dialog',dialog=>dialog.dismiss())
    await click('openRace')
    assert.deepEqual(await cup(kind),prior)
    assert.equal(await d.current(),'desk')
    p.once('dialog',dialog=>dialog.accept())
    await click('openRace')
    const fresh=await cup(kind)
    assert.notEqual(fresh.id,prior.id)
    assert.equal(fresh.stop,0)
    assert.deepEqual(fresh.rounds,[])
    const old=await p.evaluate(key=>JSON.parse(localStorage.getItem(key)),booth+':'+kind+':'+prior.id)
    assert.deepEqual(old,prior)
    writeFileSync(dir+'/practice-'+kind+'.json',JSON.stringify({lineup,official:before.rounds[0],practice:practice.result,prior:prior.stop,restart:fresh.stop}))
    await click('pause');await click('back')
    console.log('Series',kind,'seed',lineup[0],'4th -> practice',practice.place,'kept 2 points, next stop, cancel and archive passed')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
