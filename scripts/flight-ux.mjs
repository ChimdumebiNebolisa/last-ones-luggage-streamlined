import { driver } from './flight-driver.mjs'
import { COURSE } from '../src/courses.ts'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const url = new URL(process.argv[2])
const out = 'output/flight-ux'
mkdirSync(out,{recursive:true})
const browser = await chromium.launch({channel:'chromium'})
const errors = []
const context = async (width=1280,height=720) => {
  const ctx = await browser.newContext({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'})
  ctx.setDefaultTimeout(12000)
  ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.message)))
  return ctx
}
const state = (p,s)=>p.locator('main[data-state="'+s+'"]').waitFor()
const press = (p,id)=>p.locator('#'+id).press('Enter')
const shot = (p,name)=>p.screenshot({path:out+'/'+name+'.png'})
const legacy = new URL('?graphics=legacy',url).href
const balanced = new URL('?graphics=balanced',url).href
const key = 'youx3:board:v1:A-relay-v1'
try {
  {
    const ctx = await context()
    const p = await ctx.newPage()
    await p.route('**/game-*.js',r=>r.abort())
    await p.goto(url.href)
    await p.locator('#reload').waitFor()
    assert.equal(await p.evaluate(()=>document.activeElement.id),'reload')
    assert(await p.locator('header').isHidden())
    await shot(p,'load-error')
    await p.unroute('**/game-*.js')
    await p.keyboard.press('Enter')
    await state(p,'home')
    await p.locator('main[data-renderer=balanced]').waitFor()
    assert.equal(await p.locator('#demo').count(),0)
    await shot(p,'home')
    await ctx.close()
    console.log('Failed entry import, keyboard recovery and Auto 3D OK')
  }

  {
    const ctx = await context(390,844)
    await ctx.addInitScript(()=>{
      Object.defineProperty(navigator,'vibrate',{value:ms=>!ms || !!window.allowVibration})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[]})
    })
    const p = await ctx.newPage()
    const {clock,jump,select,play}=driver(p)
    await clock()
    await p.goto(balanced)
    await p.locator('main[data-renderer=balanced]').waitFor()
    await p.keyboard.press('m')
    assert.equal(await p.locator('#mute').getAttribute('aria-pressed'),'false')
    await press(p,'settings')
    await press(p,'haptics')
    await press(p,'haptics')
    assert.equal(await p.locator('#haptics').getAttribute('aria-pressed'),'false')
    assert.match(await p.locator('#hapticStatus').textContent(),/unavailable/i)
    assert.equal(await p.evaluate(()=>document.activeElement.id),'haptics')
    await shot(p,'vibration-failed')
    await p.evaluate(()=>window.allowVibration=true)
    await press(p,'haptics')
    assert.equal(await p.locator('#haptics').getAttribute('aria-pressed'),'true')
    assert.equal(await p.locator('#hapticStatus').textContent(),'')
    await press(p,'closeOptions')
    await shot(p,'phone')

    await press(p,'start')
    const right = p.locator('#right')
    const position = async()=>Number(await p.locator('#flight').getAttribute('data-x'))
    for (const code of ['Enter','Space']) {
      await right.focus()
      const before = await position()
      await p.keyboard.down(code)
      await jump(200)
      assert((await position())>before)
      await p.keyboard.up(code)
      await jump(160)
      const stopped = await position()
      await jump(120)
      assert.equal(await position(),stopped)
    }
    await p.locator('#left').focus()
    await p.keyboard.down('Space')
    await p.keyboard.down('ArrowRight')
    const held = await position()
    await jump(180)
    assert.equal(await position(),held)
    await p.keyboard.up('ArrowRight')
    await right.focus()
    await jump(180)
    assert.equal(await position(),held)
    await p.keyboard.up('Space')
    await p.keyboard.press('Escape')
    await select(COURSE.A)
    assert.match(await p.locator('#guide').textContent(),/Narrow/)
    await jump(0)
    await shot(p,'fork')
    await play()
    await state(p,'result')
    assert.equal(await p.locator('#final').textContent(),'3000')
    assert.equal(await p.locator('#map polyline').count(),3)
    await shot(p,'results')
    await p.setViewportSize({width:320,height:568})
    await press(p,'resultRankings')
    await press(p,'closeBoard')
    const focus = await p.evaluate(()=>{
      const el=document.activeElement,b=el.getBoundingClientRect()
      return {id:el.id,visible:b.top>=0 && b.bottom+4<=innerHeight}
    })
    assert(focus.visible && ['again','resultScore'].includes(focus.id))
    await shot(p,'focus-small')
    for (const value of ['!!!','T?3']) {
      await p.locator('#initials').fill(value)
      await press(p,'save')
      assert.equal(await p.locator('#initials').getAttribute('aria-invalid'),'true')
      assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),null)
    }
    await shot(p,'invalid')
    await p.locator('#initials').fill('a1z')
    await press(p,'save')
    await p.locator('#rank').filter({hasText:/A1Z.*Rank #1.*device/}).waitFor()
    await shot(p,'saved')
    await press(p,'next')
    console.log('Haptics retry, steering, fork guidance, result focus, initials and rank OK')

    const sizes = [[320,568],[360,640],[390,844],[430,932],[568,320],[640,360],[740,360],
      [667,375],[812,375],[844,390],[896,414],[915,412],[950,470],[951,470],[1000,500],
      [1001,500],[768,1024],[1024,768],[1280,720],[1440,900]]
    const covered = []
    for (const mode of ['balanced','legacy']) {
      if (mode==='legacy') {
        await p.route('**/renderer-*.js',r=>r.abort())
        await p.reload()
        await p.locator('main[data-renderer=legacy]').waitFor()
        await press(p,'settings')
        await p.locator('#graphicsStatus').filter({hasText:/2D/}).waitFor()
        await press(p,'closeOptions')
      }
      for (const [width,height] of sizes) {
        await p.setViewportSize({width,height})
        await jump(65)
        const missed = await p.evaluate(()=>[...document.querySelectorAll('button,select,a')].filter(el=>{
          if (!el.getClientRects().length) return false
          const b = el.getBoundingClientRect()
          return b.left<0 || b.right>innerWidth+.1 || b.top<0 || b.bottom>innerHeight+.1 ||
            !el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
        }).map(el=>el.id))
        if (missed.length) covered.push([mode,width,height,missed])
        if (missed.length || [320,568,640,667,740,844,1280].includes(width)) await shot(p,mode+'-'+width)
      }
    }
    assert.deepEqual(covered,[])
    await ctx.close()
    console.log('All home controls hit in 20 viewport sizes in 3D and 2D fallback')
  }

  {
    const ctx = await context(1024,576)
    const a = await ctx.newPage(), b = await ctx.newPage()
    await driver(a).clock()
    await driver(b).clock()
    await a.goto(legacy)
    await state(a,'home')
    await a.keyboard.press('m')
    await b.goto(legacy)
    await state(b,'home')
    const flight = async(p,initials)=>{
      await p.bringToFront()
      await driver(p).select(COURSE.A)
      await state(p,'play')
      await driver(p).play()
      const result = await p.evaluate(()=>({
        state:document.querySelector('main').dataset.state,
        ...document.querySelector('#flight').dataset
      }))
      assert.equal(result.state,'result',JSON.stringify(result))
      await p.locator('#initials').fill(initials)
    }
    const saved = p=>p.locator('#rank').filter({hasText:/Rank #/}).waitFor()
    await flight(a,'ONE')
    await flight(b,'TWO')
    await Promise.all([press(a,'save'),press(b,'save')])
    await Promise.all([saved(a),saved(b)])
    const names = p=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)??'[]').map(r=>r.name),key)
    assert.deepEqual((await names(a)).sort(),['ONE','TWO'])
    await press(a,'resultRankings')
    await a.locator('#rows tbody tr').nth(1).waitFor()
    await press(b,'next')
    b.once('dialog',d=>d.accept())
    await press(b,'settings')
    await press(b,'clear')
    await press(b,'closeOptions')
    await a.locator('#rows h3').waitFor()
    await press(a,'closeBoard')
    await press(a,'next')
    await flight(a,'NEW')
    await press(a,'save')
    await saved(a)
    assert.deepEqual(await names(b),['NEW'])
    await ctx.close()
    console.log('Concurrent saves, cross-tab updates and clear without resurrection OK')
  }
  {
    const ctx = await context(1024,576)
    const d=await ctx.newPage(),p=await ctx.newPage()
    await d.goto(new URL('?display',url).href)
    await p.goto(legacy)
    await state(p,'home')
    await p.keyboard.press('m')
    await press(p,'start')
    const feed = ()=>d.locator('main').getAttribute('data-feed')
    await d.locator('main[data-feed=live]').waitFor()
    const idle=await ctx.newPage()
    await idle.goto(legacy)
    await state(idle,'home')
    await p.bringToFront()
    await p.waitForTimeout(800)
    assert.equal(await feed(),'live')
    await idle.close()
    await p.waitForTimeout(2800)
    assert.equal(await feed(),'live')
    await p.close()
    await d.locator('.yx-top span').filter({hasText:'Waiting for game'}).waitFor()
    await ctx.close()
    console.log('Unused game tab leaves Spectator live. Closing the active pilot releases the feed.')
  }
  assert.deepEqual(errors,[])
} finally { await browser.close() }
