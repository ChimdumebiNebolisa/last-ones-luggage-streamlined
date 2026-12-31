import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {roads} from '../src/race/course.ts'
import {resolve} from '../src/race/drivers.ts'
import {guide,lessons} from '../src/race/school.ts'
import {boards} from '../src/race/ranking.ts'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const errors=[]
try{
  for(const [width,height] of [[360,800],[844,390],[1280,720]]){
    const p=await browser.newPage({viewport:{width,height},hasTouch:width!==1280,reducedMotion:'reduce'})
    p.on('pageerror',e=>errors.push(e.message))
    const d=driver(p),click=id=>d.click('#'+id)
    async function shot(name,selector){
      if(selector)await p.locator(selector).evaluate(e=>e.scrollIntoView({block:'nearest'}))
      await d.jump(17)
      await p.screenshot({path:dir+'/'+width+'-'+name+'.jpg',quality:92})
    }
    await d.clock()
    await p.goto(url)
    await d.wait('home')
    await d.renderer(new URL(url).searchParams.get('graphics'))
    await click('garage')
    let first
    for(let i=0;i<16;i++){
      const pilot=i>>2,body=i%4
      await click('pilot'+pilot)
      await click('body'+body)
      if(i===0 || i===15){
        const buffer=await p.screenshot({clip:{x:0,y:0,width:width,height:Math.floor(height*.36)}})
        if(i===0)first=buffer
        else assert(!buffer.equals(first),'Changing the loadout must update a reduced motion preview')
      }
      const values=await p.locator('[role=meter]').evaluateAll(es=>es.map(e=>[+e.getAttribute('aria-valuenow'),parseFloat(e.firstElementChild.style.width)/10]))
      assert.deepEqual(values,resolve(body).ratings.map(v=>[v,v]))
    }
    for(const [i,road] of roads.entries()){
      await click('road'+i)
      assert.deepEqual(await p.locator('.route svg text').allTextContents(),['S','1','2','F'])
      const strokes=await p.locator('.route polyline').evaluateAll(lines=>lines.map(l=>l.getAttribute('stroke')))
      const landmarks=i===1?['#10243c','#6aeaca']:i===2?['#ffce41']:[]
      assert.deepEqual(strokes,['#6aeaca',...road.divider[1]?['#ffce41']:[],...landmarks,'#91b7db'])
      assert((await p.innerText('.route')).includes(String(road.length)))
      await shot('map-'+i,'.route')
    }
    console.log(width,'16 sets of ratings and fills, six maps')
    await click('lost')
    for(let i=0;i<14;i++){
      if(i===10)await click('movesTab')
      await click('info'+i)
      assert.equal(await p.locator('#desk h3').textContent(),guide[i][0])
      assert.equal(await p.locator('#demoPhase').textContent(),'Ready: '+guide[i][0])
      await p.evaluate(()=>{for(let i=0;i<4;i++)document.querySelector('#stepDemo').click()})
      assert((await p.locator('#demoPhase').textContent()).startsWith('Using '))
      if(i===9 || i===2 || i===13 || width===1280)await shot('guide-'+i,'#stepDemo')
    }
    console.log(width,'ten pickups and four native special demonstrations')
    await click('deskBack')
    await click('selectDriver')
    assert.equal(await p.locator('#pilot3').getAttribute('aria-pressed'),'true')
    await click('selectTrack')
    assert.equal(await p.locator('#road5').getAttribute('aria-pressed'),'true')
    await click('deskBack')
    await click('tutorial')
    for(let i=5;i>=0;i--){
      await click('watch'+i)
      assert.equal(await p.textContent('#demoText'),lessons[i][1])
      await click('stepSkill')
      if(i===5 || i===0)await shot('preview-'+i,'#demoText')
    }
    await click('deskBack')
    await click('passport')
    assert.equal(await p.locator('.stamped').count(),0)
    await shot('passport')
    await click('closeProfile')
    await click('rankings')
    await click('global')
    assert.deepEqual(await p.locator('#globalBoard option').allTextContents(),boards)
    for(let i=0;i<10;i++){
      await p.selectOption('#globalBoard',String(i))
      assert.equal(await p.locator('#filters').isVisible(),i>0 && i<7)
      if(i>0 && i<7){
        await p.selectOption('#pilotFilter','3')
        await p.selectOption('#carFilter','2')
        if(i===2)await shot('board')
        await click('resetFilters')
        for(const el of ['#pilotFilter','#carFilter'])assert.equal(await p.inputValue(el),'0')
      }
    }
    assert((await p.textContent('#globalRows')).includes('unavailable'))
    console.log(width,'reverse previews without credit, ten boards, both filters, offline notice')
    await p.close()
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
