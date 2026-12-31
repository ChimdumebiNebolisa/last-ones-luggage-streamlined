import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {driver} from './flight-driver.mjs'
import {Race} from '../src/race/sim.ts'
import {pilot} from './race-sweep.ts'
import {drive} from './race-inputs.mjs'

const [,,url,dir]=process.argv
const browser=await chromium.launch({channel:'chromium'})
mkdirSync(dir,{recursive:true})
const sizes=[[390,844],[360,800],[844,390],[1280,720],[1366,768],[1920,1080],[1093,614],[320,568]]
const rows=[],issues=[]
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),d=driver(page)
  await d.clock()
  await page.goto(url)
  await d.wait('home')
  const click=id=>d.click('#'+id)
  async function measure(label,buttons){
    for(const [width,height] of sizes){
      await page.setViewportSize({width,height})
      await d.jump(35)
      const result=await page.evaluate(buttons=>{
        const panel=document.querySelector('#result')
        panel.scrollTop=0
        const r=panel.getBoundingClientRect()
        const available=buttons.map(id=>{
          const button=document.getElementById(id)
          const b=button.getBoundingClientRect()
          const hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)
          return [id,Math.round(b.height),button.contains(hit) && b.left>=0 && b.right<=innerWidth && b.top>=0 && b.bottom<=innerHeight && b.bottom<=r.bottom+1]
        })
        return {available,overflow:panel.scrollWidth-panel.clientWidth,scroll:panel.scrollHeight-panel.clientHeight}
      },buttons)
      const row={label,width,height,...result}
      rows.push(row)
      if(result.overflow>1 || !result.available.every(([,h,ok])=>h>=44 && ok))issues.push(row)
      if(width===360 || width===844 || width===1280 || issues.includes(row))
        await page.screenshot({path:dir+'/'+label+'-'+width+'.jpg',quality:94})
    }
  }
  for(const mode of [5,7,6,3]){
    await click('start')
    const r=new Race()
    while(!r.result)r.step(pilot(r,mode))
    await page.evaluate(()=>window.pressed=[])
    const st=await drive(page,r.replay.commands,r.tick+1)
    assert.equal(st.state,'result')
    assert.equal(+st.finish[0],r.place)
    await d.jump(450)
    await page.setViewportSize({width:360,height:800})
    for(const id of ['quickRetry','handoff','skipScene'])assert(await page.isVisible('#'+id))
    await page.screenshot({path:dir+'/fold-'+r.place+'.jpg',quality:94})
    await click('skipScene')
    await measure('place-'+r.place,['again','next'])
    await click('next')
  }
  for(const n of [0,1,2]){
    await click('campaign');await click('series'+n);await click('openRace')
    await page.evaluate(()=>{for(let i=0;i<950 && document.querySelector('main').dataset.state==='play';i++)advanceTime(190)})
    await d.jump(2100)
    await measure('series-'+n,['continueCup','again','next'])
    await click('next')
  }
  console.log(rows.length,'views;',issues.length,'unusable actions')
  writeFileSync(dir+'/layout.json',JSON.stringify({rows,issues},null,2))
  assert.equal(issues.length,0)
}finally{await browser.close()}
