import { driver } from './flight-driver.mjs'
import { COURSE } from '../src/courses.ts'
import { pilot,finishTrial,validate } from './realtime.mjs'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const [, , base, mode = 'production'] = process.argv
assert(base && ['A', 'B', 'production', 'weak', 'soak'].includes(mode),
  'Usage: node scripts/browser.mjs <baseURL> [A|B|production|weak|soak]')
const variant=mode==='B'?'convergence':'A'
const url=new URL(base)
if(mode==='soak') url.searchParams.set('graphics','legacy')
const root = `output/playwright/${mode}`
await mkdir(root, { recursive: true })
const dir = await mkdtemp(`${root}/run-`)
console.log('Browser evidence',dir)
const browser = await chromium.launch({channel:'chromium'})
const viewport = mode!=='production' ? { width: 1280, height: 720 } : { width: 1920, height: 1080 }
const context = await browser.newContext({ viewport })
const metrics = {
  mode, variant, viewport, browser: browser.version(), origin: url.origin,
  clock: mode === 'soak' ? 'virtual' : 'real-time',
  errors: [], transitions: [], hits: [], externalRequests: [],
}
context.on('page', tab => {
  tab.on('pageerror', e => metrics.errors.push(e.message))
  tab.on('console', msg => {
    if (msg.type() === 'error') metrics.errors.push(msg.text())
  })
})
context.on('request', req => {
  const { origin, protocol } = new URL(req.url())
  if (protocol.startsWith('http') && origin !== url.origin) metrics.externalRequests.push(origin)
})

// An empty second tab lets the display join mid-flight without switching focus.
const display = mode === 'production' ? await context.newPage() : null
const page = await context.newPage()
page.setDefaultTimeout(5000)
const shot = (name, tab = page) => tab.screenshot({ path: `${dir}/${name}.png` })
const state = name => page.locator(`main[data-state="${name}"]`).waitFor()
const elapsed = start => Math.round(performance.now() - start)

async function joinDisplay() {
  const live = display.locator('main[data-feed="live"]')
  await display.goto(new URL('?display', base).href)
  await live.waitFor()
  metrics.joinScore = Number(await display.locator('.yx-score').textContent())
  await display.reload()
  await live.waitFor()
  metrics.reloadScore = Number(await display.locator('.yx-score').textContent())
  assert(metrics.joinScore > 0 && metrics.reloadScore >= metrics.joinScore)
}

const controls=driver(page)
async function play(){
  await shot('home')
  if(mode==='weak'){
    await controls.select(COURSE[variant])
    await state('interrupted')
    assert.match(await page.textContent('#question'),/A1/)
    assert.equal(Number(await page.textContent('#score')),0)
    await shot('miss')
    await page.keyboard.press('Escape')
    return
  }
  await page.click('#circuits')
  await page.click('[data-chapter="'+(COURSE[variant].chapter-1)+'"]')
  await pilot(page,variant)
  await page.click('[data-course="'+variant+'"]')
  await page.waitForFunction(()=>Number(document.querySelector('#score').textContent)>0)
  if(display) await joinDisplay()
  Object.assign(metrics,await finishTrial(page))
  validate(metrics,variant,url.searchParams.get('graphics')??'balanced')
  assert.equal(metrics.reason,undefined)
  assert.equal(metrics.hits.length,COURSE[variant].gateCount)
  assert.equal(new Set(metrics.hits.map(h=>h.pass)).size,3)
  assert.equal(metrics.score,COURSE[variant].ceiling)
  if(display) {
    await display.locator('main[data-feed=done]').waitFor()
    assert.equal(Number(await display.textContent('.yx-score')),metrics.score)
    await shot('display',display)
  }
  await page.fill('#initials','bot')
  await page.click('#save')
  await page.locator('#rank').filter({hasText:'BOT'}).waitFor()
  metrics.rank=await page.textContent('#rank')
  assert.match(metrics.rank,/#1\b/)
  await page.click('#resultRankings')
  const row=page.locator('#rows tbody tr')
  assert.equal(await row.count(),1)
  assert.match(await row.innerText(),new RegExp('BOT\\s*'+metrics.score))
  await shot('rankings')
}

async function soak() {
  // Run every scheduled frame with a virtual clock. Wall times from this
  // separate check are intentionally excluded from the real-time evidence.
  metrics.handoffs = []
  const cdp = await context.newCDPSession(page)
  await cdp.send('Performance.enable')
  for (let i = 0; i < 10; i++) {
    await controls.select(COURSE.A)
    await controls.play()
    await controls.replay(COURSE.A.ticks,true)
    await state('result')
    const score = Number(await page.locator('#final').textContent())
    assert.equal(score, COURSE.A.ceiling)
    await page.locator('#initials').fill(`T${i}`)
    await page.locator('#save').press('Enter')
    await page.locator('#rank').filter({ hasText: 'T' + i }).waitFor()
    const rank = await page.locator('#rank').innerText()
    assert.match(rank, new RegExp(`#${i + 1}\\b`))
    await page.locator('#next').press('Enter')
    await controls.jump(100)
    await state('home')
    await cdp.send('HeapProfiler.collectGarbage')
    const sample = (await cdp.send('Performance.getMetrics')).metrics
    const count = name => sample.find(m => m.name === name)?.value
    metrics.handoffs.push({ score, rank, listeners: count('JSEventListeners'), nodes: count('Nodes') })
  }
}

try {
  if(mode==='soak') await controls.clock()
  const start = performance.now()
  await page.goto(url.href, { waitUntil: 'domcontentloaded' })
  await controls.renderer(url.searchParams.get('graphics')??'balanced')
  await state('home')
  await page.locator('#start:enabled').waitFor()
  metrics.readyMs = elapsed(start)
  if (mode === 'soak') await soak()
  else await play()
  assert.deepEqual(metrics.errors, [])
  assert.deepEqual(metrics.externalRequests, [])
  console.log(mode, metrics.score ?? metrics.handoffs?.length ?? 'miss', metrics.clock, 'OK')
} catch (e) {
  metrics.error = e.message
  metrics.screen = await page.evaluate(() => ({
    state: document.querySelector('main')?.dataset.state,
    renderer: document.querySelector('main')?.dataset.renderer,
    flight: { ...document.querySelector('#flight')?.dataset },
  })).catch(() => null)
  await shot('failure').catch(error => { metrics.captureError = error.message })
  throw e
} finally {
  await writeFile(`${dir}/metrics.json`, JSON.stringify(metrics, null, 2) + '\n')
  await browser.close()
}
