import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'})
const errors=[],d=driver(p)
p.on('pageerror',e=>errors.push(e.message))
const click=id=>d.click('#'+id)
const cdp=await p.context().newCDPSession(p)
const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
const centre=async (id,index=1)=>{
  const box=await p.locator('#'+id).boundingBox()
  assert(box,id)
  const {x,y,width,height}=box
  return {x:x+width/2,y:y+height/2,id:index}
}
const shot=name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:93})
async function play(i){
  await d.ready()
  const seen=[]
  for(let step=0;step<45;step++){
    const [state,action,tick]=await p.evaluate(()=>{
      const main=document.querySelector('main'),note=document.querySelector('#lessonNote')
      for(let n=0;n<180 && main.dataset.state==='play' && !note.dataset.action;n++)advanceTime(150)
      return [main.dataset.state,note.dataset.action,document.querySelector('#play').dataset.tick]
    })
    if(state!=='play'){
      assert(['grid','lessonResult'].includes(state))
      console.log(i,seen.join(' '),tick,state)
      return
    }
    assert(action,'No prompt in lesson '+i)
    if(!seen.length){
      const snapshot=()=>p.locator('#play').evaluate(el=>JSON.stringify(el.dataset))
      const frozen=await snapshot()
      await d.jump(30500)
      assert.equal(await d.current(),'play','Teaching hold entered Pause')
      assert.equal(await snapshot(),frozen,'Teaching hold changed the approach')
    }
    seen.push(action)
    await shot('lesson-'+i+'-'+step+'-'+action)
    for(const el of await p.locator('.slots button').evaluateAll(bs=>bs.map(b=>[b.id,b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight,b.innerText]))){
      assert(el[1]<=1 && el[2]<=1,'Clipped action '+el)
    }
    if(action==='release')await send('touchEnd')
    else if(action==='right' || action==='left'){
      await send('touchStart',{x:action==='right'?309:80,y:380,id:1})
    }else if(action==='rear'){
      await p.setViewportSize({width:844,height:390})
      await d.jump(80)
      assert.equal(await p.getAttribute('#play','data-tick'),tick)
      await send('touchStart',await centre('mirror'))
      await d.jump(40)
      assert.equal(await p.getAttribute('#lessonNote','data-action'),'item')
      assert.equal(await p.getAttribute('#play','data-rear'),'true')
      await shot('held-mirror')
      await send('touchStart',await centre('mirror'),await centre('item',2))
    }else await send('touchStart',await centre(action==='special'?'special':'item'))
    await d.jump(50)
    if(!['right','release'].includes(action)){
      await send('touchEnd')
      await d.jump(35)
    }
  }
  throw Error('Unresolved prompt in '+i+' '+seen)
}
try{
  await d.clock()
  await p.goto(url)
  await d.wait('home')
  await click('tutorial')
  await click('guided')
  for(let i=0;i<6;i++)await play(i)
  await d.ready()
  await d.wait('play')
  await click('pause')
  await click('back')
  await click('passport')
  assert.match(await p.innerText('#profile'),/6.6/)
  assert.equal(await p.locator('#profile .stamped').count(),0)
  await click('closeProfile')
  for(let i=5;i>=0;i--){
    await p.setViewportSize({width:390,height:844})
    await click('tutorial')
    await click('lesson'+i)
    await play(i)
    assert.equal(await p.textContent('#grade'),'Cleared')
    await click('exitLesson')
    await click('deskBack')
  }
  await click('passport')
  assert.match(await p.innerText('#profile'),/6.6/)
  assert.equal(await p.locator('#profile .stamped').count(),0)
  assert.deepEqual(errors,[])
  console.log('Touch guided and reverse practice cleared, Rear + Item, rotation, six credits only')
}finally{await browser.close()}
