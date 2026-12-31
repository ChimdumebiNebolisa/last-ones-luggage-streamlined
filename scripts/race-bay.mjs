import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {driver} from './flight-driver.mjs'
import {drivers,resolve} from '../src/race/drivers.ts'
import {roads} from '../src/race/course.ts'

const [,,url,dir]=process.argv
const browser=await chromium.launch({channel:'chromium'})
const tier=new URL(url).searchParams.get('graphics')
mkdirSync(dir,{recursive:true})
const problems=[],samples=[]
try{
  for(const [width,height] of [[1280,720],[360,800],[844,390],[320,568]]){
    const p=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'}),d=driver(p)
    const click=id=>d.click('#'+id)
    const cdp=await p.context().newCDPSession(p)
    p.on('pageerror',e=>problems.push(e.message))
    await d.clock()
    await p.goto(url)
    await d.wait('home')
    await d.renderer(tier)
    await p.evaluate(()=>document.fonts.ready)
    await click('garage')
    const photo=async name=>p.screenshot({path:dir+'/'+width+'-'+name+'.jpg',quality:92})
    await photo('enter')
    const x=Math.floor(width*(width>height?.74:.4)),y=Math.floor(height*(width>height?.53:.19))
    if(width===320)await p.addStyleTag({content:'#desk {font-size:17px}'})
    const touch=async(type,dx=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:x+dx,y}]})
    const preview=()=>p.screenshot({clip:width>height?{x:width*.56,y:0,width:width*.44,height}:{x:0,y:0,width,height:height*.38}})
    const old=await preview()
    await touch('touchStart')
    await touch('touchMove',80)
    await touch('touchEnd')
    await d.jump(20)
    await photo('turn')
    if((await preview()).equals(old))problems.push([width,'touch did not rotate'])
    let dx=1.8
    for(let i=0;i<16;i++){
      const driver=i>>2,body=i%4
      await click('pilot'+driver)
      assert.equal(await p.locator('#desk').getAttribute('data-presentation'),'driver')
      assert.equal(await p.locator('#choices-driver').isVisible(),true)
      assert.equal(await p.locator('#choices-vehicle').isVisible(),false)
      assert.equal(await p.getByRole('meter').count(),0)
      assert.match(await p.locator('#choices-driver').innerText(),new RegExp(drivers[driver].boost.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&'),'i'))
      await click('body'+body)
      assert.equal(await p.locator('#desk').getAttribute('data-presentation'),'vehicle')
      assert.equal(await p.locator('#choices-vehicle').isVisible(),true)
      assert.equal(await p.locator('#choices-driver').isVisible(),false)
      const current=await p.evaluate(()=>{
        const root=document.querySelector('#garageBody'),open=document.querySelector('#openRace')
        const rect=open.getBoundingClientRect()
        const first=document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)
        return {selected:[...document.querySelectorAll('.chosen')].map(b=>b.id),ratings:[...document.querySelectorAll('[role=meter]')].map(el=>+el.getAttribute('aria-valuenow')),text:root.innerText,overflow:root.scrollWidth-root.clientWidth,reachable:open.contains(first),focus:document.activeElement.id}
      })
      assert(current.selected.includes('pilot'+driver) && current.selected.includes('body'+body))
      assert.equal(current.focus,'body'+body)
      assert.deepEqual(current.ratings,resolve(body).ratings)
      assert(current.text.includes(drivers[body].storyCar))
      if(current.overflow>1||!current.reachable)problems.push([width,i,current.overflow,current.reachable])
      if(width===1280){
        for(const [side,angle] of [['front',0],['three',.71],['side',1.57],['rear',3.14]]){
          const offset=Math.round((angle-dx)/.014)
          await p.mouse.move(x,y)
          await p.mouse.down()
          await p.mouse.move(x+offset,y)
          await p.mouse.up()
          dx+=offset*.014
          await p.screenshot({path:dir+'/pair-'+i+'-'+side+'.jpg',clip:{x:695,y:75,width:515,height:525},quality:92})
        }
      }
    }
    for(const [road,track] of roads.entries()){
      await click('road'+road)
      assert.equal(await p.locator('#desk').getAttribute('data-presentation'),'track')
      assert.equal(await p.locator('#choices-track').isVisible(),true)
      await p.locator('.route').evaluate(el=>el.scrollIntoView({block:'nearest'}))
      const map=await p.locator('.route svg').evaluate(el=>({line:[...el.querySelector('polyline').points].map(p=>[p.x,p.y]),marks:[...el.querySelectorAll('circle')].map(c=>[c.cx.baseVal.value,c.cy.baseVal.value])}))
      const [split,merge,wall]=track.divider
      const pos=s=>track.point(s,track.separated(s)?wall+1.5:0)
      const points=map.line.map((_,i)=>pos(i*track.length/200))
      const all=merge?points.concat(Array.from({length:41},(_,i)=>track.point(split+(merge-split)*i/40,wall-1.5))):points
      const xs=all.map(p=>p.x),zs=all.map(p=>p.z)
      const scale=Math.min(264/(Math.max(...zs)-Math.min(...zs)),121/(Math.max(...xs)-Math.min(...xs)))
      function check([x,y],point){
        assert(Math.abs(x-(145-(point.z-(Math.min(...zs)+Math.max(...zs))/2)*scale))<.001)
        assert(Math.abs(y-(74+(point.x-(Math.min(...xs)+Math.max(...xs))/2)*scale))<.001)
      }
      map.line.forEach((xy,i)=>check(xy,points[i]))
      map.marks.forEach((xy,i)=>check(xy,track.point([0,...track.lines][i])))
      samples.push({width,road,scale,marks:map.marks})
      await photo('track'+road)
    }
    await click('lost')
    await click('deskBack')
    await photo('return')
    assert.deepEqual(await p.locator('.chosen').evaluateAll(es=>es.map(e=>e.id)),['pilot3','body3','road5'])
    await click('openRace')
    const selected=await p.locator('#play').evaluate(el=>[el.dataset.driver,el.dataset.body,el.dataset.road])
    assert.deepEqual(selected,['3','3',roads[5].name])
    await click('pause');await click('back')
    await click('start')
    assert.equal(await p.getAttribute('#play','data-road'),roads[0].name)
    assert.equal(await p.locator('canvas').count(),1)
    await p.close()
    console.log(width,'pairing, guide return, course projection, launch, Standard return')
  }
  writeFileSync(dir+'/checks.json',JSON.stringify({problems,samples},null,2))
  assert.deepEqual(problems,[])
}finally{await browser.close()}
