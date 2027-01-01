import assert from 'node:assert/strict'
import { mkdir,writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'
import { driver } from './flight-driver.mjs'
import { run } from './race-sweep.ts'
import { roads } from '../src/race/course.ts'
import { singleRace } from '../src/race/open.ts'
import { time } from '../src/race/feed.ts'

const base=new URL(process.argv[2]??'http://127.0.0.1:4173/')
const quality=process.argv[3]??'legacy'
const control=process.argv[4] && new URL(process.argv[4])
const out=quality==='legacy'?'output/booth':'output/booth/'+quality
await mkdir(out,{recursive:true})
const hardwareWindows=quality!=='legacy' && process.platform==='win32'
const browser=await chromium.launch(hardwareWindows?
  {channel:'chromium',args:['--use-angle=d3d11','--disable-features=Vulkan']}:
  {args:['--enable-unsafe-swiftshader']})
const external=[],errors=[],sessions=[]
const viewport={width:1280,height:720}
const context=await browser.newContext({viewport,serviceWorkers:'block'})
await context.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.origin===base.origin && !url.pathname.startsWith('/api/'))return route.continue()
  external.push(url.href)
  return route.abort()
})
function errorChecks(page){
  page.on('pageerror',error=>errors.push(error.message))
  page.on('response',response=>{if(response.status()>=400)errors.push(response.status()+' '+response.url())})
}
const monitor=await context.newPage()
errorChecks(monitor)
const monitorUrl=new URL('?display',base).href
await monitor.goto(monitorUrl)
await monitor.getByText('No winning times today.',{exact:false}).waitFor()
assert.equal(await monitor.locator('canvas').count(),0)
const page=await context.newPage()
errorChecks(page)
await page.bringToFront()
const d=driver(page)
const url=new URL(base)
url.searchParams.set('graphics',quality)
const field=page.locator('#play')
const state=()=>page.getAttribute('main','data-state')
const rows=monitor.locator('.boardTimes li')
const shot=(page,name)=>page.screenshot({path:out+'/'+name+'.png',animations:'disabled',timeout:20000})
const setup=(road=0,driver=0,body=0)=>singleRace({road,driver,body})
function replay(policy,road=0,driver=0,body=0){
  return run(policy,9,true,setup(road,driver,body))
}
async function drive(trace,limit){
  await page.evaluate(({trace,limit})=>{
    const field=document.querySelector('#play')
    const held=[false,false,false,false]
    const codes=['ArrowLeft','ArrowRight','ShiftLeft','Space']
    const start=Number(field.dataset.tick)
    let tick=start
    const move=end=>{
      while(tick<end && document.querySelector('main').dataset.state==='play'){
        const frames=Math.min(end-tick,10)
        window.advanceTime(frames*1000/60)
        tick+=frames
      }
    }
    for(const [at,steer,boost,item] of trace){
      if(at<start || at>=limit)continue
      move(at)
      if(document.querySelector('main').dataset.state!=='play')break
      for(const [i,down] of [steer<0,steer>0,!!boost,!!item].entries()){
        if(down!==held[i])dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:codes[i],code:codes[i],bubbles:true}))
        held[i]=down
      }
    }
    move(limit)
    for(const [i,down] of held.entries())if(down)
      dispatchEvent(new KeyboardEvent('keyup',{key:codes[i],code:codes[i],bubbles:true}))
  },{trace,limit})
}
async function finish(replay,expected){
  assert.equal(replay.place,expected)
  await drive(replay.trace,Math.ceil(replay.time*60)+5)
  await d.wait('result')
  await d.jump(3000)
  if(quality!=='legacy' && !await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)){
    assert.equal(await page.locator('#skipScene').isVisible(),true)
    assert.equal(await page.locator('#result').isVisible(),false)
    await d.jump(expected===1?5300:900)
  }
  assert.match(await page.locator('#finish').textContent(),new RegExp('^'+['','1st','2nd','3rd','4th'][expected]))
  assert.match(await page.locator(expected===1?'#finish':'#cause').textContent(),new RegExp(time(replay.time).replace('.','\\.')))
  assert.equal(await page.locator('canvas').count(),1)
  const joke=page.locator('#joke')
  assert.equal(await joke.isVisible(),true)
  const quip=(await joke.textContent()).trim()
  assert.ok(quip)
  assert.notEqual(quip,sessions.findLast(session=>session.place===expected)?.quip)
  sessions.push({track:await field.getAttribute('data-road'),place:expected,seconds:replay.time,quip,graphics:await frame()})
}
async function frame(){
  return page.locator('canvas').evaluate(canvas=>({
    width:canvas.width,height:canvas.height,renderer:document.querySelector('main').dataset.renderer,
    gpu:document.querySelector('main').dataset.gpu,resources:JSON.parse(canvas.dataset.resources??'{}')
  }))
}
try{
  await page.goto(url.href)
  await page.waitForSelector('main[data-state=home]',{timeout:45000})
  assert.equal(await page.title(),'Last One’s Luggage!')
  assert.equal(await page.getByRole('button',{name:'Quick Race',exact:true}).count(),1)
  assert.equal(await page.getByRole('button',{name:'Standard Race',exact:true}).count(),1)
  assert.equal(await page.getByRole('button',{name:/Passport|Campaign|Trophies/}).count(),0)
  assert.equal(await page.getAttribute('main','data-renderer'),quality,await page.locator('#fallback').textContent())
  await shot(page,'home')
  await d.clock(true)
  await d.click('#start')
  assert.equal(await page.locator('#choices-driver button').count(),4)
  assert.equal(await page.locator('#choices-vehicle button').count(),4)
  assert.equal(await page.locator('#choices-track button:visible').count(),6)
  assert.equal(await page.locator('#selectTrack').getAttribute('aria-pressed'),'true')
  await shot(page,'setup')
  for(let i=0;i<roads.length;i++){
    await d.click('#road'+i)
    assert.equal(await page.locator('.dispatchSummary strong').textContent(),roads[i].name)
    assert.equal(await page.locator('.route svg').count(),1)
    assert.equal(await page.locator('canvas').count(),1)
  }
  await d.click('#road0')
  await d.click('#openRace')
  const grid=await frame()
  await shot(page,'race')
  assert.equal(await field.getAttribute('data-seed'),'9')
  const firstRun=replay(0)
  await finish(firstRun,1)
  await page.getByText('Daily track rank #1',{exact:false}).waitFor()
  assert.equal(await page.locator('#saved').textContent(),'Daily track rank #1. Daily best '+time(firstRun.time)+'.')
  await rows.filter({hasText:'GUEST'}).waitFor()
  await page.locator('#initials').fill('a9')
  await d.click('#record button')
  await rows.filter({hasText:'A9'}).waitFor()
  assert.equal(await rows.count(),1)
  await shot(page,'result')
  await shot(monitor,'leaderboard')

  await d.click('#again')
  assert.equal(await field.getAttribute('data-road'),roads[0].name)
  assert.equal(await field.getAttribute('data-tick'),'0')
  assert.equal(await field.getAttribute('data-item'),'0')
  assert.equal(await page.locator('#initials').inputValue(),'')
  const loss=replay(3)
  await finish(loss,loss.place)
  assert.match(await page.locator('#saved').textContent(),/First place is required/)
  assert.equal(await rows.count(),1)
  await d.click('#next')
  assert.equal(await state(),'home')

  await d.click('#start')
  await d.click('#pilot3')
  assert.match(await page.locator('.abilityCard').textContent(),/Freeze duration.*0\.6 s/)
  await d.click('#body2')
  await d.click('#road4')
  await d.click('#openRace')
  assert.equal(await field.getAttribute('data-driver'),'3')
  assert.equal(await field.getAttribute('data-body'),'2')
  assert.equal(await field.getAttribute('data-road'),roads[4].name)
  await page.keyboard.down('c')
  await d.jump(1000/60)
  assert.equal(await field.getAttribute('data-rear'),'true')
  await page.keyboard.up('c')
  await d.jump(251)
  await d.wait('paused')
  assert.match(await page.locator('#why').textContent(),/The game was interrupted/)
  await d.click('#back')
  assert.equal(await state(),'home')

  await d.click('#start')
  assert.equal(await page.locator('#pilot0').getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#body0').getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('#road0').getAttribute('aria-pressed'),'true')
  await d.click('#road5')
  await d.click('#openRace')
  assert.equal(await field.getAttribute('data-road'),roads[5].name)
  await finish(replay(5,5),1)
  await page.getByText('Daily track rank #1',{exact:false}).waitFor()
  assert.equal(await rows.count(),1)
  await monitor.locator('#monitorBoard select').selectOption({index:5})
  await rows.filter({hasText:'GUEST'}).waitFor()
  await monitor.reload()
  await rows.filter({hasText:'A9'}).waitFor()
  await monitor.clock.setFixedTime(new Date(Date.now()+86400000))
  await monitor.getByText('No winning times today.',{exact:false}).waitFor()
  assert.equal(await rows.count(),0)
  await monitor.clock.setFixedTime(new Date())
  await rows.filter({hasText:'A9'}).waitFor()

  // Confirm the in-game board can read the same committed rows after a player reload.
  await page.reload()
  await d.wait('home')
  await d.click('#rankings')
  await page.locator('#dailyBoard .boardTimes li').filter({hasText:'A9'}).waitFor()
  assert.deepEqual(errors,[])
  assert.deepEqual(external,[])
  await context.close()

  const phone=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  await phone.route('**/*',route=>new URL(route.request().url()).origin===base.origin?route.continue():route.abort())
  const mobile=await phone.newPage()
  errorChecks(mobile)
  const m=driver(mobile)
  await mobile.goto(url.href)
  await mobile.waitForSelector('main[data-state=home]',{timeout:45000})
  await m.clock(true)
  await mobile.locator('#start').tap()
  assert.equal(await mobile.locator('#choices-track button:visible').count(),6)
  await shot(mobile,'mobile-setup')
  await mobile.locator('#road2').tap()
  await mobile.locator('#openRace').tap()
  await m.ready()
  assert.equal(await mobile.getAttribute('#play','data-road'),roads[2].name)
  const touch=await phone.newCDPSession(mobile)
  await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:70,y:340}]})
  await m.jump(50)
  assert.equal(await mobile.getAttribute('#play','data-command'),'-1')
  await touch.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:290,y:340}]})
  await m.jump(50)
  assert.equal(await mobile.getAttribute('#play','data-command'),'1')
  await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await m.jump(50)
  assert.equal(await mobile.getAttribute('#play','data-command'),'0')
  await mobile.locator('#pause').tap()
  await m.wait('paused')
  await mobile.locator('#back').tap()
  await m.wait('home')
  assert.deepEqual(errors,[])
  await phone.close()

  await writeFile(out+'/functional.json',JSON.stringify({browser:browser.version(),viewport,quality,grid,sessions,
    trackPreviews:roads.map(road=>road.name),touch:true,external,errors},null,2))

  if(control){
    const measurements=[]
    for(const target of [control,base]){
      const cx=await browser.newContext({viewport,serviceWorkers:'block'})
      await cx.route('**/*',r=>new URL(r.request().url()).origin===target.origin && !new URL(r.request().url()).pathname.startsWith('/api/')?r.continue():r.abort())
      const sample=await cx.newPage()
      const site=new URL(target)
      site.searchParams.set('graphics',quality)
      await sample.goto(site.href)
      await sample.waitForSelector('main[data-state=home]',{timeout:45000})
      const original=target===control && await sample.locator('#garage').count()>0
      await sample.locator(original?'#garage':'#start').click()
      if(original)await sample.locator('#openRace').evaluate(button=>{
        const random=Math.random
        try { Math.random=()=>0;button.click() }
        finally { Math.random=random }
      })
      else await sample.locator('#openRace').click()
      await sample.waitForSelector('main[data-state=play]',{timeout:25000})
      const measured=await sample.evaluate(async()=>{
        const art=document.querySelector('canvas')
        const times=[]
        let prev=await new Promise(requestAnimationFrame)
        for(let i=0;i<60;i++){
          const next=await new Promise(requestAnimationFrame)
          times.push(next-prev)
          prev=next
        }
        const {state,renderer,gpu}=document.querySelector('main').dataset
        const {tick,road,driver,body,seed}=document.querySelector('#play').dataset
        const ordered=times.slice().sort((a,b)=>a-b)
        return {state,renderer,gpu,tick,road,driver,body,seed,width:art.width,height:art.height,dpr:devicePixelRatio,
          medianMs:ordered[30],p95Ms:ordered[56],longestMs:ordered[59]}
      })
      await shot(sample,target===control?'baseline-live':'streamlined-live')
      measurements.push({origin:target.origin,...measured})
      await cx.close()
    }
    await writeFile(out+'/comparison.json',JSON.stringify(measurements,null,2))
  }
  console.log('Booth smoke checks passed',sessions)
}finally{
  await browser.close()
}
