import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { COURSE } from '../src/courses.ts'
import { driver } from './flight-driver.mjs'

const url=new URL('?graphics=legacy',process.argv[2])
const browser=await chromium.launch({channel:'chromium'})
const context=await browser.newContext({reducedMotion:'reduce'})
context.setDefaultTimeout(8000)
const errors=[]
context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))

async function player(){
  const page=await context.newPage()
  const d=driver(page)
  await d.clock()
  // Order the two genuine senders deterministically for a late spectator.
  await page.addInitScript(()=>{
    const interval=window.setInterval
    window.setInterval=(fn,ms,...args)=>{
      if(ms!==150) return interval(fn,ms,...args)
      window.sendFrame=fn
      return 0
    }
  })
  const load=async()=>{
    await page.goto(url.href)
    await d.wait('home')
    await d.jump(0)
  }
  const save=async name=>{
    await page.fill('#initials',name)
    await d.click('#save')
    await page.locator('#rank').filter({hasText:name}).waitFor()
    return page.textContent('#rank')
  }
  await load()
  return {...d,page,load,save,send:()=>page.evaluate(()=>window.sendFrame())}
}

try{
  const a=await player()
  await a.select(COURSE.A)
  await a.send()
  const b=await player()
  const screen=await context.newPage()
  await screen.goto(new URL('?display',url).href)
  await screen.waitForSelector('.yx-top')
  await b.send()
  await screen.locator('.yx-top span').filter({hasText:'Next player'}).waitFor()
  await a.send()
  await screen.locator('.yx-top b').filter({hasText:'Echo'}).waitFor()
  await b.send()
  assert.equal(await screen.getAttribute('main','data-feed'),'live')
  await a.page.evaluate(()=>dispatchEvent(new Event('popstate')))
  await a.send()
  await screen.locator('.yx-status span').filter({hasText:'Interrupted'}).waitFor()
  assert.equal(await screen.textContent('.yx-status strong'),'Restart level')
  await screen.close()

  await b.click('#circuits')
  await b.click('[data-chapter="1"]')
  await b.page.focus('[data-course="A"]')
  await a.click('#retry')
  await a.play()
  await b.page.locator('[data-course="A"] span').filter({hasText:'Gold'}).waitFor()
  assert.equal(await b.page.textContent('#total'),'1 / 30')
  assert.equal(await b.page.evaluate(()=>document.activeElement.dataset.course),'A')
  await b.click('#closeSelect')

  // IndexedDB is still available, but localStorage cannot accept the mirror.
  await a.page.evaluate(()=>{
    const set=Storage.prototype.setItem
    Storage.prototype.setItem=function(k,v){
      if(k.startsWith('youx3:board:')) throw new DOMException('Full','QuotaExceededError')
      return set.call(this,k,v)
    }
  })
  assert.match(await a.save('TMP'),/Memory only/)
  await a.load()
  const pair=[a,b]
  await Promise.all(pair.map(async p=>{ await p.select(COURSE.A); await p.play() }))
  const ranks=await Promise.all([a.save('ONE'),b.save('TWO')])
  assert.deepEqual(ranks.map(r=>Number(r.match(/#(\d+)/)[1])).sort(),[1,2])
  // A transaction can abort after its final request and the local mirror write.
  await a.load()
  await a.select(COURSE.A)
  await a.play()
  await a.page.evaluate(()=>{
    const put=IDBObjectStore.prototype.put, set=Storage.prototype.setItem
    let tx
    IDBObjectStore.prototype.put=function(...args){
      tx=this.transaction
      return put.apply(this,args)
    }
    Storage.prototype.setItem=function(k,v){
      set.call(this,k,v)
      if(k.startsWith('youx3:board:') && tx){
        tx.abort()
        tx=undefined
      }
    }
  })
  assert.match(await a.save('RAM'),/Memory only/)
  await a.load()
  await a.click('#rankings')
  await a.page.selectOption('#courseFilter','A')
  const rows=await a.page.locator('#rows tbody tr').allTextContents()
  assert.equal(rows.length,2)
  assert(rows.some(row=>row.includes('ONE')) && rows.some(row=>row.includes('TWO')))
  a.page.once('dialog',dialog=>dialog.accept())
  await a.click('#clearBoard')
  await a.page.waitForSelector('#rows h3')
  await a.click('#closeBoard')
  await b.click('#next')

  const course=COURSE.summit
  await Promise.all(pair.map(async(p,i)=>{
    await p.select(course)
    await p.play(course.key,0,course.ticks*3+47,0,i ? .35 : 0)
  }))
  await Promise.all(pair.map(p=>p.jump(17)))
  assert.equal(await a.page.getAttribute('#medal','data-medal'),'Gold')
  assert.equal(await b.page.getAttribute('#medal','data-medal'),'Silver')
  await Promise.all(pair.map(async p=>{
    await p.load()
    await p.click('#circuits')
    await p.click('[data-chapter="5"]')
    assert.equal(await p.page.textContent('[data-course="summit"] span'),'Gold')
    assert.equal(await p.page.textContent('#total'),'2 / 30')
  }))
  assert.deepEqual(errors,[])
  console.log('Late spectator, interruption, selection, quota fallback, concurrent saves and best medal after reload OK')
}finally{await browser.close()}
