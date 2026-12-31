import assert from 'node:assert/strict'
import { COURSE } from '../src/courses.ts'
import { inputs, routes } from './relay.ts'

export function driver(page) {
  // Test-only frame clock. Drive the normal RAF loop, including the frame that
  // ends each pass. Nothing in the game special-cases this clock or these inputs.
  const clock=(afterLoad=false)=>{
    const freeze=late=>{
      let now=late?performance.now():0, pending=[]
      performance.now=()=>now
      window.requestAnimationFrame=fn=>pending.push(fn)
      window.advanceTime=ms=>{
        now+=ms
        const work=pending
        pending=[]
        for(const fn of work)fn(now)
      }
    }
    return afterLoad?page.evaluate(freeze,true):page.addInitScript(freeze,false)
  }

  const jump=ms=>page.evaluate(ms=>window.advanceTime(ms),ms)
  const wait=state=>page.waitForFunction(s=>document.querySelector('main')?.dataset.state===s,state,{polling:35,timeout:16000})
  const renderer=mode=>page.waitForFunction(m=>document.querySelector('main')?.dataset.renderer===m,mode,{polling:35,timeout:16000})
  async function ready(){
    for(let i=0;i<300;i++){
      if(await current()!=='grid')return
      await jump(i<4?1000/60:100)
      if(i<4)await page.waitForTimeout(5)
    }
    throw Error('Grid failed to launch')
  }
  const click=async selector=>{
    const selection=selector.match(/^#(pilot|body|road)\d+$/)?.[1]
    if(selection && !await page.locator(selector).isVisible()){
      // Follow the real, visible setup tab before selecting the hidden choice.
      const tab='#select'+({pilot:'Driver',body:'Vehicle',road:'Track'}[selection])
      await page.locator(tab).evaluate(b=>{if(!b.offsetWidth || b.disabled)throw Error('Setup tab unavailable '+b.id);b.click()})
      assert.equal(await page.locator(tab).getAttribute('aria-pressed'),'true')
    }
    await page.locator(selector).evaluate(b=>{
    if(!b.offsetWidth || b.disabled)throw Error('Button unavailable '+b.id)
      b.click()
    })
    if(await page.locator("#play").count()) await ready()
  }
  const current=()=>page.getAttribute('main','data-state')
  async function startStandard(){
    await click('#start')
    await click('#openRace')
  }
  async function select(course){
    await click('#circuits')
    await click('[data-chapter="'+(course.chapter-1)+'"]')
    assert.equal(await page.locator('#routes button').count(),5)
    await click('[data-course="'+course.key+'"]')
  }
  async function steer(fixture,course,from,to){
    return page.evaluate(({inputs,n,from,to})=>{
      const main=document.querySelector('main'), f=document.querySelector('#flight')
      const key=u=>u===1?'ArrowRight':'ArrowLeft'
      const send=(type,u)=>window.dispatchEvent(new KeyboardEvent(type,{key:key(u),code:key(u),bubbles:true}))
      const commands=inputs.flatMap((actions,p)=>actions.map(([t,u])=>[p*(n+24)+t,u]))
      const variants=new Set(), peaks=[]
      let held=0, tick=from
      const moveTo=goal=>{
        while(tick<goal && main.dataset.state==='play'){
          const step=Math.min(goal-tick,14)
          window.advanceTime(step*1000/60+((tick===0 || tick===n+24 || tick===2*(n+24))?.0001:0))
          tick+=step
          variants.add(main.dataset.renderer)
          const info=document.querySelector('canvas')?.dataset.resources
          if(info){
            const resources=JSON.parse(info)
            if(!peaks.length || resources.receivers>peaks[0].receivers)peaks[0]=resources
          }
        }
      }
      for(const [time,u] of commands){
        if(time<from){held=u;continue}
        if(time>=to)break
        moveTo(time)
        if(main.dataset.state!=='play') break
        if(held)send('keyup',held)
        if(u)send('keydown',u)
        held=u
      }
      moveTo(to)
      return {state:main.dataset.state,variant:f.dataset.variant,pass:f.dataset.pass,tick:f.dataset.tick,
        score:Number(document.querySelector('#score').textContent),gate:f.dataset.gate,renderers:[...variants],
        reason:document.querySelector('#why').textContent,resources:peaks[0],canvases:document.querySelectorAll('#art canvas').length}
    },{inputs:fixture.steer,n:course.ticks,from,to})
  }
  async function replay(n,full){
    assert.equal(await current(),'replay')
    if(full) await page.evaluate(n=>{
      for(let i=0;i<n;i+=12)window.advanceTime(Math.min(12,n-i)*1000/60+.00001)
    },n)
    else await click('#skip')
    assert.equal(await current(),'result')
  }

  async function play(id='A',from=0,to,route=0,offset=0){
    const course=COURSE[id]
    const choices=routes(course).at(route).choices
    return steer({steer:inputs(course,choices,0,offset)},course,from,to??(3*course.ticks+48))
  }
  return {ready,clock,jump,wait,renderer,click,current,startStandard,select,steer,replay,play}
}
