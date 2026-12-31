import { chromium } from 'playwright'
import { mkdirSync,writeFileSync } from 'node:fs'
import { cpus,version,totalmem } from 'node:os'
import assert from 'node:assert/strict'
import { COURSE } from '../src/courses.ts'
import { pilot,finishTrial,validate } from './realtime.mjs'

const [, , url,name,count='5',size='1280x720',id='A',input='keyboard']=process.argv
assert(url && /^[\w-]+$/.test(name) && COURSE[id])
const dir='output/profiles'
mkdirSync(dir,{recursive:true})
const [width,height=width*9/16]=size.split('x').map(Number)
const viewport={width,height}
const touch=input==='touch'
const browser=await chromium.launch({channel:'chromium'})
const data={cpu:cpus()[0].model,os:version(),memory:totalmem(),browser:browser.version(),url,viewport,id,input,runs:[]}
try {
  for(let i=0;i<Number(count);i++) {
    const context=await browser.newContext({viewport,hasTouch:touch})
    const page=await context.newPage()
    const report={i,spectator:i===Number(count)-1 && i>0,errors:[]}
    page.on('pageerror',e=>report.errors.push(e.message))
    data.runs.push(report)
    try {
      const start=performance.now()
      await page.goto(url)
      await page.waitForSelector('main[data-state=home]')
      report.ready=Math.round(performance.now()-start)
      await page.waitForSelector('main:not([data-renderer=preparing])',{timeout:12000})
      report.graphics=Math.round(performance.now()-start)
      if(report.spectator){
        const display=await context.newPage()
        await display.goto(new URL('?display',url).href)
        await page.bringToFront()
      }
      await page.click('#circuits')
      await page.click('[data-chapter="'+(COURSE[id].chapter-1)+'"]')
      await pilot(page,id,touch)
      const launch=page.locator('[data-course="'+id+'"]')
      if(touch) await launch.tap()
      else await launch.click()
      Object.assign(report,await finishTrial(page))
      console.log(i,id,input,report.renderer,report.state,report.score,report.p95,report.p99,report.max,report.reason||'',report.stats.replay.p95,report.peak)
      validate(report,id,new URL(url).searchParams.get('graphics')??'balanced')
      assert.equal(report.reason,undefined)
      assert(report.stats.replay.frames>0)
      assert.deepEqual(report.errors,[])
    } catch(e) {
      report.error=e.message
      console.error(e.message)
      process.exitCode=1
    } finally {
      writeFileSync(dir+'/'+name+'.json',JSON.stringify(data,null,2))
      await context.close()
    }
  }
} finally { await browser.close() }
