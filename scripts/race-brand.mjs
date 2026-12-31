import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {driver} from './flight-driver.mjs'
import {archive} from '../src/race/records.ts'

const [,,url,dir]=process.argv
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chromium'})
const origin=new URL(url).origin
const viewport={width:1280,height:720}
const picture=(p,name)=>p.screenshot({path:dir+'/'+name+'.jpg',quality:95})
const errors=[]
const clean=async p=>{
  const labels=await p.evaluate(()=>[document.title,document.body.innerText,...Array.from(document.querySelectorAll('meta,[aria-label],[title],[alt]'),el=>el.content||el.ariaLabel||el.title||el.alt)])
  assert.doesNotMatch(labels.filter(s=>!s?.startsWith('https://youx3.vercel.app/')).join('\n'),/you\s*[x×]\s*3/i)
}
try{
  for(const chunk of ['game','index','scene']){
    const p=await browser.newPage({viewport})
    await p.route('**/assets/'+chunk+'-*.js',r=>r.abort(),{times:1})
    await p.goto(url)
    if(chunk!=='scene'){
      await p.waitForSelector('#retryLoad',{timeout:4500})
      await clean(p)
      assert.equal(await p.evaluate(()=>document.activeElement.id),'retryLoad')
      await picture(p,'retry-'+chunk)
      await p.keyboard.press('Enter')
    }
    await p.waitForSelector('main[data-state=home]')
    if(chunk==='scene')assert.equal(await p.getAttribute('main','data-renderer'),'legacy')
    await p.click('#start')
    await p.click('#openRace')
    await p.waitForSelector('main[data-state=grid]')
    console.log(chunk,'failure recovered to grid')
    await p.close()
  }
  const c=await browser.newContext({viewport})
  c.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
  const p=await c.newPage(),d=driver(p)
  await d.clock()
  const entry=JSON.stringify([{id:'flight9',name:'ABC',time:50}])
  let release
  const gate=new Promise(done=>release=done)
  await p.route('**/assets/scene-*.js',async r=>{await gate;await r.continue()},{times:1})
  await p.goto(url,{waitUntil:'domcontentloaded'})
  await p.evaluate(([key,value])=>localStorage.setItem(key,value),[archive,entry])
  await p.waitForSelector('#loading[data-step=backdrop]')
  await p.waitForTimeout(400)
  await picture(p,'scale')
  release()
  await d.wait('home')
  await d.renderer('balanced')
  await p.evaluate(()=>document.fonts.ready)
  const display=await c.newPage()
  await display.goto(origin+'/?display')
  await display.waitForSelector('.display')
  await clean(display)
  const phase=[]
  const checkArchive=async()=>{
    await d.click('#rankings')
    assert.equal(await p.locator('#oldRows').count(),0)
    assert.equal(await p.evaluate(key=>localStorage.getItem(key),archive),entry)
    await d.click('#closeBoard')
  }
  await checkArchive()
  for(const ms of [0,250,940,3200,6900,8200,35100]){
    await d.jump(ms)
    const demo=await p.isVisible('#demo')
    assert.equal(demo,ms>35000)
    if(demo)await display.getByText(/Demo/).waitFor()
    await picture(p,'home-'+ms)
    await clean(p)
    await p.locator('#start').evaluate(b=>b.click())
    await p.locator('#openRace').evaluate(b=>b.click())
    assert.equal(await d.current(),'grid')
    assert(!await p.isVisible('#demo'))
    await d.ready()
    assert.equal(await d.current(),'play')
    phase.push({ms,demo,seed:await p.getAttribute('#play','data-seed')})
    await d.click('#pause');await d.click('#back')
  }
  assert(phase.every(s=>s.seed==='9'))
  await d.jump(35500)
  await p.keyboard.press('ArrowLeft')
  assert(!await p.isVisible('#demo'))
  await d.jump(35500)
  await p.mouse.move(114,420)
  assert(!await p.isVisible('#demo'))
  await d.jump(35500)
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.waitForFunction(()=>document.getElementById('demo').hidden,null,{polling:25})
  await d.jump(50000)
  assert(!await p.isVisible('#demo'))
  await display.getByText('Next player').waitFor()
  await picture(display,'departures')
  await picture(p,'reduced')
  await p.reload()
  await d.wait('home')
  await checkArchive()
  await p.setViewportSize({width:390,height:844})
  await display.setViewportSize({width:390,height:844})
  await p.waitForTimeout(250)
  await picture(p,'phone')
  await picture(display,'phone-display')
  for(const path of ['/relay/?graphics=legacy','/relay/?display']){
    await display.goto(origin+path)
    await display.waitForSelector(path.includes('display')?'.yx-display':'main[data-state=home]')
    await clean(display)
    assert.match(await display.locator('link[rel=icon]').getAttribute('href'),/mark.svg/)
  }
  const icons=await p.evaluate(()=>[...document.querySelectorAll('link[rel*=icon],meta[property="og:image"]')].map(n=>new URL(n.href||n.content).pathname))
  assert.deepEqual(icons,['/flight-009.jpg','/luggage.svg','/luggage.png'])
  await p.setViewportSize({width:740,height:220})
  await p.setContent('<body style="margin:0;display:flex">'+['#fff','#09172a'].map(color=>'<div style="background:'+color+';padding:12px;display:flex;gap:16px;align-items:center">'+[16,32,48,180].map(size=>'<img width="'+size+'" src="'+origin+'/luggage.'+(size===180?'png':'svg')+'">').join('')+'</div>').join('')+'</body>')
  await p.screenshot({path:dir+'/icons.png'})
  assert.deepEqual(errors,[])
  writeFileSync(dir+'/brand.json',JSON.stringify({phase,icons,archive:entry,errors},null,2))
  console.log('Seven starts, demo exits, reduced motion, four routes and retained archive passed')
}finally{await browser.close()}
