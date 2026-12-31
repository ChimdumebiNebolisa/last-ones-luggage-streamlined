import {chromium} from 'playwright'
import {build} from 'esbuild'
import assert from 'node:assert/strict'

// Use a real browser audio graph with a silent master, no network or music.
const script=await build({entryPoints:['src/sound.ts'],format:'iife',globalName:'audioTest',bundle:true,write:false})
const browser=await chromium.launch({channel:'chromium'})
try{
  const page=await browser.newPage()
  await page.setContent('<button id="sound"></button>')
  await page.addScriptTag({content:script.outputFiles[0].text})
  const results=await page.evaluate(async()=>{
    const links=new Map(),ended=[],targets=[]
    const connect=AudioNode.prototype.connect,disconnect=AudioNode.prototype.disconnect
    AudioNode.prototype.connect=function(dest,...args){
      links.set(this,dest)
      return connect.call(this,dest,...args)
    }
    AudioNode.prototype.disconnect=function(...args){
      links.delete(this)
      return disconnect.call(this,...args)
    }
    const set=AudioParam.prototype.setTargetAtTime
    AudioParam.prototype.setTargetAtTime=function(value,...args){
      if(value>100)targets.push(value)
      return set.call(this,value,...args)
    }
    const button=document.querySelector('button'),sound=audioTest.flightSound(button)
    sound.set('master',0)
    sound.unlock()
    const active=[...links.keys()].filter(n=>n instanceof OscillatorNode)
    const tone=active[0]
    await tone.context.resume()
    const next=async(cancel)=>{
      const prior=new Set(links.keys())
      sound.race('ready')
      const osc=[...links.keys()].find(n=>n instanceof OscillatorNode&&!prior.has(n))
      const gain=links.get(osc)
      const end=new Promise(resolve=>osc.addEventListener('ended',resolve,{once:true}))
      if(cancel)sound.clearRace()
      await end
      ended.push({cancel,osc:links.has(osc),gain:links.has(gain)})
    }
    await next(false)
    await next(true)
    sound.clearRace()
    for(const speed of [0,.05,.06,.07,0])sound.steer(speed)
    const engine=links.has(tone)
    button.click()
    const count=links.size
    sound.race('hit')
    const muted=count===links.size
    await tone.context.close()
    return {ended,engine,muted,targets}
  })
  console.log(JSON.stringify(results))
  assert(results.engine && results.muted)
  assert(results.ended.every(r=>!r.osc&&!r.gain),'An ended race effect was still connected')
  assert.deepEqual(results.targets,[148,790,220,2060,148,790])
}finally{await browser.close()}
