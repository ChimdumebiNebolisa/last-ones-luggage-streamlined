import { chromium } from 'playwright'
import { stations, song } from '../src/stations.ts'
import assert from 'node:assert/strict'

const url=new URL(process.argv[2])
const browser=await chromium.launch({channel:'chromium'})
try {
  const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true})
  const issues=[]
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>issues.push(e.message))
  page.on('request',req=>{ if(new URL(req.url()).origin!==url.origin) issues.push(req.url()) })
  // Inspect the actual player and the mixed signal, without replacing audio playback.
  await page.addInitScript(()=>{
    const source=AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource=function(el){
      window.player=el
      return source.call(this,el)
    }
    const connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination){
        window.meter=this.context.createAnalyser()
        connect.call(this,window.meter)
      }
      return connect.call(this,dest,...args)
    }
    window.peak=()=>{
      const data=new Float32Array(meter.fftSize)
      meter.getFloatTimeDomainData(data)
      return Math.max(...data.map(Math.abs))
    }
  })
  const click=id=>page.locator('#'+id).click()
  const key=code=>page.keyboard.press(code)
  const playing=id=>page.waitForFunction(id=>window.player && player.currentSrc.endsWith('/'+id+'.mp3') &&
    !player.paused && player.currentTime>.05 && player.currentTime<30 && player.duration>60,id)
  await page.goto(url.href)
  await page.waitForSelector('main[data-state=home]')
  assert.equal(await page.evaluate(()=>window.player),undefined)
  assert.equal(await page.locator('#stations button').count(),8)
  await page.keyboard.down('r')
  await key('ArrowRight')
  assert.equal(await page.textContent('#channel'),'Pulse')
  await page.keyboard.up('r')
  await playing(3)
  await page.waitForFunction(()=>peak()>.001)
  await page.keyboard.down('r')
  await key('ArrowLeft')
  await key('Escape')
  await page.keyboard.up('r')
  assert.match(await page.textContent('#stationName'),/Pulse/)
  await page.keyboard.down('r')
  await page.mouse.move(1250,360)
  assert.equal(await page.textContent('#channel'),'Block 8')
  await page.keyboard.up('r')
  await playing(6)
  await page.keyboard.down('r')
  await key('ArrowLeft')
  await page.keyboard.up('r')
  await playing(3)
  await click('settings')
  await click('openMix')
  const values=()=>page.locator('#levels input').evaluateAll(sliders=>sliders.map(s=>s.valueAsNumber))
  const defaults=[35,45,20,40,25]
  assert.deepEqual(await values(),defaults)
  await page.locator('#volume-radio').press('Home')
  await page.waitForTimeout(500)
  assert(await page.evaluate(()=>peak()<.0001))
  await page.locator('#volume-engine').press('ArrowRight')
  await page.reload()
  await click('settings')
  await click('openMix')
  assert.deepEqual(await values(),[35,0,21,40,25])
  assert.match(await page.textContent('#stationName'),/Pulse/)
  await click('resetMix')
  assert.deepEqual(await values(),defaults)
  await page.waitForFunction(()=>peak()>.001)
  await key('Escape')
  await key('Escape')
  console.log('Hold and release, cancel, level controls, signal, persistence and reset OK')
  const tracks=new Set()
  for(const [index,station] of stations.entries()){
    await click('radio')
    await page.locator('#stations button').nth(index).tap()
    if(!station.tracks.length){
      assert(await page.evaluate(()=>player.paused && !player.hasAttribute('src')))
      continue
    }
    for(const [i,id] of station.tracks.entries()){
      await playing(id)
      assert.equal(await page.textContent('#song'),song(id).title+': '+song(id).artist)
      tracks.add(id)
      if(i<2) await page.evaluate(()=>{player.currentTime=player.duration-.2})
    }
    await page.evaluate(()=>{player.currentTime=player.duration-.2})
    await playing(station.tracks[0])
    console.log(station.name,'played and wrapped')
  }
  assert.equal(tracks.size,21)
  await key('m')
  await page.waitForFunction(()=>player.paused && meter.context.state==='suspended')
  await key('m')
  await playing(18)
  await click('start')
  await page.waitForSelector('main[data-state=play]')
  await click('pause')
  await click('pauseRadio')
  await click('radioMix')
  await click('closeOptions')
  await page.locator('#stations button').nth(4).tap()
  await click('back')
  assert.equal(await page.textContent('#stationName'),'Radio off')
  await page.reload()
  await click('tuned')
  assert.equal(await page.textContent('#channel'),'Radio off')
  await page.locator('#stations button').first().tap()
  await playing(1)
  await click('start')
  await page.waitForSelector('main[data-state=interrupted]')
  const before=await page.evaluate(()=>player.currentTime)
  await click('retry')
  assert(await page.evaluate(t=>player.currentTime>=t && !player.paused,before))
  await key('Escape')
  await page.setViewportSize({width:320,height:568})
  await click('radio')
  for(const size of [[320,568],[390,844],[568,320],[844,390],[1366,768]]){
    await page.setViewportSize({width:size[0],height:size[1]})
    const visible=await page.locator('#stations button').evaluateAll(items=>items.every(b=>{
      const r=b.getBoundingClientRect()
      return r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight &&
        b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
    }))
    assert(visible,String(size))
  }
  assert.deepEqual(issues,[])
  console.log('All 21 tracks, mute, off, pause, retry continuity and 5 wheel layouts OK')
} finally { await browser.close() }
