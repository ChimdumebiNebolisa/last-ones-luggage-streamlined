import { chromium } from 'playwright'
import { driver } from './flight-driver.mjs'
import { mkdirSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chromium'})
const errors=[],lost=[],steps=[]
try{
  for(const [width,height] of [[1280,720],[360,780],[844,390]]){
    const p=await b.newPage({viewport:{width,height}}),d=driver(p)
    p.on('pageerror',e=>errors.push(e.message))
    await d.clock()
    await p.goto(url)
    await d.wait('home')
    const tick=()=>p.getAttribute('#play','data-tick')
    const button=async(id,expected=id)=>{
      await p.locator('#'+id).focus()
      await p.keyboard.press('Enter')
      await d.jump(17)
      const active=await p.evaluate(()=>document.activeElement.id)
      steps.push({width,id,active,expected})
      if(active!==expected)lost.push([width,id,expected,active])
    }
    await d.startStandard()
    await d.jump(200)
    const at=await tick()
    await d.click('#pause')
    await button('manual','deskBack')
    await button('movesTab')
    for(let i=10;i<14;i++){
      await button('info'+i)
      if(i===11)await button('leadDemo')
      await button('replayDemo')
      await button('stepDemo')
    }
    const cards=await p.locator('.guide button').evaluateAll(nodes=>nodes.map(n=>{const {x,y}=n.getBoundingClientRect();return [x,y]}))
    assert.equal(cards.length,4)
    assert.equal(new Set(cards.map(c=>c[0])).size,2)
    assert.equal(new Set(cards.map(c=>c[1])).size,2)
    await p.locator('#movesTab').focus()
    await p.screenshot({path:dir+'/'+width+'-specials.jpg',quality:93})
    await button('itemsTab')
    for(let i=0;i<10;i++){
      await button('info'+i)
      if(i===1)await button('expiryDemo')
      if(i===2)await button('variant')
    }
    await button('deskBack','manual')
    assert.equal(await d.current(),'paused')
    assert.equal(await tick(),at)
    await d.click('#resume')
    await d.jump(17)
    assert.equal(await d.current(),'play')
    assert(+await tick()>+at)
    await p.close()
  }
  console.log(steps.length,'keyboard checks, lost focus',lost.length,lost.slice(0,6))
  assert.deepEqual(errors,[])
  assert.deepEqual(lost,[])
}finally{writeFileSync(dir+'/focus.json',JSON.stringify(steps,null,2));await b.close()}
