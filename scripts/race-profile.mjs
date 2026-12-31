import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync,writeFileSync } from 'node:fs'
import { cpus,version,totalmem,freemem } from 'node:os'
import { execFileSync } from 'node:child_process'
import { roads } from '../src/race/course.ts'

const [, ,base='http://127.0.0.1:4174/?graphics=balanced',solo='5',spectators='3',size='1280x720',duration='0']=process.argv
const [width,height]=size.split('x').map(Number)
const viewport={width,height},seconds=Number(duration),disabled=process.env.NO_PICKUPS==='1'
const dir='output/race-profiles/'+Date.now()
mkdirSync(dir,{recursive:true})
let url=base,server
// Build a separate development control. There is no gameplay switch in the public bundle.
if(disabled){
  // Exit the compiler process before measuring the first race.
  const outDir=dir+'/control'
  execFileSync(process.execPath,['scripts/race-control.mjs',outDir],{stdio:'inherit'})
  const {preview}=await import('vite')
  server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:4182,strictPort:true}})
  url=base.replace(new URL(base).origin,'http://127.0.0.1:4182')
}
const browser=await chromium.launch({channel:'chromium'})
// Same seed and target line for both builds. Correct from the HUD when items or frame pacing
// change position. Keep every actual key transition so each run can be replayed by tick.
const index=Number(process.env.ROAD||0),road=roads[index]
// Standard stays on its fixed grid. On open courses use the same legal
// selection in both windows and keep the actual randomly assigned seed.
const body=[0,0,2,0,2,1][index]
const line=Array.from({length:road.length+1},(_,s)=>{
  if(!index)return s>455 && s<566?4.22:s>800 && s<945?-1.65:
    s>945 && s<992?.1:Math.sign(road.segment(s+13).turn)*4.3
  let x=Math.sign(road.segment(s+16).turn)*3.7
  for(const [a,b,c] of road.belts)if(s>a-23 && s<b+11)x=c
  for(const [a,c] of road.jumps)if(s>a-38 && s<a+35)x=c
  if(road.separated(s+15))x=-4.6
  for(const [a,side] of road.bags)if(a>s-3 && a<s+20 && Math.abs(x-side)<1.52)x+=x<side?-1.86:1.86
  for(const [a,b,side] of road.slicks)if(s>a-13 && s<b && x*side>2.45)x=1.72*side
  return x
})
const report={revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),cpu:cpus()[0].model,
  os:version(),memory:totalmem(),viewport,url,disabled,browser:browser.version(),course:road.name,body,line,seconds,runs:[],errors:[]}
