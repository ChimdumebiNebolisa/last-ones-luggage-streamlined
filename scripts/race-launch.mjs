import { chromium } from 'playwright'
import { driver } from './flight-driver.mjs'
import assert from 'node:assert/strict'
const url=process.argv[2]||'http://127.0.0.1:4174/?graphics=balanced'
const browser=await chromium.launch({channel:'chromium'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const d=driver(page),errors=[]
  await d.clock()
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(url)
  await d.wait('home')
  const start=async()=>page.evaluate(()=>{document.querySelector('#start').click();const start=document.querySelector('#openRace');start.click();start.click()})
  const tick=()=>page.getAttribute('#play','data-tick')
  for(const gap of [3766,1433,1266,249,250,251]){
    await start()
    await page.keyboard.down('ArrowRight')
    await d.jump(gap)
    assert.equal(await tick(),'0')
    await d.ready()
    assert.equal(await tick(),'0')
    await d.jump(17)
    assert.equal(await page.getAttribute('#play','data-command'),'1')
    await page.keyboard.up('ArrowRight')
    await d.jump(gap)
    assert.equal(await d.current(),gap>250?'paused':'play')
    if(gap<=250)await d.click('#pause')
    await d.click('#back')
  }
  await start()
  await d.jump(3766);await d.jump(1433)
  assert.equal(await d.current(),'paused')
  assert(await page.isVisible('#lighter'))
  await d.click('#retry')
  await page.keyboard.down('ArrowLeft')
  for(let i=0;i<300 && await d.current()==='play';i++)await d.jump(200)
  assert.match(await page.textContent('#finish'),/^[234]/)
  await page.keyboard.up('ArrowLeft')
  await d.click('#again')
  await page.screenshot({path:process.argv[3]||'output/launch.png'})
  console.log('Grid stalls, steering, interruption, loss, retry',await page.evaluate(()=>document.querySelector('canvas').dataset.resources))
  assert.deepEqual(errors,[])
}finally{await browser.close()}
