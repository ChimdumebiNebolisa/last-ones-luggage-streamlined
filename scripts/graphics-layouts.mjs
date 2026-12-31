import { driver } from './flight-driver.mjs'
import { COURSE } from '../src/courses.ts'
import { chromium } from 'playwright'
import { mkdirSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const [, , origin, folder='preview']=process.argv
assert(origin && /^[\w-]+$/.test(folder))
const dir='output/'+folder
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const context=await browser.newContext({viewport:{width:1280,height:720},reducedMotion:'reduce'})
const p=await context.newPage()
const errors=[],loads=[]
const mode=q=>p.locator('main[data-renderer='+q+']').waitFor({timeout:16000})
const shot=name=>p.screenshot({path:dir+'/'+name+'.png'})
const press=id=>p.locator(id).press('Enter')
const state=s=>p.locator('main[data-state='+s+']').waitFor()
const report={origin,browser:browser.version(),errors,loads}
context.on('page',tab=>tab.on('pageerror',e=>errors.push(e.message)))
await context.route('**/*',r=>{
  const u=new URL(r.request().url())
  if(u.origin!==new URL(origin).origin){errors.push(u.origin); return r.abort()}
  loads.push(u.pathname)
  return r.continue()
})
try {
  const {clock,jump,select,play}=driver(p)
  await clock()
  await p.goto(new URL('?graphics=balanced',origin).href)
  async function prepared() {
    await mode('balanced')
    await jump(17)
  }
  await prepared()
  await shot('demo')
  const stats=()=>p.locator('#art canvas').getAttribute('data-resources')
  report.initial=await stats()
  for(const [w,h] of [[390,844],[320,568],[844,390],[1366,768],[1440,900],[1920,1080],[1280,720]]) {
    await p.setViewportSize({width:w,height:h})
    await jump(80)
    if(w<950) await shot('home-'+w)
    await press('#start')
    await p.keyboard.down('ArrowRight')
    for(let i=0;i<6;i++) await jump(182)
    await p.keyboard.up('ArrowRight')
    await state('play')
    await shot('lane-'+w)
    const bounds=await p.locator('.pilot0').boundingBox()
    assert(bounds.x>0 && bounds.x+bounds.width<w)
    await p.keyboard.press('Escape')
  }
  const d=await context.newPage()
  await d.goto(new URL('?display',origin).href)
  await d.locator('[data-feed=idle]').waitFor()
  await select(COURSE.A)
  await play('A',0,110)
  await d.locator('[data-feed=live]').waitFor()
  await d.locator('.yx-score').filter({hasText:'0300'}).waitFor()
  await d.screenshot({path:dir+'/spectator.png'})
  report.spectator=await d.locator('.yx-score').textContent()
  assert.equal(report.spectator,'0300')
  await play('A',110)
  if(await p.getAttribute('main','data-state')==='replay') await press('#skip')
  await state('result')
  assert.equal(await p.locator('.pilot:visible').count(),0)
  assert.equal(Number(await p.locator('#final').textContent()),3000)
  await press('#save')
  await p.locator('#rank').filter({hasText:/GUEST.*Rank #1/}).waitFor()
  await press('#again')
  await state('play')
  await p.keyboard.press('Escape')
  await p.reload()
  await prepared()
  await press('#rankings')
  await p.selectOption('#courseFilter','A')
  await jump(100)
  assert.match(await p.locator('#rows').innerText(),/GUEST\s*3000/)
  await shot('board')
  const proof=await context.request.get(new URL('/proof.html',origin).href)
  assert.equal(proof.status(),200)
  report.proof=proof.status()
  assert.equal(await p.locator('#art canvas').count(),1)
  assert.deepEqual(errors,[])
  console.log('OK · Balanced, seven viewport sizes, lane 5, real BroadcastChannel, score, save, retry, reload, proof, local assets')
} finally {
  writeFileSync(dir+'/checks.json',JSON.stringify(report,null,2))
  await browser.close()
}
