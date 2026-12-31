import { driver } from './flight-driver.mjs'
import { COURSE } from '../src/courses.ts'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
const [, , base, folder='spectator'] = process.argv
const out='output/'+folder
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const context=await browser.newContext({viewport:{width:1280,height:720}})
const url=new URL(base)
const stats={base, browser:browser.version(),clock:'controlled flight, native broadcast timers',checks:[],errors:[]}
context.on('page',p=>p.on('pageerror',e=>stats.errors.push(e.message)))
await context.route('**/*',r=>{
  if (new URL(r.request().url()).origin===url.origin) return r.continue()
  stats.errors.push('external request')
  return r.abort()
})
try{
  const d=await context.newPage(), p=await context.newPage()
  const {clock,jump,wait,select,play,renderer}=driver(p)
  await clock()
  await p.goto(base)
  await wait('home')
  await renderer(url.searchParams.get('graphics')??'balanced')
  const press=sel=>p.locator(sel).press('Enter')
  const display=new URL('?display',url).href
  const feed=state=>d.locator('main[data-feed='+state+']').waitFor()
  const shot=name=>d.screenshot({path:out+'/'+name+'.png'})
  const sync=async()=>{
    await feed('live')
    const s=(await p.locator('#score').textContent()).padStart(4,'0')
    await d.waitForFunction(score=>document.querySelector('.yx-score').textContent===score,s,{timeout:3000})
  }
  await select(COURSE.summit)
  await play('summit',0,102)
  await d.setViewportSize({width:390,height:844})
  await d.goto(display)
  await sync()
  assert.equal(await d.locator('.yx-score').textContent(),'0300')
  await shot('join')
  await d.reload()
  await sync()
  await shot('reload')
  await play('summit',102)
  await d.locator('.yx-status span').filter({hasText:'Team replay'}).waitFor()
  assert.equal(await d.textContent('.yx-top span'),'Team replay')
  assert.equal(await d.locator('.yx-gates div').count(),15)
  assert.equal(await d.locator('.yx-lanes i:visible').count(),3)
  await d.evaluate(()=>document.fonts.ready)
  for(const [width,height] of [[320,568],[768,1024],[844,390],[1366,768],[390,844]]){
    await d.setViewportSize({width,height})
    const clearance=await d.evaluate(()=>document.querySelector('.yx-field').getBoundingClientRect().bottom-
      document.querySelector('.yx-key').getBoundingClientRect().bottom)
    assert(clearance>=0,'Spectator legend clipped at '+width+'×'+height)
  }
  await shot('replay')
  await press('#skip')
  await feed('done')
  assert.equal(await d.locator('.yx-score').textContent(),'4500')
  await p.locator('#initials').fill('TST')
  await press('#save')
  await p.locator('#rank').filter({hasText:/TST.*Rank #1/}).waitFor()
  await d.locator('.yx-leaders li').filter({hasText:'TST'}).waitFor()
  await shot('saved')
  stats.checks.push('late join, reload, completed score, device save')
  await press('#next')
  await feed('idle')
  await press('#rankings')
  assert.match(await p.locator('#localBest').innerText(),/No personal best/i)
  await press('#closeBoard')
  for (const [v,label] of [['academy','First Contact'],['interlock','Interlock'],['convergence','Convergence']]) {
    await select(COURSE[v])
    await play(v,0,102)
    await sync()
    assert.match(await d.locator('.yx-top b').textContent(),new RegExp(label,'i'))
    assert.equal(await d.locator('.yx-leaders li').count(),0)
    await shot(v)
    stats.checks.push(v+' display separation')
    await p.keyboard.press('Escape')
      await feed('idle')
  }
  await press('#start')
  await sync()
  for(let i=0;i<9;i++) await jump(200)
  await d.locator('.yx-status span').filter({hasText:'Retry A1'}).waitFor()
  assert.equal(await d.textContent('.yx-top span'),'Stopped')
  await press('#retry')
  await d.locator('.yx-status span').filter({hasText:'Architect: A1'}).waitFor()
  await press('#pause')
  await d.locator('.yx-top span').filter({hasText:'Paused'}).waitFor()
  await press('#resume')
  await d.locator('.yx-top span').filter({hasText:'In flight'}).waitFor()
  await p.close()
  await d.locator('.yx-top span').filter({hasText:'Waiting for game'}).waitFor({timeout:7000})
  await feed('idle')
  assert.equal(await d.locator('.yx-leaders li').count(),0)
  await shot('disconnected')
  stats.checks.push('reset and disconnect')
  assert.deepEqual(stats.errors,[])
  console.log(stats)
} catch(e) {stats.failure=e.message;throw e}
finally {await writeFile(out+'/report.json',JSON.stringify(stats,null,2));await browser.close()}
