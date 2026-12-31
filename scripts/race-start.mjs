import { chromium } from 'playwright'
import { driver } from './flight-driver.mjs'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const [,,base,dir]=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const issues=[],errors=[]
async function check(requested){
  const context=await browser.newContext({viewport:{width:1280,height:720}})
  const display=await context.newPage()
  await display.goto(new URL('?display',base).href)
  await display.waitForSelector('.departures')
  const page=await context.newPage(),d=driver(page)
  for(const p of [page,display])p.on('pageerror',e=>errors.push(e.message))
  await d.clock()
  await page.goto(base+'?graphics='+requested)
  await d.wait('home')
  await page.evaluate(()=>{
    window.reads=0
    const art=document.getElementById('art')
    for(const key of ['clientWidth','clientHeight']){
      const original=Object.getOwnPropertyDescriptor(Element.prototype,key).get
      Object.defineProperty(art,key,{get(){window.reads++;return original.call(this)}})
    }
    window.originalCanvas=art.querySelector('canvas')
  })
  const click=id=>d.click('#'+id)
  const capture=(p,name)=>p.screenshot({path:dir+'/'+requested+'-'+name+'.jpg',quality:95})
  const feed=async word=>{
    try{await display.waitForFunction(t=>document.querySelector('.display p').textContent.includes(t),word,{timeout:1200})}
    catch{issues.push([requested,word,await display.textContent('.display p')])}
  }
  const sample=()=>page.evaluate(()=>({tick:+document.querySelector('#play').dataset.tick,steer:document.querySelector('#play').dataset.command,
    tier:document.querySelector('main').dataset.renderer,width:document.querySelector('canvas').width,reads:window.reads,
    same:window.originalCanvas===document.querySelector('canvas')}))
  const roads=requested==='auto'?[0]:[0,1,2,3,4,5]
  for(const road of roads){
    await click('garage')
    await click('road'+road)
    await page.evaluate(()=>document.querySelector('#openRace').click())
    await page.keyboard.down('ArrowRight')
    const phases=[]
    for(const phase of ['Grid','Ready','Set','Go']){
      await page.evaluate(phase=>{
        for(let i=0;i<340 && (document.querySelector('#lights').hidden || document.querySelector('#lights').dataset.phase!==phase);i++)advanceTime(1000/120)
      },phase)
      assert.equal(await page.getAttribute('#lights','data-phase'),phase)
      assert.equal((await sample()).tick,0)
      await feed(phase)
      if(road===0){
        await capture(page,'player-'+phase)
        await capture(display,'board-'+phase)
      }
      phases.push(phase)
    }
    await d.jump(17)
    const first=await sample()
    assert.equal(first.tick,1)
    assert.equal(first.steer,'1')
    await page.keyboard.up('ArrowRight')
    await page.evaluate(()=>{window.reads=0;for(let i=0;i<90;i++)advanceTime(40)})
    const after=await sample()
    console.log(requested,road,phases,JSON.stringify(after))
    if(after.reads)issues.push([requested,road,'layout reads',after.reads])
    assert.equal(after.tick,217)
    assert.equal(after.tier,requested==='auto'?'balanced':requested)
    assert.equal(after.same,true)
    await click('pause')
    await click('retry')
    await page.waitForFunction(()=>document.querySelector('main').dataset.state!=='loading',null,{polling:30})
    await d.ready()
    const retry=await sample()
    console.log('Retry',JSON.stringify(retry))
    assert.equal(retry.tick,0)
    if(requested==='auto' && (retry.tier!=='low'||retry.width!==960))issues.push(['retry',retry])
    if(requested!=='auto')assert.equal(retry.tier,requested)
    await click('pause')
    await click('back')
  }
  await click('campaign')
  await click('series2')
  await click('openRace')
  await page.evaluate(()=>{
    for(let j=0;j<800 && document.querySelector('main').dataset.state==='play';j++)advanceTime(200)
    advanceTime(2200)
  })
  await d.wait('result')
  await display.waitForFunction(()=>document.querySelector('.lists ol').textContent.includes('pts'))
  const text=await display.innerText('.lists ol')
  console.log('Grand Prix',text)
  assert.equal(await display.locator('.lists ol:first-child li').count(),4)
  if(text.includes('PACKED') || await display.locator('.packed').count())issues.push([requested,'Grand Prix elimination'])
  assert.equal(await display.locator('canvas,audio').count(),0)
  await capture(display,'prix')
  await capture(page,'podium')
  await context.close()
}
try{
  for(const tier of ['auto','balanced','legacy'])await check(tier)
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
}finally{await browser.close()}
