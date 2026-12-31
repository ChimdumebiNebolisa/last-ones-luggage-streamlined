import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
const [,,url,dir]=process.argv
const b=await chromium.launch({channel:'chromium'})
mkdirSync(dir,{recursive:true})
const data=[],errors=[]
try{
  const p=await b.newPage(),d=driver(p)
  await d.clock()
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(url)
  await d.wait('home')
  await d.renderer('balanced')
  const click=id=>d.click('#'+id)
  const issues=[]
  for(const road of [0,1,2,3,4,5,0]){
    if(road){
      await click('garage')
      await click('road'+road)
      await click('openRace')
    }else await click('start')
    const runs=await p.evaluate(()=>{
      const main=document.querySelector('main'),play=document.getElementById('play'),c=document.querySelector('canvas')
      const runs=[]
      let last=''
      for(let i=0;i<600 && main.dataset.state==='play';i++){
        const {geometries,textures,programs}=JSON.parse(c.dataset.resources)
        const key=[geometries,textures,programs].join('/')
        if(key!==last){
          runs.push({tick:+play.dataset.tick,geometries,textures,programs})
          last=key
        }
        advanceTime(100)
      }
      return runs
    })
    assert.equal(await d.current(),'result')
    data.push({road,runs})
    console.log(road,JSON.stringify(runs))
    if(runs.length>1)issues.push(road)
    await click('handoff')
    assert.equal(await p.locator('canvas').count(),1)
    writeFileSync(dir+'/resources.json',JSON.stringify(data,null,2))
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(issues,[])
}finally{await b.close()}
