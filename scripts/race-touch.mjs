import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { driver } from './flight-driver.mjs'

const url=process.argv[2]??'http://127.0.0.1:4174/?graphics=balanced'
const out=process.argv[3]??'output/v21/touch'
const browser=await chromium.launch({channel:'chromium'})
mkdirSync(out,{recursive:true})
try{
  const p=await browser.newPage({hasTouch:true,viewport:{width:390,height:844},serviceWorkers:'block'})
  const d=driver(p),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await d.clock()
  await p.goto(url)
  await d.wait('home')
  await p.evaluate(()=>{
    window.events=[]
    for(const type of ['pointerdown','pointermove','gotpointercapture','lostpointercapture','pointerup','pointercancel'])
      document.addEventListener(type,e=>window.events.push([type,e.pointerId,e.target.id]),true)
  })
  const cdp=await p.context().newCDPSession(p)
  const touch=async(type,...touchPoints)=>{
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    await d.jump(34)
  }
  const check=async value=>assert.equal(Number(await p.getAttribute('#play','data-command')),value)
  for(const [width,height] of [[390,844],[844,390],[1366,768],[360,800]]){
    await p.setViewportSize({width,height})
    await d.startStandard()
    const left={x:width*.21,y:height*.58,id:1}
    const right={x:width*.87,y:height*.44,id:1}
    await touch('touchStart',left)
    await check(-1)
    await p.screenshot({path:out+'/left-'+width+'.jpg',quality:87})
    await touch('touchMove',right)
    await p.waitForFunction(()=>right.classList.contains('held'),null,{polling:20,timeout:3000})
    await d.jump(34)
    await check(1)
    const mirror=await p.locator('#mirror').boundingBox()
    await touch('touchStart',right,{x:mirror.x+mirror.width/2,y:mirror.y+mirror.height/2,id:2})
    assert.equal(await p.getAttribute('#play','data-rear'),'true')
    await check(1)
    await touch('touchEnd')
    await check(0)
    assert.equal(await p.getAttribute('#play','data-rear'),'false')
    await touch('touchStart',{...right,x:width*.64,y:height*.33})
    await check(1)
    await touch('touchStart',right,{...left,id:2})
    await check(0)
    await touch('touchCancel')
    await check(0)
    await touch('touchStart',left)
    await check(-1)
    await touch('touchMove',{...left,x:left.x+16})
    await p.waitForFunction(()=>window.events.at(-1)?.[0]==='pointermove',null,{polling:20,timeout:3000})
    await p.evaluate(()=>{
      const l=document.querySelector('#left'), id=window.events.at(-1)[1]
      if(!l.hasPointerCapture(id)) throw Error('Missing capture')
      l.releasePointerCapture(id)
    })
    await touch('touchMove',{...left,x:left.x+35})
    await p.waitForFunction(()=>window.events.slice(-2).some(([type])=>type==='lostpointercapture'),null,{polling:20,timeout:3000})
    await d.jump(34)
    await check(0)
    await touch('touchEnd')
    const pause=await p.locator('#pause').boundingBox()
    await touch('touchStart',right)
    await touch('touchStart',right,{x:pause.x+pause.width/2,y:pause.y+pause.height/2,id:2})
    await touch('touchEnd')
    assert.equal(await d.current(),'paused')
    await d.click('#retry')
    await d.jump(34)
    await check(0)
    await d.click('#pause')
    await d.click('#back')
    console.log(width,height,'hold left, slide right, look behind, lift, two sides, cancel, lost capture, pause and retry passed')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
