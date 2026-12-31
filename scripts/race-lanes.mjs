import { createServer } from 'vite'
import { chromium } from 'playwright'
import { mkdirSync,writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { roads,prixRoad,sorterLength } from '../src/race/course.ts'

// Short, isolated camera and map inspection. No accounts, scoring or recorded race times.
const dir=process.argv[2]
mkdirSync(dir,{recursive:true})
for(const track of roads){
  const route=prixRoad(track),n=track.length
  for(const end of [n,n*2]){
    const entry=route.point(end-sorterLength),exit=route.point(end)
    const d=(exit.x-entry.x)*Math.cos(entry.yaw)+(exit.z-entry.z)*Math.sin(entry.yaw)
    assert(d*(end===n?-1:1)>10)
    assert(Math.abs(exit.yaw-entry.yaw)<.001)
    for(let s=end-sorterLength;s<end+8;s++){
      const a=route.point(s),b=route.point(s+1)
      assert(Math.abs(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)-1)<.001)
      assert(Math.abs(a.yaw-b.yaw)<.024)
    }
  }
}
const server=await createServer({server:{host:'127.0.0.1',port:0,watch:null},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chromium'})
try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}})
  const errors=[],shots=[]
  page.on('pageerror',e=>errors.push(e.message))
  const root=server.resolvedUrls.local[0]
  await page.goto(root+'?graphics=balanced')
  await page.locator('#campaign').click({timeout:15000})
  await page.locator('#series2').click()
  for(const [i,track] of roads.entries()){
    if(i===0)await page.locator('#selectTrack').click()
    await page.locator('#road'+i).click()
    const svg=page.locator('.route svg')
    assert.deepEqual(await svg.locator('text').allTextContents(),['S','2','F'])
    const {trace,marks,forks}=await svg.evaluate(svg=>{
      const points=path=>[...path.points].map(p=>[p.x,p.y])
      return {
        trace:points(svg.querySelector('polyline')),
        marks:[...svg.querySelectorAll('circle')].map(c=>[c.cx.baseVal.value,c.cy.baseVal.value]),
        forks:[...svg.querySelectorAll('polyline[stroke="#ffce41"][stroke-width="3"]')].map(points),
      }
    })
    const aligned=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.001
    assert(trace.length>=401)
    assert(trace.every(([x,y])=>x>=12.99 && x<=277.01 && y>=13.49 && y<=134.51))
    assert(aligned(marks[0],trace[0]))
    assert(trace.some(p=>aligned(marks[1],p)))
    assert(aligned(marks[2],trace.at(-1)))
    assert.equal(forks.length,track.divider[1]?2:0)
    for(const fork of forks){
      assert(trace.some(p=>aligned(fork[0],p)) && trace.some(p=>aligned(fork.at(-1),p)))
      assert(fork.some(p=>trace.every(q=>!aligned(p,q))))
    }
    assert((await page.locator('.route').innerText()).includes(2*track.length+' m'))
    await page.locator('.route').screenshot({path:dir+'/map'+i+'.png'})
  }
  await page.route('**/fixture.html',route=>route.fulfill({contentType:'text/html',body:'<body style="margin:0"></body>'}))
  await page.goto(root+'fixture.html')
  const gpu=await page.evaluate(async()=>{
    const {scene3d}=await import('/src/race/scene.ts')
    const {Race}=await import('/src/race/sim.ts')
    const {roads}=await import('/src/race/course.ts')
    const image=new Image()
    image.src='/src/race/mayday.svg'
    await image.decode()
    let gpu
    const screen=await scene3d(image,'balanced',new AbortController().signal,()=>{throw Error('lost')},value=>gpu=value)
    document.body.append(screen.canvas)
    screen.resize(1920,1080)
    let game
    window.inspectLane=([i,lap,offset,rear])=>{
      if(game?.setup.road!==roads[i])game=new Race({road:roads[i],prix:true})
      game.tick=2700*lap
      for(const k of game.field){
        k.prev=k.s=roads[i].length*lap+offset+k.id*3
        k.speed=24
      }
      screen.paint({game,rear,home:false,alpha:1,reduce:false,clock:performance.now()})
      return game.lap
    }
    return gpu
  })
  for(const [i,track] of roads.entries()){
    for(const [label,lap,offset,rear] of [['return',1,-83,false],['grid',1,-21,false],['rear',1,6,true],['board',2,-82,false],['plane',2,-27,false]]){
      const observed=await page.evaluate(params=>window.inspectLane(params),[i,lap,offset,rear])
      assert.equal(observed,offset>=0?2:lap)
      await page.screenshot({path:dir+'/'+label+i+'.jpg',quality:95})
      shots.push({road:track.name,label,offset,rear,observed})
    }
  }
  assert.deepEqual(errors,[])
  writeFileSync(dir+'/lanes.json',JSON.stringify({gpu,shots,errors},null,2))
  console.log(gpu,shots.length,'views, six GP maps and twelve switch geometries')
}finally{
  await browser.close()
  await server.close()
}
