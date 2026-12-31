import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
try{
  const p=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
  const d=driver(p),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await d.clock()
  await p.addInitScript(()=>{
    window.pad={connected:true,axes:[0,0],buttons:Array.from({length:16},()=>({pressed:false}))}
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]})
  })
  await p.goto(url)
  await d.wait('home')
  const press=async i=>p.evaluate(i=>{
    pad.buttons[i].pressed=true
    advanceTime(17)
    pad.buttons[i].pressed=false
    advanceTime(17)
  },i)
  const shot=id=>p.screenshot({path:dir+'/'+id+'.jpg',quality:90})
  const label=async id=>{assert(await p.isVisible('#'+id));return p.textContent('#'+id)}
  const key=async()=>{await p.keyboard.press('ArrowLeft');await d.jump(17)}
  const touch=async id=>{await p.locator('#'+id).tap();await d.jump(17)}
  await p.locator('#start').tap()
  await p.locator('#openRace').tap()
  await d.jump(20)
  assert.equal(await d.current(),'grid')
  assert.equal(await label('mirror'),'Rear')
  await key()
  assert.equal(await label('mirror'),'Rear: C')
  await press(15)
  assert.equal(await label('mirror'),'Rear: RB')
  await d.ready()
  await press(9)
  assert.equal(await d.current(),'paused')
  assert.match(await label('resume'),/Start/)
  await shot('paused')
  await touch('manual')
  for(let i=0;i<14;i++){
    if(i===10)await touch('movesTab')
    const target='info'+i
    await touch(target)
    const hint=()=>label('guideKey')
    assert.equal(await hint(),i<10?'Tap Item':'Tap Special')
    await key()
    assert.equal(await hint(),i<10?'Press Space':'Press Shift')
    await press(13)
    assert.equal(await hint(),i<10?'Press South':'Press West')
    if(i===2 || i===10)await shot('pad-'+i)
    if(!i){
      await p.evaluate(()=>{pad.connected=false;dispatchEvent(new Event('gamepaddisconnected'))})
      assert.equal(await hint(),'Press Space')
      await p.evaluate(()=>{pad.connected=true})
      await press(12)
      assert.equal(await hint(),'Press South')
    }
  }
  await touch('deskBack')
  assert.equal(await d.current(),'paused')
  assert.equal(await label('resume'),'Resume')
  await key()
  assert.equal(await label('resume'),'Resume: P')
  await p.keyboard.press('p')
  await d.jump(34)
  assert.equal(await d.current(),'play')
  assert.equal(await p.getAttribute('#play','data-command'),'0')
  await touch('mirror')
  assert.equal(await label('mirror'),'Rear')
  assert.equal(await p.getAttribute('#play','data-rear'),'false')
  assert.deepEqual(errors,[])
  console.log('Grid, pause, all 14 guide entries, disconnect, reconnect and resume passed')
}finally{await browser.close()}
