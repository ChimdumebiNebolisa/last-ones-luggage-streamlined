import { pilot,finishTrial,validate } from './realtime.mjs'
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, firefox, webkit } from 'playwright'

const [, , base, folder='interface', engine='chromium'] = process.argv
const url = new URL(base)
const root = 'output/'+folder+'/'+engine
mkdirSync(root,{recursive:true})
const driver = {chromium,firefox,webkit}[engine]
const browser = await driver.launch(engine==='chromium'?{channel:'chromium'}:{executablePath:process.env.TEST_BROWSER})
const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true, reducedMotion:'reduce'})
const issues = []
const results = {browser:browser.version(),url:base,issues,checks:[]}
const step = label => {results.checks.push(label); console.log(label)}
context.on('page',p=>p.on('pageerror',e=>issues.push(e.message)))
await context.route('**/*',route=>{
  if(new URL(route.request().url()).origin===url.origin) return route.continue()
  issues.push(route.request().url())
  return route.abort()
})
const page = await context.newPage()
page.setDefaultTimeout(12000)
const state = name=>page.locator('main[data-state='+name+']').waitFor()
const el = id=>page.locator('#'+id)
const tap = id=>el(id).tap()
const snap = name=>page.screenshot({path:root+'/'+name+'.png'})
const get = key=>el('flight').getAttribute('data-'+key)
const sample = async ()=>JSON.stringify(await page.evaluate(()=>[document.querySelector('#flight').dataset,document.querySelector('#score').textContent]))
const inspect = async name=>{
  const overflow = await page.evaluate(()=>Array.from(document.querySelectorAll('body,main,.page,#rows')).filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2).map(e=>[e.id,e.scrollWidth,e.clientWidth]))
  if (overflow.length) issues.push([name,overflow])
  await snap(name)
}
try {
  await page.goto(base)
  await state('home')
  await tap('settings')
  await tap('mute')
  await page.reload()
  await state('home')
  const mode=url.searchParams.get('graphics')
  if (['low','balanced','high','legacy'].includes(mode)) {
    await page.locator('main[data-renderer="'+mode+'"]').waitFor()
    results.renderer=mode
  }
  assert.equal(await el('mute').getAttribute('aria-pressed'),'false')
  await inspect('home')
  await tap('start')
  await state('play')
  await page.waitForFunction(()=>Number(document.querySelector('#flight').dataset.tick)>25)
  await tap('pause')
  await state('paused')
  const held = await sample()
  await page.waitForTimeout(480)
  assert.equal(await sample(),held)
  await inspect('paused')
  await tap('resume')
  await state('play')
  await page.waitForTimeout(180)
  assert.notEqual(await sample(),held)
  await tap('pause')
  await tap('back')
  await state('home')
  step('Mute persisted, Academy pause freezes tick, resume and exit')
  await tap('circuits')
  await inspect('courses')
  await page.locator('[data-chapter="4"]').tap()
  await page.locator('[data-course=convergence]').tap()
  await state('play')
  await inspect('roles')
  await page.setViewportSize({width:844,height:390})
  await state('interrupted')
  assert.equal(await get('interruption'),'rotation')
  await inspect('rotation')
  await tap('back')
  await tap('start')
  await state('play')
  if(engine==='chromium'){
    const cdp = await context.newCDPSession(page)
    const position = async (id,n)=>{
      const rect = await el(id).boundingBox()
      assert(rect.width>=44 && rect.height>=44)
      return {x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:n}
    }
    const l = await position('left',0), r = await position('right',1)
    const send = (type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    await send('touchStart',l)
    await page.waitForFunction(()=>Number(document.querySelector('#flight').dataset.x)<1.6)
    await send('touchStart',l,r)
    await page.waitForTimeout(200)
    const x = await get('x')
    await page.waitForTimeout(150)
    assert.equal(await get('x'),x)
    await send('touchEnd')
    await tap('pause')
    await tap('back')
    await tap('start')
    await state('play')
    await send('touchStart',r)
    await page.waitForFunction(()=>Number(document.querySelector('#flight').dataset.x)>2.15)
    await send('touchCancel')
    await page.waitForTimeout(200)
    const y = await get('x')
    await page.waitForTimeout(150)
    assert.equal(await get('x'),y)
    assert.equal(await page.locator('.held').count(),0)
    step('CDP touch hold, both directions neutral, release, cancel')
  }
  await state('play')
  await inspect('touch')
  await tap('pause')
  await tap('back')
  await state('home')
  await tap('rankings')
  await el('courseFilter').selectOption('convergence')
  await tap('bench')
  assert.equal(await page.locator('#rows tbody tr').count(),14)
  await inspect('landscape-board')
  await page.setViewportSize({width:390,height:844})
  await inspect('board')
  await tap('global')
  await el('rows').filter({hasText:'offline'}).waitFor()
  await tap('closeBoard')
  await state('home')
  step('Orientation invalidation, rankings, course filter, offline Global')
  if (engine==='chromium') {
    const dims = [[360,740],[320,568],[740,360],[1280,720],[1366,768],[1440,900],[1920,1080],[1600,900],[1024,576],[853,480]]
    for (const [width,height] of dims){
      await page.setViewportSize({width,height})
      const name = width+'x'+height
      await inspect(name+'-home')
      await tap('circuits')
      await inspect(name+'-circuits')
      await tap('closeSelect')
      await tap('start')
      await state('play')
      await inspect(name+'-flight')
      await page.keyboard.press('Escape')
      await state('home')
    }
    step('Desktop, compact, portrait and landscape viewport checks')
  }
  await page.setViewportSize({width:390,height:844})
  await page.waitForTimeout(180)
  await pilot(page,'academy',engine==='chromium')
  await tap('start')
  await state('play')
  await page.waitForFunction(()=>Number(document.querySelector('#flight').dataset.x)<1.7)
  await inspect('portrait-flight')
  const record=await finishTrial(page)
  validate(record,'academy',mode??'balanced')
  await inspect('portrait-result')
  const score=await el('final').textContent()
  await tap('resultRankings')
  await tap('closeBoard')
  assert.equal(await el('final').textContent(),score)
  await tap('advance')
  assert.equal(await get('variant'),'return-ticket')
  await tap('pause')
  await tap('back')
  step('Real-time mobile Academy completion, results survive panel switch, next circuit')
  assert.deepEqual(issues,[])
} catch (e) {
  results.failure=e.message
  await snap('failure').catch(()=>{})
  throw e
} finally {
  writeFileSync(root+'/checks.json',JSON.stringify(results,null,2))
  await browser.close()
}