console.log(dir)
function persist(){
  writeFileSync(dir+'/profile.json',JSON.stringify(report))
}
async function prepare(spectator){
  const context=await browser.newContext({viewport})
  let display
  if(spectator){
    display=await context.newPage()
    display.on('pageerror',e=>report.errors.push(e.message))
    await display.addInitScript(()=>{
      window.feed={seen:0,ticks:0,sequence:0,sessions:0,stale:0}
      const BC=BroadcastChannel
      window.BroadcastChannel=class extends BC{constructor(id){super(id);this.addEventListener('message',({data:m})=>{
        if(m.state==='play'){
          const f=window.feed
          if(f.session!==m.session){f.sessions++;f.seen=0;f.session=m.session;f.sequence=0;f.ticks=0}
          if(m.seq<=f.sequence||m.elapsed*60<f.ticks)f.stale++
          f.sequence=m.seq
          f.seen++
          f.ticks=m.elapsed*60
        }
      })}}
    })
    await display.goto(new URL('?display',url).href)
  }
  const page=await context.newPage()
  page.on('pageerror',e=>report.errors.push(e.message))
  await page.addInitScript(()=>{
    const request=window.requestAnimationFrame.bind(window)
    const counts=window.soakCounts={audio:0,scheduled:0,observers:0}
    window.lateFrames=[]
    for(const name of ['ResizeObserver','IntersectionObserver','MutationObserver']){
      const Observer=window[name]
      window[name]=class extends Observer{
        observe(...args){if(!this.active){this.active=true;counts.observers++}return super.observe(...args)}
        disconnect(){if(this.active)counts.observers--;this.active=false;return super.disconnect()}
      }
    }
    window.AudioContext=class extends AudioContext {
      constructor(...args){super(...args);counts.audio++}
    }
    window.requestAnimationFrame=callback=>{
      counts.scheduled++
      return request(time=>{
        counts.scheduled--
        const start=performance.now()
        callback(time)
        const end=performance.now()
        if(end-start>40 || start-time>50){
          const play=document.getElementById('play')
          window.lateFrames.push({start,lag:start-time,work:end-start,tick:play?.dataset.tick,phase:document.querySelector('main')?.dataset.state})
        }
      })
    }
  })
  const then=performance.now()
  await page.goto(url)
  await page.waitForSelector('main[data-state=home]',{timeout:45000})
  const ready=performance.now()-then
  await page.bringToFront()
  await page.evaluate(()=>document.fonts.ready)
  if(index){
    await page.click('#garage')
    await page.click('#selectVehicle')
    await page.click('#body'+body)
    await page.click('#selectTrack')
    await page.click('#road'+index)
  }
  await page.waitForTimeout(800)
  const cdp=await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  return {context,page,ready,cdp,display}
}
async function trial(session,spectator){
  const {page,ready,cdp}=session
  // Record scheduling gaps outside Chromium as well as inside the page. Never
  // subtract these from the measured frame times or reset a paused attempt.
  const host=[]
  let lastHost=Date.now()
  const timer=setInterval(()=>{
    const now=Date.now()
    if(now-lastHost>100)host.push({at:now,ms:now-lastHost,free:freemem()})
    lastHost=now
  },25).unref()
  const metrics=await page.evaluate(line=>new Promise(resolve=>{
    const main=document.querySelector('main'),f=document.querySelector('#play'),canvas=document.querySelector('canvas')
    const gl=canvas.getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info')
    const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null
    const gaps=[],samples=[],actions=[],tiers=new Set(),held=[false,false,false,false]
    const hitches=[],long=[],delays=[]
    let ping=performance.now()
    const pulse=setInterval(()=>{
      const now=performance.now()
      if(now-ping>100)delays.push({at:performance.timeOrigin+now,ms:now-ping})
      ping=now
    },25)
    const animation=[]
    const frames=new PerformanceObserver(list=>{
      for(const f of list.getEntries()){
        if(f.duration<70)continue
        animation.push({at:f.startTime,ms:f.duration,blocked:f.blockingDuration,render:f.renderStart,layout:f.styleAndLayoutStart,
          scripts:f.scripts.map(s=>({at:s.startTime,ms:s.duration,name:s.sourceFunctionName,invoker:s.invoker,layout:s.forcedStyleAndLayoutDuration,pause:s.pauseDuration}))})
      }
    })
    if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'))frames.observe({type:'long-animation-frame'})
    const observer=new PerformanceObserver(list=>long.push(...list.getEntries().map(t=>[t.startTime,t.duration])))
    observer.observe({type:'longtask'})
    const loads=performance.getEntriesByType('resource').reduce((n,r)=>n+r.transferSize,0)
    let grid,go,edgeTick,direction,consumed,last,first,input,moved,previous,peak=0,priorTick=-1,priorD=-1.8
    const start=performance.now()
    const control=(key,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:key,key,bubbles:true}))
    document.querySelector('#'+({desk:'openRace',home:'start',result:'again',paused:'retry'}[main.dataset.state])).click()
    function watch(t){
      const state=main.dataset.state,tick=Number(f.dataset.tick)
      if(state==='grid'||state==='play')grid??=performance.now()
      if(state==='grid' && performance.now()-start<30000)return requestAnimationFrame(watch)
      if(state==='play')go??=performance.now()
      if(last!==undefined){
        gaps.push(t-last)
        if(t-last>100) hitches.push({at:performance.timeOrigin+t,ms:t-last,callbackLag:performance.now()-t,msSinceTimer:performance.now()-ping,tick,visible:!document.hidden,focused:document.hasFocus()})
      }
      last=t
      first??=performance.now()
      if(input!==undefined && tick>edgeTick && Number(f.dataset.command)===direction && Number(f.dataset.steer)*direction>0 && moved===undefined){
        consumed=Number(f.dataset.steerTick)
        moved=performance.now()
      }
      tiers.add(main.dataset.renderer)
      const resource=canvas.dataset.resources
      if(resource!==previous){
        samples.push({tick,s:Number(f.dataset.s),stage:f.dataset.stage,...JSON.parse(resource||'{}')})
        previous=resource
      }
      peak=Math.max(peak,performance.memory?.usedJSHeapSize??0)
      if(state!=='play' || performance.now()-start>(Math.max(0,line.length)/18+12)*1000 && line.length>0){
        for(const key of ['ArrowLeft','ArrowRight','ShiftLeft','Space']) control(key,false)
        const sorted=gaps.slice().sort((a,b)=>a-b)
        const q=p=>sorted[Math.floor((sorted.length-1)*p)]
        clearInterval(pulse)
        // Let the browser finish and report the final long frame before snapshotting.
        const end=performance.now()
        const finalState={state,long,hitches,delays,timeOrigin:performance.timeOrigin,reason:state==='paused'?document.querySelector('#why').textContent:null,
          result:state==='result'?document.querySelector('#finish').textContent:null,tick,stage:f.dataset.stage,actions,tiers:[...tiers],
          seed:f.dataset.seed,body:+f.dataset.body,road:f.dataset.road,rows:+f.dataset.rows,gpu,dpr:devicePixelRatio,width:canvas.width,height:canvas.height,loads,samples,peak,gaps,
          p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),over:[33,50,250].map(n=>gaps.filter(v=>v>n).length),
          started:go!==undefined,grid:grid-start,go:go-grid,edgeTick,direction,consumed,input,moved,firstFrame:first-start,response:moved===undefined?null:moved-input,elapsed:end-start,
          canvases:document.querySelectorAll('canvas').length}
        setTimeout(()=>{
          observer.disconnect()
          frames.disconnect()
          resolve({...finalState,animation,lateFrames:window.lateFrames.splice(0)})
        },80)
        return
      }
      if(tick===priorTick) return requestAnimationFrame(watch)
      const d=Number(f.dataset.d)
      const dx=line[Math.floor(Number(f.dataset.s))]-d-(d-priorD)*12/(tick-priorTick)
      const steer=tick<12 || !line.length?0:Math.abs(dx)<.45?0:Math.sign(dx)
      const boost=line.length>0 && tick%15<5 && !!Number(f.dataset.boost)
      const item=line.length>0 && tick%15<5 && !!Number(f.dataset.item)
      priorTick=tick
      priorD=d
      for(const [i,code] of ['ArrowLeft','ArrowRight','ShiftLeft','Space'].entries()){
        const down=[steer===-1,steer===1,!!boost,!!item][i]
        if(held[i]!==down){
          if(input===undefined && i<2 && down && tick>=12){
            edgeTick=tick;direction=steer;input=performance.now()
          }
          control(code,down)
          actions.push([tick,code,down])
          held[i]=down
        }
      }
      requestAnimationFrame(watch)
    }
    requestAnimationFrame(watch)
  }),process.env.IDLE?[]:line)
  clearInterval(timer)
  const {metrics:values}=await cdp.send('Performance.getMetrics')
  const memory=Object.fromEntries(values.filter(m=>['JSHeapUsedSize','JSEventListeners','Nodes','Documents','TaskDuration','ScriptDuration','LayoutDuration','LayoutCount'].includes(m.name)).map(m=>[m.name,m.value]))
  const counts=await page.evaluate(()=>window.soakCounts)
  const feed=await session.display?.evaluate(()=>({...window.feed,visible:!document.hidden}))
  const row={feed,spectator,ready,...metrics,memory,counts,host,free:freemem()}
  report.runs.push(row)
  persist()
  console.log(report.runs.length,spectator,row.tiers,row.result,row.reason,row.p95,row.p99,row.max,row.response)
  assert.equal(row.canvases,1)
  assert.equal(row.body,body)
  assert.equal(row.road,road.name)
  assert.equal(row.rows,disabled?0:road.rows.length)
  const requested=new URL(url).searchParams.get('graphics')
  if(requested && requested!=='auto') assert.deepEqual(row.tiers,[requested])
}
try{
  if(seconds){
    const session=await prepare(true)
    const start=performance.now()
    do {
      await trial(session,true)
      report.realTime=(performance.now()-start)/1000
      if(report.runs.at(-1).state==='paused') await session.page.waitForTimeout(500)
      else if(seconds && report.runs.at(-1).state==='result' && !index){
        await session.page.click('#next')
        await session.page.waitForSelector('main[data-state=home]')
      }
      persist()
    }while(report.realTime<seconds)
    await session.context.close()
    // A stopped launch has no play snapshot. It still fails the finish check below.
    let starts=0
    for(const row of report.runs){
      if(row.started) starts++
      assert.equal(row.feed.sessions,starts)
      assert.equal(row.counts.scheduled,1)
      assert(row.counts.audio<=1)
    }
  } else {
    for(let i=0;i<Number(solo)+Number(spectators);i++){
      const session=await prepare(i>=Number(solo))
      await trial(session,i>=Number(solo))
      await session.context.close()
    }
  }
  assert.deepEqual(report.errors,[])
  for(const row of report.runs) assert.equal(row.state,'result',row.reason??'Did not finish')
  if(process.env.IDLE) assert(report.runs.every(row=>row.response===null && !row.actions.length && row.state==='result' && !row.result.startsWith('1st')))
  else assert(report.runs.some(row=>row.state==='result' && row.result.startsWith('1st')),'No completed winning sample')
  for(const row of report.runs){
    if(row.spectator) assert(row.feed.seen>5 && row.feed.ticks>60 && row.feed.visible && row.feed.stale===0)
    if(!process.env.IDLE){
      assert.equal(row.stage,'3')
      assert([row.input,row.moved,row.consumed,row.edgeTick,row.response].every(Number.isFinite))
      assert(row.response>=0 && row.moved>=row.input && row.consumed===row.edgeTick+1 && row.consumed<=row.tick)
      assert(row.actions.some(([t,key,down])=>down && t===row.edgeTick && key===(row.direction===1?'ArrowRight':'ArrowLeft')))
    }
    assert.equal(row.over[2],0)
    assert.equal(row.tiers.length,1)
    const cap={high:2160,balanced:1440,low:960,legacy:1440}[row.tiers[0]]
    const expected=Math.round(Math.min(width*row.dpr,cap,cap*Math.sqrt(width/height*9/16)))
    assert.equal(row.width,expected)
    assert.equal(row.height,Math.round(expected*height/width))
    if(row.tiers[0]==='balanced' && width===1280 && height===720){
      assert(row.p95<=20 && row.p99<=33.4 && (process.env.IDLE || row.response<=50),'Frame or response budget exceeded')
    }
  }
}finally{
  persist()
  await browser.close()
  await server?.close()
}
