import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base=new URL(process.argv[2])
const browser=await chromium.launch({channel:'chromium'})
try {
  const page=await browser.newPage({viewport:{width:1600,height:900},reducedMotion:'reduce'})
  const issues=[],clips=[]
  page.on('pageerror',error=>issues.push(error.message))
  page.on('request',req=>{ if(req.url().endsWith('.mp4')) clips.push(req.url()) })
  const video=page.locator('#formation video')
  const click=id=>page.locator('#'+id).click()
  const paused=value=>page.waitForFunction(value=>document.querySelector('video').paused===value,value)
  const still=async()=>{
    await paused(true)
    assert.equal(await video.evaluate(v=>getComputedStyle(v).opacity),'0')
    assert.match(await page.locator('#formation').evaluate(el=>getComputedStyle(el).backgroundImage),/formation.*webp/)
  }
  await page.goto(base.href)
  await page.waitForSelector('main[data-state=home]')
  await still()
  assert.deepEqual(clips,[])
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.waitForFunction(()=>document.querySelector('video').currentTime>.1)
  assert(await video.evaluate(v=>v.loop && v.muted && v.playsInline && v.videoWidth===1920 && getComputedStyle(v).opacity==='1'))
  for(const [open,close] of [['settings','closeOptions'],['radio','radioBack'],['circuits','closeSelect'],['rankings','closeBoard']]){
    await click(open)
    await paused(true)
    await click(close)
    await paused(false)
  }
  // A server without byte ranges can silently seek back to zero.
  const remaining=await video.evaluate(async v=>{
    const seeked=new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}))
    v.currentTime=v.duration-.5
    await seeked
    return v.duration-v.currentTime
  })
  assert(remaining>0 && remaining<1)
  await page.waitForFunction(()=>document.querySelector('video').currentTime<1)
  await click('start')
  await page.waitForSelector('main[data-state=play]')
  await paused(true)
  await page.keyboard.press('Escape')
  await paused(false)
  await page.emulateMedia({reducedMotion:'reduce'})
  await still()
  await page.route('**/*.mp4',route=>route.abort())
  await page.reload()
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.waitForFunction(()=>!!document.querySelector('video').error)
  await still()
  await click('start')
  await page.waitForSelector('main[data-state=play]')
  assert.deepEqual(issues,[])
  console.log('Formation playback, loop, menu and flight pauses, reduced motion and missing video OK')
} finally { await browser.close() }
