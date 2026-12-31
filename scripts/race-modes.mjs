import { chromium } from 'playwright'
import { driver } from './flight-driver.mjs'
import { mkdirSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const base=process.argv[2]||'http://127.0.0.1:4174/?graphics=balanced',dir=process.argv[3]||'output/v21/modes'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const p=await browser.newPage({viewport:{width:1280,height:720}})
const d=driver(p),errors=[],samples=[]
p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
await d.clock()
const click=id=>d.click('#'+id)
const shot=n=>p.screenshot({path:dir+'/'+n+'.jpg',quality:81})
const progress=async(ms=150)=>d.jump(ms)
const race=async()=>p.evaluate(()=>{
  for(let i=0;i<340&&document.querySelector('main').dataset.state==='play';i++)advanceTime(200)
  return {...document.querySelector('#play').dataset,result:document.querySelector('#finish').textContent}
})
const sample=async n=>{
 const info=await p.evaluate(()=>({heap:performance.memory.usedJSHeapSize,canvases:document.querySelectorAll('canvas').length,resources:JSON.parse(document.querySelector('canvas').dataset.resources||'{}')}))
 samples.push({n,...info})
 assert.equal(info.canvases,1)
}
try{
 await p.goto(base,{timeout:60000})
 await d.wait('home')
 await d.renderer(new URL(base).searchParams.get('graphics')??'balanced')
 await click('garage')
 for(let i=0;i<16;i++){
   await click('pilot'+(i>>2));await click('body'+(i%4))
   for(const j of [0,1]){
     const angle=(j?Math.PI:0)+.24
     const ms=await p.evaluate(a=>((a-performance.now()*.00072)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)/.00072,angle)
     await progress(ms)
     await shot('pair-'+i+'-'+j)
   }
   assert.equal(await p.locator('#desk [role=meter]').count(),7)
   await click('road'+(i%6))
   await click('openRace')
   const moving=await p.evaluate(()=>{
     for(let n=0;n<26;n++)advanceTime(200)
     dispatchEvent(new KeyboardEvent('keydown',{key:'Shift',code:'ShiftLeft',bubbles:true}))
     advanceTime(33.34)
     dispatchEvent(new KeyboardEvent('keyup',{key:'Shift',code:'ShiftLeft',bubbles:true}))
     return {...document.querySelector('#play').dataset}
   })
   assert.equal(+moving.driver,i>>2);assert.equal(+moving.body,i%4)
   assert.equal(moving.boost,'0')
   assert.match(await p.innerText('#special'),/active/i)
   await shot('active-'+i)
   if(i%4===3){
     const data=await race()
     assert.equal(+data.driver,i>>2)
     assert.equal(await d.current(),'result')
     await click('again')
     assert.equal(await p.getAttribute('#play','data-seed'),data.seed)
   }
   await click('pause');await click('back');await click('garage')
 }
 console.log('16 pairings, four Open drivers, routes and retries')
 for(let repeat=0;repeat<4;repeat++){
   for(let i=0;i<6;i++){
     // Three uploads visible geometry lazily. Start at the same camera angle
     // and cover a whole turn on each road before comparing GPU allocations.
     await p.evaluate(()=>{
       const turn=2*Math.PI/.00072
       advanceTime(turn-performance.now()%turn)
     })
     await click('road'+i)
     await p.evaluate(()=>{
       for(let j=0;j<40;j++)advanceTime(2*Math.PI/.00072/40)
     })
     await sample(repeat+'-'+i)
     await click('lost')
     await click('itemsTab')
     for(let j=0;j<14;j++){
       if(j===10)await click('movesTab')
       await click('info'+j)
       await progress(85)
       if(!repeat&&!i){
         await shot('guide-'+j)
         if(j===2){await click('variant');await progress(160);await shot('dodge');await click('variant');await progress(180);await shot('safe')}
       }
     }
     await click('deskBack')
   }
 }
 for(let i=0;i<6;i++){
   const series=samples.filter((_,j)=>j%6===i)
   if(new URL(base).searchParams.get('graphics')!=='legacy'){
     for(const k of ['programs','textures','geometries']){
       assert(series.every(x=>x.resources[k]>0),k)
       assert(series.slice(2).every(x=>x.resources[k]===series.at(-1).resources[k]),k)
     }
   }else assert(series.every(x=>!Object.keys(x.resources).length))
 }
 console.log('Guide, road switches',samples.at(-1))
 await click('deskBack')
 await click('start');await progress()
 await click('pause')
 const frozen=await p.getAttribute('#play','data-tick')
 await click('manual');await progress();await click('deskBack')
 assert.equal(await d.current(),'paused')
 assert.equal(await p.getAttribute('#play','data-tick'),frozen)
 await click('back');await click('tutorial')
 for(let i=0;i<6;i++){
   await click('lesson'+i)
   await shot('lesson'+i)
   const result=await p.evaluate(i=>{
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
   },i)
   console.log('lesson',i,result)
   assert.equal(result[0],'Cleared')
   await click('retryLesson')
   await click('skipLesson')
   if(i!==5){await click('pause');await click('back');await click('tutorial')}
 }
 await click('deskBack')
 await click('campaign')
 await click('pilot2');await click('body0');await click('openRace')
 const first=await race()
 await click('again')
 assert.equal((await race()).seed,first.seed)
 await p.reload();await d.wait('home');await click('campaign');await click('resumeCup')
 for(const road of ['Carousel 6','Last Connection']){
   const r=await race()
   assert.equal(r.driver,'2');assert.equal(r.body,'0');assert.equal(r.road,road)
   await click('continueCup')
 }
 await shot('cup')
 assert.doesNotMatch(await p.textContent('#desk'),/Pending/)
 await click('toHome')
 await progress(36000)
 assert(await p.isVisible('#demo'))
 await click('start')
 assert.equal(await p.getAttribute('#play','data-driver'),'0')
 await race();await progress(46000)
 assert(await p.isVisible('#warning'))
 await click('warning');await progress(20000)
 assert.equal(await d.current(),'result')
 await progress(61000)
 assert.equal(await d.current(),'home')
 assert.deepEqual(errors,[])
 console.log('Paused guide, lessons, cup, resume and idle handoff passed')
}finally{
 await shot('end').catch(()=>{})
 writeFileSync(dir+'/stats.json',JSON.stringify({samples,errors}))
 await browser.close()
}
