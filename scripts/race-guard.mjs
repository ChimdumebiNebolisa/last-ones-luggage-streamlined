import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:'chromium'})
const url=process.argv[2]||'http://127.0.0.1:4174/'
const context=await browser.newContext({reducedMotion:'reduce'})
const errors=[]
context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
try{
  const page=await context.newPage(),d=driver(page)
  await d.clock()
  const legacy=new URL('?graphics=legacy',url).href
  await page.goto(legacy)
  await d.wait('home')
  await page.evaluate(async()=>{
    const key='youx3:gate-expectations:9:v2'
    localStorage.setItem(key,JSON.stringify([{time:49,id:'old',name:'LOG'}]))
    sessionStorage.setItem(key+':session','48')
    await new Promise((done,fail)=>{
      const req=indexedDB.open(key,1)
      req.onerror=fail
      req.onupgradeneeded=()=>req.result.createObjectStore('times')
      req.onsuccess=()=>{
        const db=req.result,tx=db.transaction('times','readwrite')
        tx.objectStore('times').put([{time:48,id:'old',name:'DB2'}],key)
        tx.oncomplete=()=>{db.close();done()}
      }
    })
  })
  await d.click('#rankings')
  assert.equal(await page.locator('#oldRows').count(),0)
  await d.click('#closeBoard')
  await d.click('#start')
  await page.evaluate(()=>{const start=document.querySelector('#openRace');start.click();start.click()})
  assert.equal(await d.current(),'grid')
  await page.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
    delete document.hidden
  })
  assert.equal(await d.current(),'paused')
  await d.click('#retry')
  await page.keyboard.down('ArrowRight')
  await page.keyboard.down('c')
  await d.jump(45)
  assert.equal(await page.getAttribute('#play','data-rear'),'true')
  await page.evaluate(()=>window.dispatchEvent(new Event('gamepaddisconnected')))
  await d.jump(20)
  assert.equal(await page.getAttribute('#play','data-rear'),'false')
  assert.equal(await page.getAttribute('#play','data-command'),'0')
  await page.keyboard.up('ArrowRight');await page.keyboard.up('c')
  await page.keyboard.press('p');await d.click('#back')
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('youx3:gate-expectations:9:v2:session')),'48')
  await page.close()
  console.log('Read-only database, prior session, interrupted preparation, double start and disconnect passed')
  const display=await context.newPage()
  await display.goto(new URL('?display',url).href)
  await display.waitForSelector('#log')
  await display.evaluate(()=>{
    const b=new BroadcastChannel('barely:race:display:v5')
    const m={state:'play',source:1,drivers:[0,1,2,3],session:3,seq:4,stage:0,qualified:0,
      field:[0,1,2,3].map(id=>({id,s:100-id,effect:''})),packed:[],rows:[],at:Date.now(),gap:'Live',elapsed:4,course:'Carousel 6',ranked:false,
      batch:[{source:0,target:1,outcome:'hit',item:3},{source:0,target:2,outcome:'assisted',item:5}]}
    b.postMessage(m)
    b.postMessage({...m,seq:3,course:'Reordered'})
    b.postMessage({...m,session:1,seq:9,course:'Stale'})
    b.postMessage({...m,source:2,session:5,at:Date.now()-5000,course:'Expired'})
    b.close()
  })
  await display.waitForFunction(()=>document.querySelector('#log').textContent.includes('assisted'))
  await display.waitForTimeout(250)
  assert.equal(await display.textContent('h1'),'Carousel 6')
  assert.match(await display.textContent('#log'),/Baggage Barrage/)
  await display.waitForFunction(()=>document.querySelector('p').textContent.includes('Waiting'))
  await display.close()
  console.log('Ordered batches, disconnected sender and expired messages passed')

  for(const mode of ['denied','blank','missing','cancel']){
    const p=await context.newPage()
    const d=driver(p)
    await d.clock()
    await p.addInitScript(mode=>{
      if(mode==='denied'){
        const orig=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(kind,...args){return kind==='webgl2'?null:orig.call(this,kind,...args)}
      }
      if(mode==='blank')WebGL2RenderingContext.prototype.readPixels=function(){}
    },mode)
    let blocked=0
    if(mode==='missing')await p.route('**/mayday*.svg*',r=>{blocked++;return r.abort()})
    await p.goto(mode==='cancel'?legacy:new URL('?graphics=balanced',url).href)
    await d.wait('home')
    if(mode==='cancel'){
      await d.click('#settings')
      await p.evaluate(()=>{
        const g=document.querySelector('#graphics')
        for(const tier of ['balanced','high','legacy']){
          g.value=tier;g.dispatchEvent(new Event('change'))
        }
      })
      await d.renderer('legacy')
      await d.click('#closeOptions')
    }
    if(mode==='missing')assert(blocked>0,'The panorama request was never intercepted')
    assert.equal(await p.getAttribute('main','data-renderer'),'legacy')
    assert.equal(await p.locator('canvas').count(),1)
    await d.startStandard()
    await d.jump(120)
    assert.equal(await p.getAttribute('#play','data-tick'),'7')
    await p.close()
    console.log(mode,'recovery passed')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
