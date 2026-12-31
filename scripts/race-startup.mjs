import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'

const [,,url,dir]=process.argv
const browser=await chromium.launch({channel:'chromium'})
mkdirSync(dir,{recursive:true})
const results=[],errors=[]
try{
  const context=await browser.newContext({viewport:{width:1280,height:720}})
  const p=await context.newPage(),cdp=await context.newCDPSession(p)
  p.on('pageerror',e=>errors.push(e.message))
  await cdp.send('Network.enable')
  await cdp.send('Network.setBlockedURLs',{urls:['https://*','*/api/*']})
  for(const condition of ['cold','repeat','slow']){
    if(condition==='slow'){
      await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:110,downloadThroughput:600000,uploadThroughput:250000})
    }
    await p.goto(url,{waitUntil:'domcontentloaded'})
    await p.waitForSelector('main[data-state=home][data-renderer=balanced]',{timeout:45000})
    const data=await p.evaluate(async()=>{
      const state=()=>document.querySelector('main').dataset.state
      const mark=name=>performance.getEntriesByName('flight-'+name).at(-1).startTime
      const resources=performance.getEntriesByType('resource')
      const sky=resources.find(r=>r.name.includes('/mayday-'))
      const nav=performance.getEntriesByType('navigation')[0]
      document.querySelector('#start').click()
      const before=performance.now()
      document.querySelector('#openRace').click()
      const grid=performance.now()
      if(state()!=='grid')throw Error('Race did not open the grid')
      const frame=()=>new Promise(done=>requestAnimationFrame(()=>done(performance.now())))
      const visible=await frame()
      while(state()==='grid' && performance.now()-before<12000)await frame()
      if(state()!=='play')throw Error('Launch interrupted')
      const go=performance.now()
      dispatchEvent(new KeyboardEvent('keydown',{code:'ArrowRight',key:'ArrowRight'}))
      const play=document.querySelector('#play')
      while(play.dataset.command!=='1' && performance.now()-go<1200)await frame()
      const steer=performance.now()-go
      dispatchEvent(new KeyboardEvent('keyup',{code:'ArrowRight',key:'ArrowRight'}))
      if(play.dataset.command!=='1')throw Error('No input response')
      document.querySelector('#pause').click()
      return {ready:mark('ready'),bytes:nav.transferSize+resources.reduce((n,r)=>n+r.transferSize,0),
        download:sky.responseEnd-sky.startTime,decodeAfterTransfer:mark('backdrop')-sky.responseEnd,
        scene:mark('ready')-mark('scene'),clickToGrid:grid-before,clickToGridFrame:visible-before,
        gridFrameToGo:go-visible,goToSteer:steer,steeringTick:+play.dataset.steerTick,
        account:resources.some(r=>/\/(api\/|assets\/login-)/.test(r.name)),
        assets:resources.map(r=>[new URL(r.name).pathname,r.transferSize,r.startTime,r.responseEnd])}
    })
    const {assets,...sample}=data
    results.push({condition,...data})
    console.log(condition,JSON.stringify(sample))
    writeFileSync(dir+'/loads.json',JSON.stringify(results,null,2))
    assert.equal(sample.account,false)
    assert(sample.gridFrameToGo>=2400)
    assert(sample.steeringTick>=1)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
