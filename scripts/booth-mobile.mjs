import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright'
import { driver } from './flight-driver.mjs'

const origin=new URL(process.argv[2]??'http://127.0.0.1:4173/')
const base=new URL('?graphics=legacy',origin)
const out='output/final-polish'
await mkdir(out,{recursive:true})
const browser=await chromium.launch()
const phone=await browser.newContext({viewport:{width:844,height:390},screen:{width:844,height:390},
  isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce',serviceWorkers:'block'})
const offOrigin=[]
await phone.route('**/*',route=>{
  if(new URL(route.request().url()).origin===origin.origin)return route.continue()
  offOrigin.push(route.request().url())
  return route.abort()
})
await phone.addInitScript(()=>{
  window.permissionCalls=0
  window.permissionResult='denied'
  window.angle=90
  Object.defineProperty(screen.orientation,'angle',{get:()=>window.angle})
  window.savedOrientation=window.DeviceOrientationEvent
  window.DeviceOrientationEvent.requestPermission=async()=>{
    window.permissionCalls++
    return window.permissionResult
  }
})
const page=await phone.newPage()
const errors=[]
page.on('pageerror',error=>errors.push(error.message))
const d=driver(page),cdp=await phone.newCDPSession(page),field=page.locator('#play')
const point=async(selector,id)=>{
  const r=await page.locator(selector).boundingBox()
  return {x:r.x+r.width/2,y:r.y+r.height/2,id}
}
const dispatch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
const sample=async(value)=>{
  await d.jump(1000/60+.001)
  const actual=Number(await field.getAttribute('data-command'))
  if(typeof value==='number')assert.equal(actual,value)
  else assert.ok(value(actual),'Unexpected steer command: '+actual)
}
const until=async(tick)=>page.evaluate(tick=>{
  const el=document.getElementById('play')
  while(Number(el.dataset.tick)<tick && document.querySelector('main').dataset.state==='play')window.advanceTime(1000/60+.001)
},tick)
const openSettings=async()=>{
  await page.locator('#settings').tap()
  if(!await page.locator('#mobileControls').getAttribute('open').then(a=>a!==null))await page.locator('#mobileControls summary').tap()
}
const closeSettings=()=>page.locator('#closeOptions').tap()
const orientation=(beta,gamma=0)=>page.evaluate(([beta,gamma])=>
  dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta,gamma})),[beta,gamma])
