import {chromium} from 'playwright'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {driver} from './flight-driver.mjs'
import assert from 'node:assert/strict'
const [,,url,dir,source,trial='6']=process.argv
const replay=JSON.parse(readFileSync(source,'utf8')).runs[+trial]
const b=await chromium.launch({channel:'chromium'})
mkdirSync(dir,{recursive:true})
try{
  const p=await b.newPage({viewport:{width:1280,height:720}})
  const d=driver(p),session=await p.context().newCDPSession(p)
  await d.clock()
  await session.send('DOM.enable')
  await session.send('CSS.enable')
  await session.send('Performance.enable')
  await p.goto(url)
  await d.wait('home')
  await p.evaluate(()=>document.fonts.ready)
  await d.startStandard()
  await p.evaluate(actions=>{
    window.stepTo=n=>{
      const play=document.getElementById('play')
      while(+play.dataset.tick<n){
        const t=+play.dataset.tick
        for(const [tick,key,down] of actions){
          if(tick!==t)continue
          dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:key,key,bubbles:true}))
        }
        advanceTime(1000/60+.000001)
        if(+play.dataset.tick!==t+1)throw Error('Replay diverged at '+t)
      }
      return {tick:play.dataset.tick,s:play.dataset.s,stage:play.dataset.stage,notice:document.getElementById('notice').innerText}
    }
  },replay.actions)
  const metrics=async()=>Object.fromEntries((await session.send('Performance.getMetrics')).metrics.filter(m=>['LayoutDuration','LayoutCount','RecalcStyleDuration','ScriptDuration','Nodes','TaskDuration'].includes(m.name)).map(m=>[m.name,m.value]))
  const before=await p.evaluate(n=>stepTo(n),replay.tick-1)
  const first=await metrics()
  const cut=await p.evaluate(n=>stepTo(n),replay.tick)
  await p.waitForTimeout(730)
  const after=await metrics()
  const {root}=await session.send('DOM.getDocument')
  const fonts={}
  for(const selector of ['#pack','#notice']){
    const {nodeId}=await session.send('DOM.querySelector',{nodeId:root.nodeId,selector})
    fonts[selector]=(await session.send('CSS.getPlatformFontsForNode',{nodeId})).fonts
  }
  const delta=Object.fromEntries(Object.entries(after).map(([k,v])=>[k,v-first[k]]))
  console.log(JSON.stringify({before,cut,delta,fonts}))
  await p.screenshot({path:dir+'/gate.jpg',quality:96})
  writeFileSync(dir+'/event.json',JSON.stringify({before,cut,delta,fonts},null,2))
  assert.equal(cut.stage,'1')
  assert.equal(before.stage,'0')
  assert(cut.notice)
  assert.equal(+cut.s,replay.samples.at(-1).s)
  assert(fonts['#notice'].every(f=>f.isCustomFont),'Gate notice uses a system fallback at the safety cut')
}finally{await b.close()}
