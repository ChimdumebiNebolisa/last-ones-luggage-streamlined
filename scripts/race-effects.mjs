import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Isolated renderer capacity fixture. Never loaded by the game or counted as a legal race.
const dir='output/race-effects-'+Date.now()
mkdirSync(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chromium'})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/fixture.html',route=>route.fulfill({contentType:'text/html',body:'<body style="margin:0"></body>'}))
  await page.goto(server.resolvedUrls.local[0]+'fixture.html')
  const data=await page.evaluate(async()=>{
    const {scene3d}=await import('/src/race/scene.ts')
    const {Race}=await import('/src/race/sim.ts')
    const image=new Image()
    image.src='/src/race/mayday.svg'
    await image.decode()
    const game=new Race(),abort=new AbortController()
    let gpu,lost=false
    const screen=await scene3d(image,'balanced',abort.signal,()=>lost=true,value=>gpu=value)
    document.body.append(screen.canvas)
    screen.resize(1280,720)
    const samples=[],gaps=[]
    let last
    // Visit the same road twice so geometry entering the frustum is compared after upload.
    for(let i=0;i<722;i++){
      const frame=i%361
      const clock=await new Promise(requestAnimationFrame)
      if(frame>24) gaps.push(clock-last)
      last=clock
      game.tick=frame+120
      const s=110+frame*.34
      for(const k of game.field){
        k.prev=k.s=s+k.id*1.75
        k.effect=1+k.id%3
        k.timer=30
        Object.assign(k.power,{coffee:42,bubble:45,pulse:20-frame%16,drag:60})
        Object.assign(game.powers.shots[k.id],{life:88,s:k.s+4,d:k.d+.53})
        Object.assign(game.powers.traps[k.id],{life:240,s:k.s-.3,d:k.d-1.22})
      }
      screen.paint({game,home:false,alpha:1,reduce:false,clock})
      if(frame%12===0) samples.push(JSON.parse(screen.canvas.dataset.resources))
    }
    const sorted=gaps.slice().sort((a,b)=>a-b)
    return {gpu,lost,samples,gaps,p95:sorted[Math.floor(sorted.length*.95)],p99:sorted[Math.floor(sorted.length*.99)],max:sorted.at(-1)}
  })
  writeFileSync(dir+'/checks.json',JSON.stringify({fixture:'four drivers with simultaneous effects',...data,errors}))
  await page.screenshot({path:dir+'/effects.jpg'})
  console.log(dir,data.gpu,data.p95,data.p99,data.max,data.samples.at(-1))
  assert.deepEqual(errors,[])
  assert(!data.lost)
  for(const key of ['geometries','textures','programs']){
    const values=data.samples.map(s=>s[key])
    assert(values[0]>0 && values.slice(31).every(value=>value===values[30]),key)
  }
  assert(data.samples.every(s=>s.calls>0 && s.triangles>0))
  assert(data.p95<=20 && data.p99<=33.4 && data.max<=250)
}finally{
  await browser.close()
  await server.close()
}
