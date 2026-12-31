import { driver } from './flight-driver.mjs'
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { COURSE, LEVELS } from '../src/courses.ts'
import { end, start } from '../src/core.ts'

const [, , base='http://127.0.0.1:4174/relay/?graphics=legacy', mode='all', dir='output/relay', size='1366x768']=process.argv
const {inputs,routes}=await import('./relay.ts')
const fixtures=process.env.KIT?JSON.parse(readFileSync(join(process.env.KIT,'gold-inputs.json'),'utf8')):
  LEVELS.flatMap(l=>routes(l).map(({choices,key})=>({id:l.id,route:key,steer:inputs(l,choices)})))
console.log(process.env.KIT?'External KIT':'Repository steering fixtures',fixtures.length)
assert.equal(fixtures.length,150)
const [width,height]=size.split('x').map(Number)
const capture=mode==='visual' || process.env.CAPTURE==='1'
const plans=mode==='all'?fixtures:LEVELS.map(level=>fixtures.find(f=>f.id===level.id))
const quality=new URL(base).searchParams.get('graphics')??'balanced'
const browser=await chromium.launch({channel:'chromium'})
const context=await browser.newContext({viewport:{width,height}})
const errors=[], results=[]
mkdirSync(dir,{recursive:true})
const page=await context.newPage()
page.on('pageerror',error=>errors.push(error.message))
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const {clock,click,current,select,steer,replay}=driver(page)
await clock()
async function load(){
  await page.goto(base,{waitUntil:'load'})
  await page.waitForFunction(()=>document.querySelector('main').dataset.state==='home' &&
    document.querySelector('main').dataset.renderer!=='preparing',null,{polling:100,timeout:16000})
  assert.equal(await page.getAttribute('main','data-renderer'),quality)
  await page.evaluate(()=>window.advanceTime(0))
}
async function shot(name){
  const bytes=await page.screenshot({path:join(dir,name+'.jpg'),quality:83,timeout:15000})
  if(name==='home' || name==='failure')return
  // A mounted WebGL canvas can still have an empty backbuffer after a resize.
  const painted=await page.evaluate(async jpeg=>{
    const image=new Image()
    image.src='data:image/jpeg;base64,'+jpeg
    await image.decode()
    const ctx=document.createElement('canvas').getContext('2d')
    const w=image.width,h=image.height
    ctx.drawImage(image,w*.25,h*.35,w*.5,h*.3,0,0,60,40)
    const pixels=ctx.getImageData(0,0,60,40).data
    let count=0
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]+pixels[i+1]+pixels[i+2]>90)count++
    return count/2400
  },bytes.toString('base64'))
  assert(painted>.3,name+' blank flight view '+painted)
}
try {
  await load()
  if(capture) await shot('home')
  const original=process.env.PRIOR?JSON.parse(readFileSync(process.env.PRIOR,'utf8')):{
    'youx3:board:v1:A-v1':'[{"id":"original","name":"ABC","score":500}]','youx3:pilot:v1':'{"A-v1":500}'
  }
  await page.evaluate(original=>{
    localStorage.setItem('youx3:board:v1:A-v1',original['youx3:board:v1:A-v1'])
    sessionStorage.setItem('youx3:pilot:v1',original['youx3:pilot:v1'])
  },original)
  let previous
  const tours=mode==='soak'?2:1
  for(let tour=0;tour<tours;tour++) for(const [i,fixture] of plans.entries()){
    const course=COURSE[fixture.id],n=course.ticks,total=n*3+48
    const label=course.number+'-'+fixture.route
    const advancing=mode==='progress' && previous && ![8,18,28].includes(course.number)
    if(advancing) await click('#advance')
    else {
      if(await current()==='result') await click('#next')
      if(i && !new URL(base).searchParams.has('graphics')) await load()
      if(mode==='progress'){
        if(i) await load()
        await click('#start')
      }else await select(course)
    }
    assert.equal(await current(),'play')
    assert.equal(await page.getAttribute('#flight','data-variant'),fixture.id)
    if(mode==='soak' || mode==='progress'){
      await page.evaluate(n=>{for(let j=0;j<=n/12 && document.querySelector('main').dataset.state==='play';j++)window.advanceTime(200)},n)
      assert.equal(await current(),'interrupted',label)
      await click('#retry')
      assert.equal(await page.getAttribute('#flight','data-tick'),'0')
      assert.equal(Number(await page.textContent('#score')),0)
    }
    let from=0
    let peak
    if(capture && !tour){
      const first=course.flights[0].find(t=>t.fork)??course.flights[0][0]
      const cuts=[['fork',start(first)-26],['power',n+24+end(course.flights[0][0])+6],
        ['exit',2*(n+24)+end(course.flights[2].at(-1))+6]]
      for(const [name,at] of cuts){
        const frame=await steer(fixture,course,from,at)
        assert.equal(frame.state,'play',JSON.stringify(frame))
        assert.deepEqual(frame.renderers,[quality])
        if(frame.resources && (!peak || frame.resources.receivers>peak.receivers))peak=frame.resources
        await shot(label+'-'+name)
        from=at
      }
    }
    const result=await steer(fixture,course,from,total)
    assert.equal(result.state,'replay',label+' '+JSON.stringify(result))
    assert.equal(result.score,course.ceiling,label)
    assert.deepEqual(result.renderers,[quality])
    assert.equal(result.canvases,1)
    if(peak && peak.receivers>result.resources.receivers) result.resources=peak
    const full=mode!=='all' || i%7===0
    if(capture && !tour && [1,6,17,30].includes(course.number)){
      await page.evaluate(()=>{for(let j=0;j<12;j++)window.advanceTime(150)})
      if(quality!=='legacy')assert.equal(await page.locator('.pilot:visible').count(),3)
      await shot(label+'-replay')
      await replay(n-108,true)
    }else await replay(n,full)
    assert.equal(await page.getAttribute('main','data-renderer'),quality)
    assert.equal(Number(await page.textContent('#final')),course.ceiling)
    assert.equal(await page.locator('#gates span').count(),course.gateCount)
    assert.equal(await page.getAttribute('#medal','data-medal'),course.ranked?'Gold':'')
    if(mode==='progress' && course.ranked){
      await page.fill('#initials','abc')
      await click('#save')
      await page.waitForFunction(()=>document.querySelector('#rank').textContent.includes('#1'),null,{polling:25,timeout:5000})
      assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('youx3:board:v1:'+id)).length,course.id),1)
      await click('#watch')
      await replay(n,false)
      assert.equal(await page.locator('#save').isVisible(),false)
      assert.equal(await page.evaluate(id=>JSON.parse(localStorage.getItem('youx3:board:v1:'+id)).length,course.id),1)
    }
    const record={tour,label,id:fixture.id,route:fixture.route,ticks:total,full,...result}
    results.push(record)
    if(i%5===0 || i===plans.length-1) console.log(tour+1,i+1,label,result.score,quality)
    previous=course
    assert.deepEqual(errors,[])
    writeFileSync(join(dir,'checks.json'),JSON.stringify(results))
  }
  assert.match(await page.textContent('#milestone'),/All 30/)
  if(mode==='progress'){
    await click('#next')
    await click('#rankings')
    page.once('dialog',d=>d.accept())
    await click('#clearBoard')
    await page.locator('#rows h3').waitFor()
    await load()
    assert.match(await page.textContent('#values'),/30 of 30/)
    assert.equal(await page.evaluate(()=>sessionStorage.getItem('youx3:pilot:relay:v1')),null)
  }
  assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('youx3:board:v1:A-v1'),sessionStorage.getItem('youx3:pilot:v1')]),
    [original['youx3:board:v1:A-v1'],original['youx3:pilot:v1']])
  if(mode==='soak') assert.equal(Math.max(...results.map(r=>r.resources.receivers)),9)
  if(mode==='soak') for(let i=0;i<30;i++) for(const field of ['geometries','textures','programs'])
    assert.equal(results[i].resources[field],results[i+30].resources[field])
  console.log('Passed',results.length,'flights, errors',errors.length)
}catch(error){
  console.error(errors,await page.locator('main').innerText())
  await shot('failure').catch(()=>{})
  throw error
}finally{await browser.close()}
