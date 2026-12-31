import { chromium } from 'playwright'
import { mkdirSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { driver } from './flight-driver.mjs'
import { pilot,run } from './race-sweep.ts'
import { Race } from '../src/race/sim.ts'
import { drive } from './race-inputs.mjs'
import { key } from '../src/race/records.ts'

const base=process.argv[2]??'http://127.0.0.1:4174/'
const dir='output/controls-'+Date.now()
mkdirSync(dir,{recursive:true})
console.log(dir)
const browser=await chromium.launch({channel:'chromium'})
const errors=[],results=[]
const {trace}=run(0,9,true)
const winningRace=new Race()
while(!winningRace.result)winningRace.step(pilot(winningRace,5))
assert.equal(winningRace.place,1)
async function win(page){
  await page.evaluate(()=>window.pressed=[])
  return drive(page,winningRace.replay.commands,winningRace.tick+1)
}
const url=mode=>new URL('?graphics='+mode,base).href
const wait=(page,fn,arg)=>page.waitForFunction(fn,arg,{polling:45,timeout:35000})
async function open(context,mode){
  const p=await context.newPage()
  p.on('pageerror',e=>errors.push(e.message))
  const d=driver(p)
  await d.clock()
  await p.addInitScript(()=>{
    window.pad={axes:[0],connected:true,buttons:Array.from({length:16},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]})
    HTMLMediaElement.prototype.play=()=>Promise.reject(new DOMException('blocked','NotAllowedError'))
  })
  await p.goto(url(mode))
  await wait(p,()=>document.querySelector('main').dataset.state==='home')
  return {p,d}
}
async function steer(p,end=2300){
  await p.evaluate(({trace,end})=>{
    let tick=0,dir=0
    const move=goal=>{
      while(tick<goal && document.querySelector('main').dataset.state==='play'){
        const delta=Math.min(14,goal-tick)
        advanceTime(delta*1000/60)
        tick+=delta
      }
    }
    const key=(u,type)=>{
      if(!u) return
      const code=u<0?'ArrowLeft':'ArrowRight'
      dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true}))
    }
    for(const [at,u] of trace){
      if(at>=end) break
      move(at)
      key(dir,'keyup');key(u,'keydown');dir=u
    }
    move(end)
    key(dir,'keyup')
  },{trace,end})
}
const slots=p=>p.evaluate(()=>[play.dataset.item,play.dataset.boost])
const snap=(p,name)=>p.screenshot({path:dir+'/'+name+'.jpg',quality:84})
try {
  const context=await browser.newContext({hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:2})
  const {p,d}=await open(context,'balanced')
  await d.renderer('balanced')
  await snap(p,'phone-home')
  await d.startStandard()
  await steer(p)
  assert.deepEqual(await slots(p),['1','1'])
  const touch=await context.newCDPSession(p)
  const points=await p.evaluate(()=>['right','item','special','mirror'].map((id,i)=>{
    const b=document.getElementById(id).getBoundingClientRect()
    if(b.width<44 || b.height<44) throw Error('Touch size')
    return {x:b.left+b.width/2,y:b.top+b.height/2,id:i+1}
  }))
  const startD=Number(await p.getAttribute('#play','data-d'))
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points})
  await d.jump(200)
  assert.deepEqual(await slots(p),['0','0'])
  assert(Number(await p.getAttribute('#play','data-d'))>startD)
  assert.equal(await p.getAttribute('#play','data-rear'),'true')
  await snap(p,'simultaneous')
  await touch.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  assert.equal(await p.locator('#steer .held').count(),0)
  for(const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1280,720],[1366,768],[1920,1080]]){
    await p.setViewportSize({width,height})
    await d.jump(34)
    const info=await p.evaluate(()=>{
      const c=document.querySelector('canvas')
      const gl=c.getContext('webgl2')
      const pixel=new Uint8Array(4)
      advanceTime(17)
      gl.readPixels(c.width/2,c.height/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
      return {w:c.width,h:c.height,rgb:[...pixel].slice(0,3),renderer:document.querySelector('main').dataset.renderer}
    })
    assert.equal(info.w,Math.round(Math.min(width*2,1440,1440*Math.sqrt(width/height*9/16))))
    assert(info.rgb.some(c=>c>0))
    results.push({width,height,...info})
    await snap(p,width+'x'+height)
  }
  console.log('Multitouch, cancel, seven viewport sizes and painted buffers passed')
  await p.evaluate(()=>document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext())
  await d.wait('paused')
  await d.renderer('legacy')
  await d.click('#retry')
  await d.jump(251)
  await d.wait('paused')
  await d.click('#back')
  await d.click('#settings')
  for(const tier of ['low','high','auto','legacy']){
    await p.locator('#graphics').selectOption(tier)
    await wait(p,m=>document.querySelector('main').dataset.renderer===m,tier==='auto'?'balanced':tier)
    assert.equal(await p.locator('canvas').count(),1)
  }
  await d.click('#closeOptions')
  const pad=async (...codes)=>p.evaluate(codes=>{
    pad.buttons.forEach((b,i)=>b.pressed=codes.includes(i))
    advanceTime(20)
  },codes)
  await pad(0)
  await d.ready()
  await d.wait('play')
  await pad()
  await d.click('#pause')
  await pad(9)
  await d.wait('play')
  await pad()
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await d.wait('paused')
  await d.click('#retry')
  await steer(p)
  assert.deepEqual(await slots(p),['1','1'])
  await pad(0,2,14,5)
  assert.deepEqual(await slots(p),['0','0'])
  await p.evaluate(()=>{window.pad.connected=false;dispatchEvent(new Event('gamepaddisconnected'))})
  await d.jump(30)
  await p.keyboard.press('Escape')
  await d.click('#back')
  await d.startStandard()
  await steer(p)
  await p.keyboard.down('Space')
  await p.keyboard.down('Shift')
  await d.jump(20)
  assert.deepEqual(await slots(p),['0','0'])
  await p.keyboard.up('Space')
  await p.keyboard.up('Shift')
  await p.keyboard.press('Escape')
  assert.equal(await d.current(),'paused')
  console.log('Graphics loss, tier changes, focus, controller and keyboard passed')
  await context.close()

  const c=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'})
  const screen=await c.newPage()
  const a=await open(c,'legacy'),b=await open(c,'legacy')
  for(const player of [a,b]){
    await player.p.bringToFront()
    await player.d.startStandard()
    await win(player.p)
    assert.match(await player.p.textContent('#finish'),/^1st/)
  }
  await Promise.all([a,b].map(async({p},i)=>{
    await p.evaluate(i=>{
      initials.value=i?'TWO':'ONE'
      record.requestSubmit()
      record.requestSubmit()
    },i)
    await wait(p,()=>saved.textContent)
  }))
  await wait(a.p,k=>JSON.parse(localStorage.getItem(k)).length===2,key)
  await screen.goto(new URL('?display',base).href)
  await wait(screen,()=>document.querySelectorAll('li').length===6)
  await screen.reload()
  await wait(screen,()=>document.querySelectorAll('li').length===6)
  await b.d.click('#next')
  await a.d.click('#next')
  await wait(screen,()=>document.querySelector('p').textContent==='Next player')
  // Hand off in the same task as submit, before IndexedDB can complete.
  await a.d.startStandard()
  await win(a.p)
  await a.p.evaluate(()=>{
    initials.value='OLD'
    record.requestSubmit()
    document.querySelector('#next').click()
  })
  await wait(b.p,k=>JSON.parse(localStorage.getItem(k)).some(r=>r.name==='OLD'),key)
  await a.d.wait('home')
  assert.equal(await a.p.inputValue('#initials'),'')
  assert.equal(await a.p.textContent('#saved'),'')
  assert.equal(await a.p.evaluate(k=>sessionStorage.getItem(k+':session'),key),null)
  await a.p.close()
  await b.p.close()
  await wait(screen,()=>document.querySelector('p').textContent.includes('Waiting'))
  await c.close()
  console.log('Simultaneous writes, duplicate save, delayed handoff, late join, reload, reset and expiry passed')

  const blocked=await browser.newContext({reducedMotion:'reduce'})
  await blocked.addInitScript(()=>{
    for(const k of ['localStorage','sessionStorage','indexedDB','BroadcastChannel'])
      Object.defineProperty(window,k,{get(){throw Error('Denied')}})
  })
  const guest=await open(blocked,'legacy')
  await guest.d.startStandard()
  await win(guest.p)
  await guest.d.click('#save')
  await wait(guest.p,()=>saved.textContent.includes('tab only'))
  await guest.p.goto(new URL('?display',base).href)
  await wait(guest.p,()=>document.body.textContent.includes('unavailable'))
  await blocked.close()
  assert.deepEqual(errors,[])
  console.log('Blocked storage, audio refusal and no channel passed')
}finally{
  writeFileSync(dir+'/checks.json',JSON.stringify({results,errors}))
  await browser.close()
}
