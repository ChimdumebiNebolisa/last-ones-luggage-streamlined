import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { driver } from './flight-driver.mjs'
import { run } from './race-sweep.ts'

const [, ,base,dir,section='all']=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const context=await browser.newContext({viewport:['apron','showroom','gates','barrage','overtake','finals'].includes(section)?{width:1920,height:1080}:{width:1280,height:720}})
const page=await context.newPage(),d=driver(page),errors=[]
page.on('pageerror',e=>errors.push(e.message))
await d.clock()
const click=id=>d.click('#'+id)
async function film(name,frames,action=()=>d.jump(1000/20),fps=20){
  const video=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-i','-','-c:v','libx264','-threads','3','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','faststart',dir+'/'+name+'.mp4'],{stdio:['pipe','ignore','gates']})
  const end=once(video,'close')
  try{
    for(let i=0;i<frames;i++){
      await action(i)
      const frame=await page.screenshot({type:'jpeg',quality:96})
      if(i===12 || i===frames-2)writeFileSync(dir+'/'+name+'-'+i+'.jpg',frame)
      if(!video.stdin.write(frame))await once(video.stdin,'drain')
    }
  }finally{video.stdin.end();assert.equal((await end)[0],0)}
  console.log(name,frames,await d.current(),errors)
}
async function home(){
  await page.goto(base)
  await d.wait('home')
  console.log(await page.locator('main').evaluate(m=>({...m.dataset})))
}
try{
  await home()
  if(section==='finals'){
    await page.evaluate(()=>document.fonts.ready)
    await click('tutorial')
    await click('lesson4')
    await page.evaluate(()=>{for(let i=0;i<110;i++)advanceTime(200)})
    assert.equal(await page.getAttribute('#lessonNote','data-action'),'special')
    const tick=await page.getAttribute('#play','data-tick')
    await click('showStep')
    await click('showLap')
    const captions=[]
    await film('15-two-laps',210,async frame=>{
      await d.jump(1000/30)
      const text=await page.textContent('#demoText')
      if(captions.at(-1)?.text!==text)captions.push({frame,text})
    },30)
    assert.match(captions[0].text,/All four/)
    assert.match(captions.at(-1).text,/Carrie On .10/)
    await click('deskBack')
    await click('resume')
    assert.equal(await page.getAttribute('#play','data-tick'),tick)
    writeFileSync(dir+'/captions.json',JSON.stringify({tick,captions}))
  }
  if(section==='barrage'){
    await page.evaluate(()=>document.fonts.ready)
    await click('garage')
    await click('lost')
    await click('info2')
    const captions=[]
    await film('14-barrage',360,async frame=>{
      if(frame===120 || frame===240)await click('variant')
      await d.jump(1000/30)
      if(frame%120===65)captions.push(await page.textContent('#demoPhase'))
    },30)
    assert.match(captions[0],/suitcase hit/)
    assert.match(captions[1],/dodged/)
    assert.match(captions[2],/protected/)
    writeFileSync(dir+'/outcomes.json',JSON.stringify(captions))
    console.log(captions)
  }
  if(section==='showroom'){
    await page.evaluate(()=>document.fonts.ready)
    await click('garage')
    await film('10-inspection',200,async i=>{
      if(i%50===0){
        await click('pilot'+i/50)
        await click('body'+(3-i/50))
      }
      await d.jump(50)
    })
    await film('11-preview',360,async i=>{
      if(i%60===0){
        await click('road'+i/60)
        await page.locator('.route').evaluate(n=>n.scrollIntoView({block:'nearest'}))
      }
      await d.jump(50)
    })
    assert.equal(await d.current(),'desk')
  }
  if(section==='apron'){
    await page.evaluate(()=>document.fonts.ready)
    await film('08-apron',190)
    await d.jump(35001)
    assert(await page.isVisible('#demo'))
    await film('09-takeover',124,async i=>{
      if(i===55)await page.evaluate(()=>{document.querySelector('#start').click();document.querySelector('#openRace').click()})
      await d.jump(50)
    })
    assert.equal(await d.current(),'play')
  }
  if(section==='all'||section==='lesson'){
    await click('tutorial');await click('lesson5')
    await film('01-mirror',194,async i=>{
      if(i===45)await page.keyboard.down('c')
      if(i===92)await page.keyboard.down('Space')
      if(i===96)await page.keyboard.up('Space')
      if(i===103)await page.keyboard.up('c')
      await d.jump(50)
    })
    assert.equal(await page.textContent('#grade'),'Cleared')
    await home()
  }
  if(section==='all'||section==='tour'){
    await film('02-home',80)
    await click('garage')
    await click('pilot2');await click('body3')
    await film('03-garage',160,async i=>{
      if(i%50===0 && i<150){await click('road'+(3+i/50));await page.locator('#road'+(3+i/50)).evaluate(el=>el.scrollIntoView({block:'nearest'}))}
      await d.jump(50)
    })
    await click('lost');await click('itemsTab');await click('info9')
    await page.locator('#replayDemo').evaluate(el=>el.scrollIntoView({block:'nearest'}))
    await film('04-gate-change',160,async i=>{
      if(i===80)await click('replayDemo')
      await d.jump(25)
    })
    await home()
  }
  if(['all','race','gates','overtake'].includes(section)){
    const trace=run(section==='overtake'?8:5,9,true)
    assert.equal(trace.place,1)
    await page.evaluate(()=>{document.querySelector('#start').click();document.querySelector('#openRace').click()})
    if(section!=='gates' && section!=='overtake')await film('05-lights',60,async()=>{
      if(await d.current()==='grid')await d.jump(50)
    })
    await d.ready()
    await page.evaluate(trace=>{window.actions=new Map(trace.map(([t,...a])=>[t,a]));window.lastKeys=[0,0,0,0]},trace.trace)
    const move=n=>page.evaluate(n=>{
      for(let i=0;i<n;i++){
        const t=Number(document.querySelector('#play').dataset.tick),a=window.actions.get(t)
        if(a && document.querySelector('main').dataset.state==='play'){
          const [s,b,item]=a
          const next=[+(s===-1),+(s===1),b,item]
          ;['ArrowLeft','ArrowRight','ShiftLeft','Space'].forEach((code,j)=>{
            if(window.lastKeys[j]!==next[j])dispatchEvent(new KeyboardEvent(next[j]?'keydown':'keyup',{code,key:code,bubbles:true}))
          })
          window.lastKeys=next
        }
        advanceTime(1000/60+.000001)
      }
    },n)
    if(section==='overtake'){
      const events=[]
      await page.evaluate(()=>document.fonts.ready)
      for(let n=2580;n>0;n-=30)await move(Math.min(n,30))
      await film('16-last-shield',282,async frame=>{
        await move(2)
        const row=await page.evaluate(()=>({
          tick:+document.querySelector('#play').dataset.tick,state:document.querySelector('main').dataset.state,
          warning:document.querySelector('#danger').textContent,impact:document.querySelector('#cue').getAttribute('aria-label')
        }))
        const prior=events.at(-1)
        if(prior?.state!==row.state || prior.warning!==row.warning || prior.impact!==row.impact)events.push({...row,frame})
      },30)
      assert(events.some(e=>e.warning.includes('Incoming bag')))
      assert(events.some(e=>e.impact?.includes('Blocked')))
      writeFileSync(dir+'/events.json',JSON.stringify({events,trace:trace.trace}))
    }else if(section==='gates'){
      const ledger=[]
      const tick=async()=>Number(await page.getAttribute('#play','data-tick'))
      for(const [name,start,frames,stage] of [['12-first-cut',846,270,'1'],['13-second-cut',1664,309,'2']]){
        for(let n=start-await tick();n>0;n-=30)await move(Math.min(n,30))
        assert.equal(await tick(),start)
        const clip=[]
        await film(name,frames,async i=>{
          await move(2)
          const sample=await page.locator('#play').evaluate(el=>({tick:+el.dataset.tick,boost:el.dataset.boost,stage:el.dataset.stage}))
          assert.equal(sample.tick,start+2*(i+1))
          if(sample.stage!==clip.at(-1)?.stage || sample.boost!==clip.at(-1)?.boost)clip.push({...sample,frame:i})
        },30)
        assert(clip.some(t=>t.stage===stage))
        ledger.push({name,start,frames,clip})
        writeFileSync(dir+'/actions.json',JSON.stringify({seed:9,policy:5,trace:trace.trace,ledger},null,2))
      }
      for(let n=Math.ceil(trace.time*60)-await tick();n>0;n-=20)await move(Math.min(20,n))
    }else await film('06-boarding',Math.ceil(trace.time*20)+105,()=>move(3))
    assert.equal(await page.textContent('#finish'),'1st: '+trace.time.toFixed(3)+' s')
    if(section!=='gates' && section!=='overtake'){await click('next');await film('07-handoff',55)}
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
