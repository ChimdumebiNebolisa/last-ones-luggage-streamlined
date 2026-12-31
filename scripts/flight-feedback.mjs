import { driver } from './flight-driver.mjs'
import { COURSE } from '../src/courses.ts'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url=process.argv[2]
assert(url, 'Usage: node scripts/flight-feedback.mjs URL')
const browser=await chromium.launch({channel:'chromium'})
try {
  const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const press=id=>page.locator('#'+id).press('Enter')
  const mode=value=>page.locator('main[data-renderer='+value+']').waitFor()
  const state=value=>page.locator('main[data-state='+value+']').waitFor()
  // Tap the actual audio output. Record vibration requests without moving a device.
  await page.addInitScript(()=>{
    window.pulses=[]
    Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    Object.defineProperty(navigator,'vibrate',{value:ms=>{pulses.push(ms);return true}})
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination) {
        window.audioMeter??=this.context.createAnalyser()
        connect.call(this,audioMeter)
      }
      return connect.call(this,dest,...args)
    }
  })
  await page.goto(url)
  await mode('balanced')
  await page.keyboard.press('m')
  await press('start')
  await state('play')
  await page.keyboard.down('ArrowLeft')
  await page.waitForFunction(()=>Number(document.querySelector('#flight').dataset.x)<1.13)
  await page.keyboard.up('ArrowLeft')
  await page.keyboard.press('m')
  await page.waitForFunction(()=>{
    if(!window.audioMeter || audioMeter.context.currentTime<.55) return false
    const data=new Float32Array(audioMeter.fftSize)
    audioMeter.getFloatTimeDomainData(data)
    return data.some(sample=>Math.abs(sample)>.01)
  })
  await page.waitForFunction(()=>pulses.some(p=>Array.isArray(p)||p===32))
  assert.equal(await page.evaluate(()=>pulses[0]),18)
  await page.keyboard.press('m')
  await page.waitForFunction(()=>audioMeter.context.state==='suspended')
  await page.keyboard.press('m')
  await page.waitForFunction(()=>audioMeter.context.state==='running')
  await page.keyboard.press('Escape')
  await press('settings')
  await press('haptics')
  await press('closeOptions')
  await page.reload()
  await mode('balanced')
  assert.equal(await page.locator('#haptics').getAttribute('aria-pressed'),'false')
  await press('start')
  await state('play')
  assert.deepEqual(await page.evaluate(()=>pulses),[])
  await page.keyboard.press('Escape')
  await press('settings')
  await press('haptics')
  await press('closeOptions')
  assert.deepEqual(await page.evaluate(()=>pulses),[32])
  console.log('Audio signal, mute and resume, simulated vibration requests and preference OK')

  // Controlled time is for the flight and eligibility contract, not performance.
  await page.keyboard.press('m')
  const {clock,jump,renderer,select,play}=driver(page)
  await clock()
  await page.reload()
  await renderer('balanced')
  await select(COURSE.A)
  await jump(100)
  const tick=()=>page.locator('#flight').getAttribute('data-tick')
  const held=await tick()
  await jump(1316)
  await state('play')
  assert.equal(await tick(),held)
  assert.equal(await page.locator('#routeName').textContent(),'06: Echo')
  assert.match(await page.locator('#eligibility').textContent(),/frame delay/i)
  await page.evaluate(()=>{for(let i=0;i<9;i++)window.advanceTime(200)})
  await state('interrupted')
  await press('retry')
  assert.match(await page.locator('#eligibility').textContent(),/unranked/i)
  await play()
  await press('skip')
  await state('result')
  assert.equal(await page.locator('#final').textContent(),'3000')
  assert.match(await page.locator('#finished').textContent(),/unranked/i)
  assert(await page.locator('#record').isHidden())
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('youx3:pilot:relay:v1')),null)
  assert.equal(await page.locator('main').getAttribute('data-renderer'),'balanced')
  await press('again')
  await renderer('low')
  await state('play')
  await play()
  await press('skip')
  await state('result')
  await press('save')
  await page.locator('#rank').filter({hasText:/rank #1/i}).waitFor()
  await press('next')
  console.log('Visible gap excludes stalled time, unranked retry, clean ranked restart and save OK')
  await page.reload()
  await state('home')
  await renderer('balanced')
  for(const [target,ms] of [['low',42],['legacy',76]]){
    await page.evaluate(ms=>{
      for(let j=0;j<45;j++)window.advanceTime(ms)
    },ms)
    await renderer(target)
  }
  assert.deepEqual(errors,[])
  console.log('Auto stepped through Low before falling back to 2D under sustained simulated delays')
} finally { await browser.close() }
