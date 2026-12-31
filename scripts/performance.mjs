import { pilot,finishTrial,validate } from './realtime.mjs'
import { chromium } from 'playwright'
import { writeFile, mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
import os from 'node:os'

const [, , base, name] = process.argv
const browser = await chromium.launch({ channel:'chromium' })
const viewport = {width:1920,height:1080}
const page = await browser.newPage({ viewport })
const data = {base, viewport, cpu:os.cpus()[0].model, os:os.version(), browser:browser.version(), runs:[]}
await mkdir('output/perf',{recursive:true})
try {
  for (const cache of ['cold','warm']) {
    const start = performance.now()
    await page.goto(base)
    await page.locator('[data-state=home] #start').waitFor()
    const ready = Math.round(performance.now()-start)
    await page.waitForSelector('main:not([data-renderer=preparing])')
    const graphics=Math.round(performance.now()-start)
    await page.click('#circuits')
    await page.click('[data-chapter="1"]')
    await pilot(page,'A')
    await page.click('[data-course=A]')
    const record=await finishTrial(page)
    data.runs.push({cache,ready,graphics,...record})
    console.log(cache,ready,graphics,record.score,record.p95,record.p99)
    validate(record,'A',new URL(base).searchParams.get('graphics')??'balanced')
    assert.equal(record.reason,undefined)
  }
} finally {
  await writeFile('output/perf/'+name+'.json',JSON.stringify(data,null,2))
  await browser.close()
}
