import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  const d=driver(p),errors=[]
  const click=id=>d.click('#'+id)
  p.on('pageerror',e=>errors.push(e.message))
  await d.clock()
  await p.addInitScript(()=>{
    const pad={axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false})),connected:true}
    window.pad=pad
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]})
  })
  await p.goto(url)
  await d.wait('home')
  await click('tutorial')
  await click('lesson5')
  await d.ready()
  for(let i=0;i<12 && !(await p.getAttribute('#lessonNote','data-action'));i++)await d.jump(100)
  const note=()=>p.textContent('#lessonNote span')
  const shot=name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:94})
  const check=async(action,tick=35)=>{
    assert.equal(await p.getAttribute('#lessonNote','data-action'),action)
    assert.equal(await p.getAttribute('#play','data-tick'),String(tick))
    assert.equal(await p.getAttribute('#play','data-item'),'2')
  }
  await check('rear')
  await p.keyboard.press('Space')
  await d.jump(250)
  await check('rear')
  await shot('early')
  assert.match(await note(),/\(C\)/)
  await click('pause')
  await click('manual')
  await click('info3')
  await d.jump(3000)
  await click('deskBack')
  await d.wait('paused')
  await click('resume')
  await d.jump(100)
  await check('rear')
  await p.evaluate(()=>window.pad.buttons[5].pressed=true)
  await d.jump(40)
  await check('item')
  await shot('pad')
  console.log('Controller',await note())
  assert.match(await note(),/South/)
  await p.evaluate(()=>{
    window.pad.connected=false
    window.dispatchEvent(new Event('gamepaddisconnected'))
  })
  await d.jump(50)
  await check('item')
  await p.locator('#special').tap()
  await d.jump(40)
  await check('item')
  await shot('touch')
  assert.doesNotMatch(await note(),/South|Space/)
  await p.setViewportSize({width:390,height:844})
  await d.jump(40)
  await check('item')
  await p.evaluate(()=>window.pad.connected=true)
  await d.jump(40)
  await p.evaluate(()=>window.pad.buttons[5].pressed=false)
  await d.jump(40)
  await p.evaluate(()=>window.pad.buttons[0].pressed=true)
  await d.jump(40)
  await p.evaluate(()=>window.pad.buttons[0].pressed=false)
  for(let i=0;i<35 && await d.current()==='play';i++)await d.jump(150)
  await d.wait('lessonResult')
  assert.equal(await p.textContent('#grade'),'Cleared')
  await shot('cleared')
  console.log('Early shield, guide, controller Rear, disconnect, wrong touch, rotation and South block passed')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