const start=async()=>{
  await page.locator('#quickRace').tap()
  await page.evaluate(()=>{for(let i=0;i<10;i++)window.advanceTime(100)})
  const lights=page.locator('#lights'),cue=page.locator('#danger')
  assert.equal(await lights.textContent(),'Ready')
  assert.match(await cue.textContent(),/Hold either side to steer/)
  const tip=await cue.boundingBox(),signal=await lights.boundingBox()
  assert.ok(tip && signal && tip.y+tip.height<=signal.y,'Steering tip must clear the starting lights')
  const marker=await page.locator('#you').boundingBox()
  assert.ok(marker && signal.y+signal.height<=marker.y,'Starting lights must clear the player marker')
  assert.ok(Math.abs(marker.x+marker.width/2-page.viewportSize().width/2)<1,'Canvas centers the player kart')
  await d.ready()
  await d.wait('play')
}
try{
  await page.goto(base.href)
  await d.wait('home')
  await d.clock(true)
  await openSettings()
  assert.equal(await page.locator('#mobileSteering').inputValue(),'touch')
  assert.equal(await page.locator('#tiltSensitivity').inputValue(),'normal')
  assert.equal(await page.evaluate(()=>window.permissionCalls),0)
  await closeSettings()
  await start()
  assert.equal(await field.getAttribute('data-road'),'Gate Expectations')
  assert.equal(await field.getAttribute('data-driver'),'0')
  assert.equal(await field.getAttribute('data-body'),'0')
  assert.match(await page.locator('#danger').textContent(),/Auto-accelerates/)
  const left={x:160,y:210,id:0},right={x:680,y:210,id:1}
  const item=await point('#item',2),special=await point('#special',3),rear=await point('#mirror',4),pause=await point('#pause',5)
  const width=await page.evaluate(()=>innerWidth)
  assert.ok(item.x<width/4 && special.x>width*3/4,'Landscape actions should be on opposite sides')
  for(const id of ['item','special','mirror','pause']){
    const r=await page.locator('#'+id).boundingBox()
    assert.ok(r.width>=44 && r.height>=44 && r.x>=0 && r.y>=0 && r.x+r.width<=width && r.y+r.height<=390)
  }
  await page.screenshot({path:out+'/landscape-touch.png'})
  await dispatch('touchStart',left)
  await sample(-1)
  await dispatch('touchStart',left,right)
  await sample(0)
  await dispatch('touchCancel')
  await sample(0)
  await dispatch('touchStart',left)
  await dispatch('touchMove',{...left,x:right.x})
  await sample(1)
  await dispatch('touchEnd')
  await sample(0)
  await dispatch('touchStart',right,rear)
  await sample(1)
  assert.equal(await field.getAttribute('data-rear'),'true')
  await dispatch('touchCancel')
  await sample(0)
  assert.equal(await field.getAttribute('data-rear'),'false')
  await dispatch('touchStart',pause)
  await d.wait('paused')
  await dispatch('touchEnd')
  await d.click('#retry')
  await dispatch('touchStart',right,pause)
  await d.wait('paused')
  await dispatch('touchEnd')
  await d.click('#retry')
  await until(173)
  assert.equal(await field.getAttribute('data-item'),'1')
  await dispatch('touchStart',right,item)
  await sample(1)
  assert.equal(await field.getAttribute('data-item'),'0')
  await dispatch('touchEnd')
  await until(301)
  assert.equal(await field.getAttribute('data-boost'),'1')
  await dispatch('touchStart',left,special)
  await sample(-1)
  assert.equal(await field.getAttribute('data-boost'),'0')
  await page.evaluate(()=>dispatchEvent(new Event('blur')))
  await d.wait('paused')
  await dispatch('touchEnd')
  await d.click('#retry')
  await sample(0)
  await d.click('#pause')
  await d.click('#back')

  await openSettings()
  await page.selectOption('#mobileSteering','tilt')
  await page.selectOption('#tiltSensitivity','high')
  assert.equal(await page.evaluate(()=>window.permissionCalls),0)
  await page.locator('#enableTilt').tap()
  assert.match(await page.locator('#tiltStatus').textContent(),/permission was declined/)
  await page.evaluate(()=>{window.DeviceOrientationEvent=undefined})
  await page.locator('#enableTilt').tap()
  assert.match(await page.locator('#tiltStatus').textContent(),/unavailable.*Touch steering/)
  await page.evaluate(()=>{window.DeviceOrientationEvent=window.savedOrientation;window.permissionResult='granted'})
  await page.locator('#enableTilt').tap()
  await page.getByText('No tilt sensor readings arrived.',{exact:false}).waitFor()
  await page.locator('#enableTilt').tap()
  await orientation(8)
  assert.match(await page.locator('#tiltStatus').textContent(),/Tilt is ready/)
  await closeSettings()
  await page.locator('#quickRace').tap()
  // Keep readings current throughout the controlled countdown.
  for(let i=0;i<28 && await d.current()==='grid';i++){
    await orientation(8)
    await d.jump(100)
  }
  await d.wait('play')
  await sample(0)
  await orientation(10)
  await d.jump(200)
  await sample(0)
  await orientation(35)
  await d.jump(200)
  await sample(x=>x>.5)
  await orientation(-22)
  await d.jump(200)
  await sample(x=>x<-.5)
  await orientation(8)
  await d.jump(220)
  await sample(0)
  await page.evaluate(()=>{
    window.angle=270
    screen.orientation.dispatchEvent(new Event('change'))
  })
  await d.wait('paused')
  assert.match(await page.locator('#why').textContent(),/screen rotated.*Touch steering/)
  await d.click('#back')
  await openSettings()
  await page.locator('#enableTilt').tap()
  await orientation(-9)
  await closeSettings()
  await page.locator('#quickRace').tap()
  for(let i=0;i<28 && await d.current()==='grid';i++){
    await orientation(-9)
    await d.jump(100)
  }
  await d.wait('play')
  await orientation(-35)
  await d.jump(150)
  await sample(x=>x>.5)
  for(let i=0;i<8 && await d.current()==='play';i++)await d.jump(200)
  await d.wait('paused')
  assert.match(await page.locator('#why').textContent(),/stopped responding.*Touch steering/)
  await d.click('#retry')
  await sample(0)
  await d.click('#pause')
  await d.click('#back')
  await page.reload()
  await d.wait('home')
  await openSettings()
  assert.equal(await page.locator('#mobileSteering').inputValue(),'tilt')
  assert.equal(await page.locator('#tiltSensitivity').inputValue(),'high')
  assert.equal(await page.evaluate(()=>window.permissionCalls),0)
  await closeSettings()

  await page.clock.install()
  await d.clock(true)
  await d.click('#start')
  await page.clock.fastForward(120001)
  assert.equal(await page.locator('#idleNotice').isVisible(),true)
  await page.keyboard.press('Tab')
  assert.equal(await page.locator('#idleNotice').isVisible(),false)
  await page.clock.fastForward(120001)
  assert.equal(await page.locator('#idleNotice').isVisible(),true)
  await d.jump(20100)
  await page.clock.fastForward(1001)
  await d.wait('home')
  assert.equal(await page.locator('#idleNotice').isVisible(),false)
  assert.deepEqual(errors,[])
  assert.deepEqual(offOrigin,[])
  console.log('Landscape multi-touch, action isolation, tilt permission/calibration/rotation/fallback, persistence and inactivity passed')
}finally{
  await browser.close()
}
