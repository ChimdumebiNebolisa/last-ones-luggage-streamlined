import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {drive} from './race-inputs.mjs'
import {Race,settleField} from '../src/race/sim.ts'
import {pilot} from './race-sweep.ts'
import {ownerKey} from '../src/race/cup.ts'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chromium'})
try{
  const c=await b.newContext({viewport:{width:1280,height:720}})
  const dpy=await c.newPage()
  await dpy.goto(new URL('?display',url).href)
  const p=await c.newPage(),d=driver(p),errors=[]
  const click=id=>d.click('#'+id)
  const photo=id=>p.screenshot({path:dir+'/'+id+'.jpg',quality:95})
  p.on('pageerror',e=>errors.push(e.message))
  const key=ownerKey()+':passport'
  const journal=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key)
  await d.clock()
  await p.goto(url)
  await d.wait('home')
  let initial
  const results=[]
  for(let i=0;i<4;i++){
    await p.evaluate(()=>{document.querySelector('#start').click();document.querySelector('#openRace').click()})
    await d.jump(17);await d.jump(17);await d.jump(17)
    if(i===0 || i===3)await photo('grid-'+i)
    await d.ready()
    const r=new Race()
    while(!r.result)r.step(pilot(r,i===3?5:3))
    settleField(r)
    await p.evaluate(()=>window.pressed=[])
    const st=await drive(p,r.replay.commands,r.tick+1)
    assert.equal(st.state,'result')
    assert.equal(+st.tick,r.tick)
    assert.equal(+st.finish[0],r.place)
    await d.jump(2120)
    const h=await journal()
    const last=h.trips.at(-1)
    assert.equal(h.trips.length,i+1)
    for(const row of r.standings)assert.equal(last.rivals[r.field[row.id].driver],row.place)
    results.push({tick:r.tick,order:last.rivals,by:last.by,used:last.used})
    if(i===0)initial=results[0]
    if(i===1 || i===2)assert.deepEqual(results[i],initial)
    if(i===3){
      assert.equal(last.place,1)
      await photo('rematch')
    }
    await p.reload()
    await d.wait('home')
  }
  await click('passport')
  await p.waitForSelector('#profile .newStamp')
  const labels=await p.innerText('#profile')
  assert.match(labels,/Return Ticket/)
  assert.match(labels,/1 wins, 3 losses, 0 draws/)
  assert.equal(await p.locator('#profile .seal').count(),24)
  const art=await p.locator('#profile .seal path').evaluateAll(es=>es.map(e=>e.getAttribute('d')))
  assert.equal(new Set(art).size,24)
  const fresh=await p.locator('#profile .newStamp b').allTextContents()
  assert(fresh.includes('Return Ticket'))
  await p.getByRole('button',{name:/New stamp/}).evaluate(b=>b.click())
  await p.waitForTimeout(360)
  await photo('stamps')
  await click('closeProfile')
  await p.reload()
  await d.wait('home')
  await click('passport')
  assert.equal(await p.locator('#profile .newStamp').count(),0)
  await click('closeProfile')
  await click('start')
  await p.evaluate(()=>{for(let i=0;i<410 && document.querySelector('main').dataset.state==='play';i++)advanceTime(190)})
  await click('handoff')
  await click('passport')
  assert.equal(await p.locator('#profile .stamped').count(),0)
  assert.doesNotMatch(await p.innerText('#profile'),/3 losses/)
  await dpy.getByText('Next player').waitFor()
  assert.doesNotMatch(await dpy.innerText('body'),/Return Ticket|losses|Passport/i)
  assert.equal((await journal()).trips.length,5)
  await photo('handoff')
  assert.deepEqual(errors,[])
  writeFileSync(dir+'/summary.json',JSON.stringify({results,fresh,errors},null,2))
  console.log('Three identical eliminations, one comeback, 24 drawings, one stamp delivery, reload, handoff and display passed',fresh)
}finally{await b.close()}
