import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'

// Exact finish stamps in an isolated fixture. No score writes or timing samples.
const dir=process.argv[2]
mkdirSync(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0},logLevel:'error'})
await server.listen()
const browser=await chromium.launch({channel:'chromium'})
try{
  const context=await browser.newContext({viewport:{width:1280,height:720}})
  const board=await context.newPage(),page=await context.newPage(),errors=[]
  for(const p of [board,page])p.on('pageerror',e=>errors.push(e.message))
  const base=server.resolvedUrls.local[0]
  await board.goto(base+'?display')
  await board.waitForSelector('.departures')
  await page.route('**/ties.html',route=>route.fulfill({contentType:'text/html',body:'<body style="margin:0"></body>'}))
  await page.goto(base+'ties.html')
  await page.evaluate(async()=>{
    const {scene3d}=await import('/src/race/scene.ts')
    const {legacy}=await import('/src/race/legacy.ts')
    const {Race}=await import('/src/race/sim.ts')
    const {podium}=await import('/src/race/score.ts')
    const {arrivals}=await import('/src/race/art.ts')
    const {sender}=await import('/src/race/feed.ts')
    const image=new Image()
    image.src='/src/race/mayday.svg'
    await image.decode()
    const screen=await scene3d(image,'balanced',new AbortController().signal,()=>{throw Error('graphics lost')},()=>{})
    const flat=legacy(image),stage=arrivals(),send=sender()
    let game
    window.prepare=(ranks,human)=>{
      game=new Race({prix:true})
      const stamps=game.judge.tickets[2]=ranks.map((place,i)=>({id:(i+4-human)%4,tick:5910+place*12,num:1,den:2}))
      const order=game.standings=podium(stamps)
      game.tick=game.cutAt=stamps.at(-1).tick+1
      game.judge.stage=3
      for(const r of order){
        const k=game.field[r.id]
        k.s=k.prev=game.road.length
        k.active=r.place===1
        if(!k.active)game.judge.packed.push(k.id)
      }
      const me=order[human]
      game.judge.result=Object.freeze({place:me.place,time:me.time,shared:ranks.filter(r=>r===me.place).length>1,margin:0,by:order[0].id})
      send(game,'result',[],false,true,order.map(o=>({driver:game.field[o.id].driver,points:o.points})))
      stage.show(order,0)
      return order.map(o=>({...o,x:stage.steps[o.id].block.position.x,y:stage.steps[o.id].block.position.y}))
    }
    window.frame=(t,reduce,legacy)=>{
      const view=legacy?flat:screen
      document.body.replaceChildren(view.canvas)
      view.resize(1280,720)
      view.paint({game,home:false,alpha:1,clock:2000,elapsed:t,reduce})
      if(t<1.38 && !reduce){
        // The orange cargo door once blocked the entire crossing camera.
        const ctx=document.createElement('canvas').getContext('2d')
        ctx.drawImage(view.canvas,0,0,64,36)
        const data=ctx.getImageData(0,0,64,36).data
        let orange=0
        for(let i=0;i<data.length;i+=4)if(data[i]>150 && data[i]>data[i+1]*1.6 && data[i+2]<110)orange++
        if(orange>64*36*.5)throw Error('Obstructed plane camera')
      }

    }
  })
  const issues=[]
  for(const [name,ranks,human] of [
    ['single',[1,2,3,4],3],['runners',[1,2,2,2],2],
    ['first',[1,1,3,4],0],['second',[1,2,2,4],1],['third',[1,2,3,3],2],
    ['pairs',[1,1,3,3],2],['three',[1,1,1,4],1],['four',[1,1,1,1],0]
  ]){
    const order=await page.evaluate(([r,h])=>window.prepare(r,h),[ranks,human])
    assert.deepEqual(order.map(o=>o.place),ranks)
    const rows=board.locator('.lists ol:first-child li')
    await board.waitForFunction(a=>JSON.stringify([...document.querySelectorAll('.lists ol:first-child li')].map(li=>li.value))===JSON.stringify(a),ranks)
    const text=await rows.allTextContents()
    for(const [i,o] of order.entries()){
      assert(text[i].includes(o.time.toFixed(3)+' s') && text[i].includes('+'+[0,10,7,5,2][o.place]+' / '+o.points+' pts'))
      if(i && ranks[i]===ranks[i-1]){
        assert.equal(o.y,order[i-1].y)
        if(Math.abs(o.x-order[i-1].x)>2.43)issues.push(name+' non-adjacent tie')
      }
    }
    assert.equal(new Set(order.map(o=>o.x)).size,4)
    await board.screenshot({path:dir+'/'+name+'-display.jpg'})
    for(const [label,t,reduce,flat] of [['crossing',.34,false,false],['packed',1.12,false,false],['stage',2.1,false,false],['still',0,true,false],['legacy',2.1,false,true]]){
      await page.evaluate(args=>window.frame(...args),[t,reduce,flat])
      await page.screenshot({path:dir+'/'+name+'-'+label+'.jpg',quality:94})
    }
    console.log(name,order.map(o=>o.x),text)
  }
  assert.deepEqual(issues,[])
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  await server.close()
}
