import { driver } from './flight-driver.mjs'
import { COURSE } from '../src/courses.ts'
import { LEVELS } from '../src/courses.ts'
import { Run } from '../src/core.ts'
import { inputs, routes, fly } from './relay.ts'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

const [, , base, folder='flights', selected='all', option]=process.argv
assert(base && /^[\w-]+$/.test(folder))
const url=new URL(base)
const quality=url.searchParams.get('graphics')??'balanced'
const dir='output/'+folder
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
try{
  for(const id of selected==='all'?LEVELS.map(l=>l.id):[selected]){
    const course=COURSE[id], n=course.ticks
    const context=await browser.newContext({viewport:{width:1280,height:720}})
    const p=await context.newPage()
    const report={id,passes:[],errors:[],blocked:[],gates:[],cues:[]}
    p.on('pageerror',e=>report.errors.push(e.message))
    await context.route('**/*',r=>{
      if(new URL(r.request().url()).origin===url.origin)return r.continue()
      report.blocked.push(r.request().url())
      return r.abort()
    })
    const {clock,jump,renderer,click,select,steer,replay}=driver(p)
    const shot=name=>p.screenshot({path:dir+'/'+id+'-'+name+'.jpg'})
    try{
      await clock()
      await p.goto(url.href)
      await renderer(quality)
      await select(course)
      await jump(0)
      assert.equal(await p.getAttribute('#flight','data-variant'),id)
      assert.equal(await p.getAttribute('#flight','data-pass'),'0')
      assert.equal(Number(await p.textContent('#score')),0)
      const changes=inputs(course,routes(course)[0].choices,0,option==='imperfect'?.35:0)
      const expected=fly(new Run(id),changes)
      assert(expected.done)
      let tick=0,score=0
      for(const event of expected.ledger){
        const to=event.pass*(n+24)+event.tick+1
        const frame=await steer({steer:changes},course,tick,to)
        assert.equal(frame.state,'play')
        assert.deepEqual(frame.renderers,[quality])
        assert.equal(frame.score-score,event.gain)
        const cue=await p.textContent('#notice')
        assert(cue.includes(event.id) && cue.includes('+'+event.gain),cue)
        report.cues.push({cue,gain:frame.score-score})
        if(!report.passes[event.pass]){
          report.passes[event.pass]=frame
          await shot('flight-'+event.pass)
        }
        tick=to
        score=frame.score
      }
      await steer({steer:changes},course,tick,3*n+48)
      await replay(n,true)
      assert.equal(await p.locator('.pilot:visible').count(),0)
      report.gates=await p.locator('#gates span').evaluateAll(nodes=>nodes.map(e=>Number(e.dataset.tier)))
      report.score=Number(await p.textContent('#final'))
      assert.equal(report.score,expected.score)
      assert.deepEqual(report.gates,expected.tiers)
      assert.equal(report.gates.reduce((a,b)=>a+b*100,0),report.score)
      assert.equal(report.cues.reduce((a,b)=>a+b.gain,0),report.score)
      assert.equal(report.passes.filter(Boolean).length,3)
      assert.equal(await p.isVisible('#rematch'),option==='imperfect')
      await shot('result')
      if(course.ranked){
        await click('#save')
        await p.locator('#rank').filter({hasText:/#1\b/}).waitFor()
        await click('#resultRankings')
        const rows=p.locator('#rows tbody tr')
        assert.equal(await rows.count(),1)
        assert.match(await rows.innerText(),new RegExp('GUEST\\s*'+report.score))
        await click('#bench')
        assert.equal(await rows.count(),14)
        await click('#closeBoard')
      }else{
        assert.equal(await p.textContent('#medal'),'')
        assert(await p.isHidden('#save'))
      }
      assert.deepEqual(report.errors,[])
      assert.deepEqual(report.blocked,[])
      console.log(id,report.score,quality,'OK')
    }finally{
      writeFileSync(dir+'/'+id+'.json',JSON.stringify(report,null,2))
      await context.close()
    }
  }
}finally{await browser.close()}
