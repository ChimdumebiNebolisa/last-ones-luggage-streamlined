import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resultAt } from '../src/race/staging.ts'
import assert from 'node:assert/strict'
import { run,policies } from './race-sweep.ts'
import { driver } from './flight-driver.mjs'
import { key } from '../src/race/records.ts'

const [, ,base='http://127.0.0.1:4174/?graphics=balanced',rounds='4',dir='output/race-'+Date.now()]=process.argv
const requested=new URL(base).searchParams.get('graphics')??'auto'
const quality=requested==='auto'?'balanced':requested
const traces=[5,3,6,7,0,8].map(i=>({...run(i,9,true),policy:policies[i]}))
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const viewport={width:1280,height:720}
const recordVideo=process.env.CAPTURE==='1'?{dir,size:viewport}:undefined
const context=await browser.newContext({viewport,recordVideo,serviceWorkers:'block'})
const errors=[],checks=[],external=[]
const meta={base,revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),browser:browser.version(),seed:9,traces,errors,checks,external}
const save=()=>writeFileSync(dir+'/checks.json',JSON.stringify(meta))
const display=await context.newPage()
const page=await context.newPage()
const d=driver(page)
await d.clock()
await context.route('**/*',r=>{
  const url=new URL(r.request().url())
  if(url.origin===new URL(base).origin) return r.continue()
  external.push(url.href)
  return r.abort()
})
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
const shot=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:86})
const view=async()=>page.evaluate(()=>{
  const canvas=document.querySelector('canvas'),{dataset}=document.querySelector('main')
  return {...dataset,...document.querySelector('#play').dataset,canvases:document.querySelectorAll('canvas').length,
    width:canvas.width,height:canvas.height,heap:performance.memory?.usedJSHeapSize,resources:JSON.parse(canvas.dataset.resources??'{}'),
    place:document.querySelector('#place').textContent,result:document.querySelector('#finish').textContent}
})
async function drive(trace,to){
  await page.evaluate(({trace,to})=>{
    const f=document.querySelector('#play')
    let tick=Number(f.dataset.tick)
    function key(code,down){dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code,bubbles:true}))}
    const move=end=>{
      while(tick<end && document.querySelector('main').dataset.state==='play'){
        const delta=Math.min(14,end-tick)
        window.advanceTime(delta*1000/60)
        tick+=delta
      }
    }
    for(const [at,steer,boost,item] of trace){
      if(at<tick || at>=to)continue
      move(at)
      for(const [i,code] of ['ArrowLeft','ArrowRight','ShiftLeft','Space'].entries()){
        const down=[steer===-1,steer===1,boost,item][i]
        if(down!==window.buttons[i])key(code,down)
        window.buttons[i]=down
      }
    }
    move(to)
  },{trace,to})
}
try{
  await page.goto(base)
  await page.waitForFunction(()=>document.querySelector('main').dataset.state==='home',null,{polling:100,timeout:45000})
  const start=await view()
  console.log(dir,start)
  assert.equal(start.renderer,quality)
  await page.evaluate(()=>{
    localStorage.setItem('youx3:gate-expectations:9:v2',JSON.stringify([{name:'OLD',id:'a',time:49}]))
    localStorage.setItem('youx3:board:v1:A-v1','relay fixture')
    sessionStorage.setItem('youx3:pilot:v1','session fixture')
  })
  await shot('home')
  await d.startStandard()
  for(let i=0;i<Number(rounds);i++){
    const t=traces[i%traces.length]
    await page.evaluate(()=>window.buttons=[false,false,false,false])
    if(!i){
      await shot('grid')
      for(const [at,name] of [[142,'pickup'],[343,'pass'],[895,'approach'],[955,'arch'],[1048,'cut'],[1265,'bank'],[1750,'gate2'],[1910,'duel'],[2035,'jump'],[2102,'landing'],[2390,'ice'],[2850,'ramp']]){
        await drive(t.trace,at)
        console.log(name,(await view()).s)
        await shot(name)
      }
      await display.goto(new URL('?display',base).href)
      await display.waitForSelector('li',{timeout:10000})
      await display.screenshot({path:dir+'/display.jpg'})
      assert.equal(await display.locator('canvas').count(),0)
    }
    await drive(t.trace,5000)
    await d.jump(resultAt*1000+35)
    const end=await view()
    checks.push(end)
    save()
    assert.equal(end.state,'result',JSON.stringify(end))
    // The controlled 14-tick frames trigger Auto's slow-frame rule after race one.
    assert.equal(end.renderer,requested==='auto' && i>0?'low':quality)
    assert.equal(end.canvases,1)
    assert.equal(end.result[0],String(t.place))
    assert.equal(Number(end.tick),Math.ceil(t.time*60))
    if(t.place===1) assert.equal(end.result,'1st: '+t.time.toFixed(3)+' s')
    if(i<4) await shot('result-'+t.place)
    if(!i){
      await page.fill('#initials','JET')
      await d.click('#save')
      await page.waitForFunction(()=>document.querySelector('#saved').textContent,null,{polling:50})
      assert.equal(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).length,key),1)
    }
    assert.equal(await page.locator('#record').isVisible(),t.place===1 && !!i)
    const before=performance.now()
    if(Number(rounds)<100 && i%3===1){
      await page.locator('#again').evaluate(button=>button.click())
      await display.waitForFunction(()=>document.querySelector('p').textContent.includes('0.000 s'))
      assert.equal(await display.locator('#log').textContent(),'','Old events on retry grid')
      await d.ready()
    }
    else{
      await d.click('#next')
      await d.wait('home')
      if(requested==='auto') await d.renderer('low')
      assert.equal(await page.inputValue('#initials'),'')
      await d.startStandard()
    }
    end.retry=performance.now()-before
    const next=await view()
    assert.equal(next.state,'play')
    assert.equal(next.tick,'0')
    assert.equal(next.boost+next.item,'00')
    if(i%10===0) console.log(i+1,end.result,end.resources,end.retry)
  }
  await d.jump(251)
  assert.equal(await d.current(),'paused')
  await d.click('#resume')
  await page.evaluate(()=>window.buttons=[false,false,false,false])
  await drive(traces[0].trace,5000)
  assert.equal(await page.locator('#record').isVisible(),false)
  await d.click('#next')
  await d.click('#rankings')
  page.once('dialog',dialog=>dialog.accept())
  await d.click('#clear')
  await page.waitForFunction(()=>!document.querySelector('#rows li'),null,{polling:25})
  assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('youx3:board:v1:A-v1'),sessionStorage.getItem('youx3:pilot:v1')]),['relay fixture','session fixture'])
  assert.equal(await page.locator('#oldRows').count(),0)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('youx3:gate-expectations:9:v2'))[0].name),'OLD')
  assert.deepEqual([...external,...errors],[])
  console.log('Passed',checks.length,'handoffs')
}catch(error){
  console.log(await view().catch(()=>null))
  await shot('failure').catch(()=>{})
  throw error
}finally{save();await context.close();await browser.close()}
