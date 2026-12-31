import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { driver } from './flight-driver.mjs'
import { Race } from '../src/race/sim.ts'
import { openSetup } from '../src/race/cup.ts'
import { target } from './race-matrix.ts'
import { drive } from './race-inputs.mjs'

const [, ,base,dir,startRoad='1',lastRoad='5']=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const context=await browser.newContext({viewport:{width:1920,height:1080}})
const page=await context.newPage(),d=driver(page),errors=[]
page.on('pageerror',e=>errors.push(e.message))
await d.clock()
const click=id=>d.click('#'+id)
async function film(name,frames,action){
  const video=spawn('ffmpeg',['-loglevel','error','-y','-f','image2pipe','-framerate','30','-i','-','-c:v','libx264','-threads','3','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','faststart',dir+'/'+name+'.mp4'],{stdio:['pipe','ignore','inherit']})
  const end=once(video,'close')
  try{
    for(let i=0;i<frames;i++){
      await action(i)
      const frame=await page.screenshot({type:'jpeg',quality:97})
      if(i===12 || i===frames-2)writeFileSync(dir+'/'+name+'-'+i+'.jpg',frame)
      if(!video.stdin.write(frame))await once(video.stdin,'drain')
    }
  }finally{video.stdin.end();assert.equal((await end)[0],0)}
  console.log(name,frames,await d.current(),errors)
}

const plans=[
  ['carousel',415,1,1],
  ['connection',889,2,0],
  ['terminal',421,3,2],
  ['frozen',284,1,0],
  ['shopping',621,0,3]
]
try{
  await page.goto(base)
  await d.wait('home')
  await d.renderer('balanced')
  for(let road=Number(startRoad);road<=Number(lastRoad);road++){
    const [name,metres,pilot,body]=plans[road-1]
    await click('garage')
    await click('pilot'+pilot)
    await click('body'+body)
    await click('road'+road)
    await click('openRace')
    const seed=Number(await page.getAttribute('#play','data-seed'))
    let r,from
    for(let n=0;n<32;n++){
      r=new Race(openSetup({road,seed,driver:pilot,body}))
      from=0
      while(!r.result){
        if(!from && r.player.s>metres)from=r.tick
        r.step({steer:target(r),boost:r.tick>=r.player.ready+Math.floor(n/8)*16 && r.tick%6===0,item:r.tick%(3+n%8*6)===0})
      }
      if(from && r.tick>from+480)break
    }
    assert(from && r.tick>from+480)
    const trace=r.replay.commands
    writeFileSync(dir+'/'+name+'.json',JSON.stringify({seed,pilot,body,road,metres,from,end:from+480,trace}))
    await page.evaluate(()=>window.pressed=[])
    const view=await drive(page,trace,from)
    assert.equal(+view.tick,from)
    await page.evaluate(commands=>window.actions=new Map(commands.map(([tick,...pair])=>[tick,pair])),trace)
    await film(name,240,()=>page.evaluate(()=>{
      for(let i=0;i<2;i++){
        const t=Number(document.querySelector('#play').dataset.tick),a=window.actions.get(t)
        if(a){
          const [s,f]=a
          const next=[s===-1,s===1,!!(f&1),!!(f&2)]
          ;['ArrowLeft','ArrowRight','ShiftLeft','Space'].forEach((code,j)=>{
            if(window.pressed[j]!==next[j])dispatchEvent(new KeyboardEvent(next[j]?'keydown':'keyup',{code,key:code,bubbles:true}))
          })
          window.pressed=next
        }
        advanceTime(1000/60+.000001)
      }
    }))
    assert.equal(+(await page.getAttribute('#play','data-tick')),from+480)
    assert.deepEqual(errors,[])
    await click('pause')
    await click('back')
  }
}finally{await browser.close()}
