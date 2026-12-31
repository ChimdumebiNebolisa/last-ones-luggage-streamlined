import {chromium} from 'playwright'
import {driver} from './flight-driver.mjs'
import {mkdirSync} from 'node:fs'
const dir=process.argv[3]||'output/v21/ui'
mkdirSync(dir,{recursive:true})
const b=await chromium.launch({channel:'chromium'})
try{
 const page=await b.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',e=>console.error(e))
 const d=driver(page)
 await d.clock()
 await page.goto(process.argv[2],{timeout:90000})
 await page.waitForSelector('main[data-state=home]',{timeout:90000})
 const shot=async n=>{await d.jump(17);await page.screenshot({path:dir+'/'+n+'.jpg',quality:86});console.log(n,await d.current())}
 await shot('home')
 await d.click('#garage')
 await shot('garage')
 for(let i=1;i<=5;i++){
   await d.click('#road'+i)
   await d.click('#body'+(i%4))
   await d.click('#pilot'+((i+1)%4))
   await shot('preview'+i)
   await d.click('#openRace')
   await shot('grid'+i)
   for(const [t,n] of [[360,'first'],[570,'turn'],[990,'arch']]){
     await page.evaluate(t=>{while(Number(play.dataset.tick)<t&&document.querySelector('main').dataset.state==='play')advanceTime(200)},t)
     await shot(n+i)
   }
   if(await d.current()==='play'){
     await page.keyboard.down('c');await d.jump(20);await shot('rear'+i);await page.keyboard.up('c')
   }
   if(await d.current()==='play'){
     await d.click('#pause');await d.click('#back')
   }else{
     await d.jump(2400)
     await d.click('#next')
   }
   await d.click('#garage')
 }
 await d.click('#lost');await shot('guide')
 await d.click('#info4');await d.jump(150);await shot('pulse')
 await d.click('#deskBack')
 for(const [width,height] of [[390,844],[844,390],[360,800]]){
   await page.setViewportSize({width,height})
   await shot('garage'+width)
   await page.evaluate(()=>{
     const body=document.querySelector('#garageBody'),buttons=document.querySelector('#dispatch')
     if(body.getBoundingClientRect().bottom>buttons.getBoundingClientRect().top+4 || buttons.scrollWidth>buttons.clientWidth+1)throw Error('Garage controls overlap')
     body.scrollTop=body.scrollHeight
   })
   await shot('map'+width)
   await d.click('#deskBack')
   await shot('home'+width)
   await d.click('#garage')
 }
}finally{await b.close()}
