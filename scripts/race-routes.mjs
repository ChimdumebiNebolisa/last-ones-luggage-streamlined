import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { readdirSync,statSync } from 'node:fs'
import { chromium } from 'playwright'
import { createServer,preview } from 'vite'

const mode=process.argv[2]??'http://127.0.0.1:4174/'
const local=mode==='dev' || mode==='preview'
const settings={host:'127.0.0.1',port:4186,strictPort:true}
const server=mode==='dev'?await createServer({server:settings}):mode==='preview'?await preview({preview:settings}):null
if(mode==='dev') await server.listen()
const base=local?'http://127.0.0.1:4186/':mode
const browser=await chromium.launch({channel:'chromium'})
try{
  for(const path of ['','?display','relay','relay/','relay/?display','proof.html','NOTICES.md']){
    const res=await fetch(new URL(path,base))
    assert(res.ok,path+' '+res.status)
    if(path.startsWith('relay')) assert.match(await res.text(),/Alpine relay/)
    else if(!path.startsWith('proof') && !path.startsWith('NOTICES')) assert.match(await res.text(),/Last One.s Luggage/)
  }
  if(!local && base.startsWith('http://127.0.0.1')){
    const files=readdirSync('dist',{recursive:true}).filter(f=>statSync('dist/'+f).isFile())
    for(const f of files){
      const path=f.replaceAll('\\','/')
      const res=await fetch(new URL(path,base),{method:'HEAD'})
      assert(res.ok && res.headers.has('content-type'),path)
      assert.equal(+res.headers.get('content-length'),statSync('dist/'+f).size,path)
      const hash=b=>createHash('sha256').update(b).digest('hex')
      const raw=readFileSync('dist/'+f)
      assert.equal(hash(Buffer.from(await (await fetch(new URL(path,base))).arrayBuffer())),hash(raw),path)
      if(/\.(mp3|mp4)$/.test(f)){
        const bytes=await fetch(new URL(path,base),{headers:{Range:'bytes=7-23'}})
        assert.equal(bytes.status,206)
        assert.deepEqual(Buffer.from(await bytes.arrayBuffer()),raw.subarray(7,24))
      }
    }
    console.log(files.length,'static files and media ranges passed')
  }
  const context=await browser.newContext({reducedMotion:'reduce'})
  const errors=[]
  if(local || base.includes('127.0.0.1'))await context.route('**/*',r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort())
  context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
  const pages=[]
  for(const [path,selector] of [['?display','.display'],['relay/?display','.yx-display'],['relay/?graphics=legacy','main[data-state=home]'],['?graphics=balanced','main[data-state=home]']]){
    const page=await context.newPage()
    await page.goto(new URL(path,base).href)
    await page.waitForSelector(selector)
    await page.reload()
    await page.waitForSelector(selector)
    if(path.includes('display')) assert.equal(await page.locator('canvas,audio,video').count(),0)
    pages.push(page)
  }
  const [raceDisplay,relayDisplay,relay,race]=pages
  assert.equal(await race.locator('main').getAttribute('data-renderer'),'balanced')
  assert.equal(await relay.locator('#options a[href="/"]').count(),1)
  assert.equal(await race.locator('#options a[href="/relay/"]').count(),1)
  await race.keyboard.press('Enter')
  await raceDisplay.waitForSelector('li')
  assert.match(await raceDisplay.textContent('main'),/Carrie On/)
  assert.doesNotMatch(await relayDisplay.textContent('main'),/Carrie On/)
  await race.keyboard.press('Escape')
  await relay.bringToFront()
  await relay.keyboard.press('Enter')
  await relay.waitForSelector('main[data-state=play]')
  await relayDisplay.waitForFunction(()=>/Architect/.test(document.querySelector('main').textContent))
  assert.doesNotMatch(await raceDisplay.textContent('main'),/Architect/)
  assert.deepEqual(errors,[])
  console.log(mode,'four direct routes, reloads, both games and two independent displays passed')
}finally{
  await browser.close()
  await server?.close()
}
