import { chromium } from 'playwright'
import { driver } from './flight-driver.mjs'
import { mkdirSync } from 'node:fs'
import { schedules,series } from '../src/race/cup.ts'
import { roads } from '../src/race/course.ts'
import assert from 'node:assert/strict'

const [, ,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const p=page,d=driver(page),errors=[]
page.on('pageerror',e=>errors.push(e.message))
const click=id=>d.click('#'+id)
const shot=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:92})
const tick=()=>page.getAttribute('#play','data-tick')
async function finish(){
  await page.evaluate(()=>{
    for(let i=0;i<900 && document.querySelector('main').dataset.state==='play';i++)advanceTime(200)
    advanceTime(2150)
  })
  assert.equal(await d.current(),'result')
}
try{
  await d.clock()
  await page.goto(url)
  await d.wait('home')
  await click('tutorial');await click('guided')
  for(let i=0;i<6;i++){
    if(i===5){
      await d.jump(200);await d.jump(200);await d.jump(200)
      const saved=await tick()
      await click('showStep');await d.jump(200);await click('deskBack')
      assert.equal(await d.current(),'paused')
      await click('resume')
      await click('retryStep')
      assert.equal(await tick(),saved)
    }
   await p.evaluate(()=>{
     const press=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{key:code,code,bubbles:true}))
     const play=document.querySelector('#play')
     const held={}
     const set=(key,down)=>{if(held[key]!==down)press(key,down);held[key]=down}
     let t=0,right=false
     while(t<2900 && document.querySelector('main').dataset.state==='play'){
       const a=document.querySelector('#lessonNote').dataset.action
       if(a==='right')right=true
       if(a==='release')right=false
       set('ArrowRight',right)
       set('ArrowLeft',a==='left')
       set('Space',a==='item')
       set('KeyC',a==='rear')
       set('ShiftLeft',a==='special')
       advanceTime(1000/60+.00001)
       t++
     }
     for(const code of Object.keys(held))press(code,false)
     return [document.querySelector('#grade').textContent,t]
   })
    assert.equal(await d.current(),'grid','Lesson '+i+' did not advance')
    await d.ready()
    console.log('Cleared lesson',i)
  }
  await finish()
  await page.keyboard.press('Escape')
  await click('passport')
  assert.match(await page.innerText('#profile'),/6.6/)
  await shot('training')
  await click('closeProfile')
  for(const [kind,schedule] of schedules.entries()){
    await click('campaign');await click('series'+kind);await click('openRace')
    for(const [n,road] of schedule.entries()){
      assert.equal(await page.getAttribute('#play','data-road'),roads[road].name)
      if(kind===2 && n===0){
        await page.evaluate(()=>{
          for(let n=0;n<420 && !document.querySelector('#notice').textContent.includes('Lap 2');n++)advanceTime(200)
        })
        assert.match(await page.textContent('#notice'),/Lap 2/)
        await page.keyboard.down('ArrowRight')
        for(let j=0;j<50;j++)await d.jump(200)
        await click('pause')
        const before=await tick(),s=await page.getAttribute('#play','data-s')
        await page.keyboard.up('ArrowRight')
        await page.reload();await d.wait('home');await click('campaign');await click('series2');await click('resumeCup')
        assert.equal(await d.current(),'paused')
        assert.equal(await tick(),before)
        assert.equal(await page.getAttribute('#play','data-s'),s)
        console.log('Restored lap two',before,s)
        await shot('lap-two');await click('resume')
      }
      await finish()
      assert.equal(await page.locator('#podium li').count(),4)
      console.log(series[kind],n,await page.textContent('#finish'))
      await click('continueCup')
    }
    for(let i=0;i<6 && await d.current()==='play';i++){
      await finish()
      await click('continueCup')
    }
    assert.equal(await d.current(),'desk')
    assert.match(await page.innerText('#desk'),/Champion/)
    assert.doesNotMatch(await page.innerText('#desk'),/Pending/)
    await shot('standings-'+kind);await click('toHome')
  }
  await click('passport');await shot('passport')
  assert.deepEqual(errors,[])
}finally{
  await shot('end').catch(()=>{})
  await browser.close()
}
