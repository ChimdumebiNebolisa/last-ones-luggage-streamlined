import {Race,roster} from '../src/race/sim.ts'
import {pilot} from './race-sweep.ts'
import {items} from '../src/race/items.ts'
const trips=[]
for(const index of [0,7,8]){
  const r=new Race(),timeline=[]
  let cue,until=0
  while(!r.result){
    const action=pilot(r,index)
    r.step(action)
    const incoming=r.facts.filter(e=>e.source>0 && e.target===0 && ['hit','shielded','resisted','assisted'].includes(e.outcome))
    if(incoming.length){
      cue=incoming.at(-1)
      until=r.tick+64
    }
    if(r.tick>=until)cue=undefined
    const previous=timeline.at(-1)
    if(!r.result && (incoming.length || previous?.cue && !cue || r.facts.some(e=>e.target!==0 && ['hit','assisted','shielded'].includes(e.outcome)))){
      timeline.push({tick:r.tick,s:r.player.s,stage:r.judge.stage,cue,events:[...r.facts]})
    }
  }
  trips.push({index,commands:r.replay.commands,timeline})
}
import {driver} from './flight-driver.mjs'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
writeFileSync(dir+'/timeline.json',JSON.stringify(trips))
const b=await chromium.launch({channel:'chromium'})
try{
  const p=await b.newPage({viewport:{width:1280,height:720}})
  const errors=[],seen=new Set()
  p.on('pageerror',e=>errors.push(e.message))
  const d=driver(p)
  await d.clock()
  await p.goto(url)
  await d.wait('home')
  for(const {index,commands,timeline} of trips){
    await d.startStandard()
    assert.equal(await p.getAttribute('#cue','aria-label'),null)
    await p.evaluate(()=>{window.held=[false,false,false,false]})
    for(const sample of timeline){
      const row=await p.evaluate(({commands,end})=>{
        const play=document.querySelector('#play'),cue=document.querySelector('#cue')
        let tick=Number(play.dataset.tick)
        function move(to){
          while(tick<to){
            const n=Math.min(to-tick,12)
            advanceTime(n*1000/60)
            tick+=n
          }
        }
        for(const [at,steer,flags] of commands){
          if(at<tick || at>=end)continue
          move(at)
          for(const [i,code] of ['ArrowLeft','ArrowRight','ShiftLeft','Space'].entries()){
            const down=[steer<0,steer>0,!!(flags&1),!!(flags&2)][i]
            if(window.held[i]===down)continue
            dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code,bubbles:true}))
            window.held[i]=down
          }
        }
        move(end)
        return {tick:Number(play.dataset.tick),s:Number(play.dataset.s),label:cue.getAttribute('aria-label'),text:cue.textContent,
          activation:Number(cue.dataset.activation),outcome:cue.dataset.outcome,source:Number(cue.dataset.source),icons:cue.children.length,
          status:document.querySelector('#status').textContent}
      },{commands,end:sample.tick})
      const f=sample.cue
      assert.equal(row.tick,sample.tick)
      assert.equal(row.s,sample.s)
      assert.equal(row.icons,f?3:0)
      assert.equal(row.label,f?roster[f.source].name+', '+items[f.item]+': '+f.effect:null)
      if(!f)continue
      assert.equal(row.text,'')
      assert.equal(row.outcome,f.outcome)
      assert.equal(row.activation,f.activation)
      assert.equal(row.source,f.source)
      const key=f.outcome+'-'+f.item
      if(seen.has(key))continue
      if(f.outcome==='assisted')assert.match(row.status,/Help/)
      seen.add(key)
      await p.screenshot({path:dir+'/'+key+'.jpg',quality:94})
    }
    await d.click('#pause')
    await d.click('#back')
    await d.wait('home')
    console.log('Policy',index,timeline.length,'event and expiry checks')
  }
  for(const key of ['assisted-5','hit-5','hit-3','shielded-3'])assert(seen.has(key),key)
  assert.deepEqual(errors,[])
  console.log('No unrelated strip, exact source and activation, accessible text, expiry and fresh starts passed')
}finally{await b.close()}
