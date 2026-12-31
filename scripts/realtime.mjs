import assert from 'node:assert/strict'
import { COURSE } from '../src/courses.ts'

// No frame clock here. Observe only the same course and post-move HUD as a player.
// Use trusted multi-touch input on Chromium and DOM key changes for keyboard trials.
export async function pilot(page,id,touch=false) {
  if(touch && !await page.evaluate(()=>!!window.pushTouch)){
    const client=await page.context().newCDPSession(page)
    let last=Promise.resolve(),down=false
    await page.exposeFunction('pushTouch',point=>{
      last=last.then(async()=>{
        if(down) await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
        if(point) await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
        down=!!point
      })
      return last
    })
  }
  await page.evaluate(({course,touch})=>{
    const main=document.querySelector('main'),flight=document.querySelector('#flight')
    const canvas=document.querySelector('#art canvas'),renderer=main.dataset.renderer
    const gl=canvas.getContext('webgl2'),ext=gl?.getExtension('WEBGL_debug_renderer_info')
    const loads=performance.getEntriesByType('resource').map(r=>[r.name,r.transferSize,r.decodedBodySize])
    const renderers=new Set(),segments={play:[],replay:[],tunnel:[],slide:[],peak:[]}
    const times=[],hits=[],transitions=[],long=[]
    let press,first,previous,last,key,moved,held,peak,seen=0,state
    const observer=new PerformanceObserver(list=>long.push(...list.getEntries().map(t=>[t.startTime,t.duration])))
    observer.observe({type:'longtask'})
    addEventListener('click',()=>{press=performance.now()},{once:true})
    const steer=dir=>{
      if(dir===held)return
      if(dir)key??=performance.now()
      if(touch){
        if(dir){
          const rect=document.querySelector(dir>0?'#right':'#left').getBoundingClientRect()
          window.pushTouch({id:1,x:rect.left+rect.width/2,y:rect.top+rect.height/2})
        }else if(held)window.pushTouch(null)
      }else{
        const send=(type,n)=>{
          const code=n>0?'ArrowRight':'ArrowLeft'
          dispatchEvent(new KeyboardEvent(type,{key:code,code,bubbles:true}))
        }
        if(held)send('keyup',held)
        if(dir)send('keydown',dir)
      }
      held=dir
    }
    const summary=gaps=>{
      const sorted=gaps.slice().sort((a,b)=>a-b)
      const q=p=>+sorted[Math.floor(p*(sorted.length-1))]?.toFixed(2)
      return {frames:gaps.length,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),over:[33,50,250].map(n=>gaps.filter(g=>g>n).length)}
    }
    window.finishedTrial=new Promise(resolve=>{
      const start=performance.now()
      function watch(t){
        const now=performance.now(),next=main.dataset.state
        const {pass,tick,x,rest,gate}=flight.dataset
        if(first){
          segments[state].push(t-last)
          if(state==='play')times.push(now-previous)
          if(state==='play' && course.key==='A' && gate==='P2')segments.tunnel.push(t-last)
          if(state==='play' && course.flights[pass].some(r=>r.id===gate && r.toX!==undefined))segments.slide.push(t-last)
          if(peak && peak.receivers===9 && JSON.parse(canvas.dataset.resources||'{}').receivers===9)segments.peak.push(t-last)
        }
        state=next
        last=t
        previous=now
        if(state==='play'||state==='replay'){
          renderers.add(main.dataset.renderer)
          if(canvas!==document.querySelector('#art canvas')||document.querySelectorAll('#art canvas').length!==1)renderers.add('replaced')
          const info=JSON.parse(canvas.dataset.resources||'{}')
          if(!peak || info.receivers>peak.receivers || info.receivers===peak.receivers && info.triangles>peak.triangles) peak=info
        }
        if(state==='play'){
          first??=now
          if(Number(x)!==2)moved??=now
          const score=Number(document.querySelector('#score').textContent)
          if(score!==seen){hits.push({pass,tick,score,gain:score-seen,cue:document.querySelector('#notice').textContent});seen=score}
          if(transitions.at(-1)!==pass+gate)transitions.push(pass+gate)
          const row=course.flights[pass].find(r=>r.tick+(r.kind==='contact'?7:r.span-4)>=+tick)
          const left=v=>typeof v==='number'?v:v.L
          let target=row?left(row.x):Number(x)
          if(row?.toX!==undefined)target+=(left(row.toX)-target)*Math.max(0,Math.min(1,(+tick+1-row.tick+3)/(row.span-1)))
          const dx=target-Number(x)
          steer(+rest || Math.abs(dx)<(touch?.11:.07)?0:Math.sign(dx))
        }else steer(0)
        if(first && state!=='play' && state!=='replay' || now-start>65000){
          observer.disconnect()
          const stats=Object.fromEntries(Object.entries(segments).map(([k,v])=>[k,summary(v)]))
          resolve({state,renderer,renderers:[...renderers],score:seen,final:Number(document.querySelector('#final').textContent),
            dpr:devicePixelRatio,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),width:canvas.width,height:canvas.height,
            firstFrame:Math.round(first-press),steerLatency:Math.round(moved-key),duration:Math.round(now-first),loads,peak,
            reason:flight.dataset.interruption,over250:times.filter(t=>t>250),controller:summary(times),...stats.play,stats,long,
            heap:performance.memory?.usedJSHeapSize,gaps:segments.play.map(g=>+g.toFixed(2)),hits,transitions})
          return
        }
        requestAnimationFrame(watch)
      }
      requestAnimationFrame(watch)
    })
  },{course:COURSE[id],touch})
}
export async function finishTrial(page){
  return page.evaluate(()=>Promise.race([window.finishedTrial,new Promise((_,reject)=>setTimeout(()=>reject(Error('Flight timeout')),69000))]))
}
export function validate(report,id,quality){
  const course=COURSE[id]
  assert.equal(report.state,'result',JSON.stringify([report.state,report.reason,report.transitions]))
  assert.deepEqual(report.renderers,[quality])
  assert.equal(report.hits.length,course.gateCount)
  assert.equal(report.score,report.final)
  assert.equal(report.hits.reduce((n,e)=>n+e.gain,0),report.score)
  assert(report.score>=course.medals.bronze && report.score<=course.ceiling)
}
