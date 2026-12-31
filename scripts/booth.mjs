import { driver } from './flight-driver.mjs'
import { COURSE } from '../src/courses.ts'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

assert(process.argv[2], 'Usage: node scripts/booth.mjs <baseURL>')
const url = new URL(process.argv[2])
const browser = await chromium.launch({channel:'chromium'})
const external = [], errors = []

try {
  url.searchParams.set('graphics','legacy')
  // A malformed record with duplicate IDs should leave one clearable score.
  const duplicate = { id: 'fixture', name: 'OLD', score: 1000 }
  const context = await browser.newContext({
    reducedMotion: 'reduce', viewport: { width: 800, height: 450 }, serviceWorkers: 'block',
    storageState: { cookies: [], origins: [{ origin: url.origin, localStorage: [
      { name: 'youx3:board:v1:A-v1', value: 'untouched original' },
      { name: 'youx3:board:v1:return-ticket-relay-v1', value: JSON.stringify([null, duplicate, duplicate, { score: 99999 }]) },
    ] }] },
  })
  context.setDefaultTimeout(10000)
  context.on('page', tab => tab.on('pageerror', error => errors.push(error.message)))
  await context.route('**/*', route => {
    const request = new URL(route.request().url())
    if (request.origin === url.origin) return route.continue()
    external.push(request.href)
    return route.abort()
  })

  const display = await context.newPage()
  const page = await context.newPage()
  const rows = display.locator('.yx-leaders li')
  const clear = page.locator('#clear')
  const {clock,select,play}=driver(page)
  await clock()
  async function ready() {
    await clear.waitFor({ state: 'attached' })
    await display.locator('main.yx-display').waitFor()
    await page.locator('main[data-state="home"]').waitFor()
    await display.locator('.yx-top span', { hasText: 'Next player' }).waitFor()
  }

  await display.goto(new URL('?display', url).href)
  await page.goto(url.href)
  await ready()
  assert.deepEqual(await rows.allTextContents(), ['OLD1000'])
  await page.locator('#settings').press('Enter')
  for (const confirm of [false, true]) {
    const [type] = await Promise.all([
      page.waitForEvent('dialog').then(async dialog => {
        if (confirm) await dialog.accept()
        else await dialog.dismiss()
        return dialog.type()
      }),
      clear.press('Enter'),
    ])
    assert.equal(type, 'confirm')
    if (confirm) await clear.waitFor({ state: 'hidden' })
    await rows.waitFor({ state: confirm ? 'hidden' : 'visible' })
    assert.equal(await clear.isVisible(), !confirm)
  }

  assert.equal(await page.evaluate(()=>localStorage.getItem('youx3:board:v1:A-v1')),'untouched original')
  // A fresh player document must work even when the storage getter throws.
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Storage disabled', 'SecurityError') },
  }))
  await page.reload()
  await display.reload()
  await ready()
  assert.equal(await rows.count(), 0)
  await select(COURSE.A)
  await play()
  await page.locator('main[data-state="result"]').waitFor()
  assert.equal(Number(await page.locator('#final').textContent()), 3000)
  const save = await page.locator('#save').boundingBox()
  assert(save)
  await page.mouse.dblclick(save.x + save.width / 2, save.y + save.height / 2)
  await page.locator('#rank').filter({hasText:/#1/}).waitFor()
  assert.match(await page.locator('#rank').textContent(), /#1.*Memory only/)
  await rows.waitFor()
  assert.deepEqual(await rows.allTextContents(), ['GUEST3000'])
  await page.locator('#next').press('Enter')
  await display.reload()
  await ready()
  assert.deepEqual(await rows.allTextContents(), ['GUEST3000'])

  // Deliver old sequence and old session snapshots while the player clock is paused.
  await display.evaluate(async session => {
    const old = new BroadcastChannel('youx3:display:v1')
    old.postMessage({session:session+1,at:Date.now(),seq:11,state:'live',score:500})
    old.close()
    const sender = new BroadcastChannel('youx3:display:relay:v2')
    const observer = new BroadcastChannel(sender.name)
    for (const [origin, seq] of [[session, 0], [session - 1, 999999]]) {
      const delivered = new Promise(resolve => { observer.onmessage = resolve })
      sender.postMessage({ version:2, tiers:[], course:"A", session: origin, seq, at: Date.now(), state: 'live', phase: 'Stale',
        score: 0, label: '', positions: [2], entries: [] })
      await delivered
    }
    sender.close()
    observer.close()
  }, await page.evaluate(() => performance.timeOrigin))
  assert.equal(await display.locator('main').getAttribute('data-feed'), 'idle')
  assert.deepEqual(await rows.allTextContents(), ['GUEST3000'])
  await page.reload()
  await display.reload()
  await ready()
  assert.equal(await rows.count(), 0)
  assert.equal(await clear.isVisible(), false)
  assert.deepEqual(errors, [])
  assert.deepEqual(external, [])
  console.log('Booth OK', url.origin, 'malformed data, cancel/clear, guest double save, memory fallback, reload, stale feeds, 0 external requests')
} finally {
  await browser.close()
}
