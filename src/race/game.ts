import { arrivalScene,arrivalsAt,departureDuration,resultAt } from './staging.ts'
import { flightSound } from '../sound.ts'
import { haptics } from '../haptics.ts'
import { radioMenu } from '../radio.ts'
import { Clock,Race,roster,settleField } from './sim.ts'
import { items,aim } from './items.ts'
import { desk } from './desk.ts'
import { defaultSelection,singleRace,type Selection } from './open.ts'
import { graphics } from './graphics.ts'
import { channel,gap,leaderboard,places,time,winningContext } from './feed.ts'
import { Records,type Entry } from './records.ts'
import { guide } from './school.ts'
import { itemFeedback,itemReason,line,margin } from './voice.ts'
import { icon,portrait,specialIconId } from './icons.ts'
import { input } from './input.ts'
import { mobileControls } from './mobile.ts'

const main=document.querySelector('main')!
let touch=matchMedia('(pointer: coarse)').matches
main.dataset.touch=String(touch)
main.dataset.touchCapable=String(touch || navigator.maxTouchPoints>0)
let pad=false,tiltOn=false
const $=(id:string)=>document.getElementById(id)!
const write=(id:string,text:string)=>{if($(id).textContent!==text) $(id).textContent=text}
const state=()=>main.dataset.state!
const board=$('board') as HTMLDialogElement
const initials=$('initials') as HTMLInputElement
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const records=new Records(),updates=channel(),clock=new Clock()
const showBoard=leaderboard($('dailyBoard'),records)
const audio=flightSound($('mute')),radio=radioMenu(audio,state)
const rumble=haptics($('haptics') as HTMLButtonElement)
const boardingTime=3600,lightTime=650
let gridTime=0,resumeGrid=false,tipIndex=-1

for(const [name,description,stats] of guide){
  const title=document.createElement('dt'),effect=document.createElement('dd')
  title.textContent=name
  effect.textContent=description+' '+stats.map(([label,value])=>label+' '+value+'.').join(' ')
  $('itemEffects').append(title,effect)
}

function boardingTip(){
  const driver=game.player.driver
  const steer=touch?(tiltOn?'Tilt or hold either side':'Hold either side'):pad?'Use the stick or D-pad':'Use ← and →'
  const item=touch?'tap Item':pad?'press South':'press Space'
  const special=touch?'Tap Special':pad?'Press West':'Press Shift'
  const effect=['boost out of a bend','jump over traffic','block attacks for 4 seconds','freeze a rival for 0.6 seconds'][driver]
  const tips=[
    [portrait(driver),steer+' to steer. Your kart accelerates for you.'],
    [icon(3),'Grab a suitcase, then '+item+' to use your power-up.'],
    [icon(specialIconId(driver)),special+' to '+effect+'.'],
    [icon(6),'Last through a gate? You’re luggage. Stay ahead of one rival.'],
    [icon(2),'Hold '+(touch?'Rear':pad?'RB':'C')+' to look back. Use a shield just before a bag hits.'],
    [icon(7),game.road.tip]
  ]
  const [symbol,tip]=tips[tipIndex%tips.length]
  $('tipIcon').innerHTML=symbol
  write('raceTip',tip)
}
function bindings(){
  if(state()==='grid' && game.countdown==='Boarding')boardingTip()
  write('resume',touch?'Resume':pad?'Resume: Start':'Resume: P')
  write('mirror',touch?'Rear':pad?'Rear: RB':'Rear: C')
  write('quickControls','Auto-accelerates. '+(touch?(tiltOn?'Tilt or hold either side to steer':'Hold either side to steer')+' · Tap Item or Special · Hold Rear':
    pad?'Stick or D-pad to steer · South item · West special · RB rear':
      '← / → steer · Space item · Shift special · C rear'))
}
function useDevice(screen:boolean,controller=false){
  if(touch===screen && pad===controller)return
  touch=screen
  pad=controller
  main.dataset.touch=String(touch)
  if(touch)main.dataset.touchCapable='true'
  bindings()
}
bindings()
addEventListener('pointerdown',e=>useDevice(e.pointerType==='touch'||e.pointerType==='pen'),true)
addEventListener('keydown',e=>{
  if(!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey)useDevice(false)
})
addEventListener('gamepaddisconnected',()=>{if(pad)useDevice(false)})
addEventListener('resize',()=>inputDevice.clear())
let rear=false,rearLock=false,finished=0,extraTime=0
const packedCards=roster.map((driver,i)=>{
  const card=document.createElement('div')
  card.innerHTML=portrait(i)+icon(3)+'<strong>'+driver.name+': Packed</strong><span></span>'
  return card
})
function pack(id:number){
  const node=$('pack'),card=packedCards[game.field[id].driver]
  node.replaceChildren(card)
  for(const animation of card.getAnimations({subtree:true}))animation.cancel()
  if(!motion.matches){
    card.firstElementChild!.animate([{transform:'scaleY(1)'},{transform:'scaleY(.12) translateY(30px)',opacity:0}],{duration:440,fill:'forwards'})
    card.children[1].animate([{transform:'scale(.1)'},{transform:'scale(1)'}],{duration:390,delay:240,fill:'backwards'})
  }
  card.lastElementChild!.textContent=game.judge.stage<3?(4-game.judge.stage)+' racers remain':'Final boarding'
  node.dataset.driver=String(game.field[id].driver)
  node.hidden=false
}
let game=new Race(),ranked=true,last=0,until=0
let choice=defaultSelection,session=0,runId='',losses=0,savedEntry:Entry|undefined
let idleTimer=0
const menu=desk(()=>change('desk'),(selection:Selection)=>{choice=selection;start()},home,()=>screen.draw())
const live=()=>state()==='play'
let frames=0,stalls=0,attempts=0
const mobile=mobileControls(on=>{tiltOn=on;bindings()},message=>{if(touch)interrupt(message)})
const inputDevice=input(()=>live() || state()==='grid',back,()=>pause('Paused'),()=>useDevice(false,true),()=>touch?mobile.intent():0)
const screen=graphics(main,()=>({
  game:state()==='desk'?menu.preview():game,preview:state()==='desk',
  bay:state()==='desk' && menu.bay(),tour:state()==='desk' && menu.tour(),
  presentation:state()==='desk'?menu.presentation():undefined,home:state()==='home'||state()==='loading',
  reduce:motion.matches,clock:performance.now(),rear,elapsed:(performance.now()-finished)/1000,
  boarding:game.countdown==='Boarding'?gridTime/boardingTime:undefined,
  finishScene:state()==='result'?arrivalScene:undefined,alpha:state()==='desk' || game.result?1:clock.bank
}),()=>interrupt('Graphics interrupted'))
motion.addEventListener('change',()=>{
  if(motion.matches && state()==='result')$('skipScene').click()
  else screen.draw()
})
function scheduleHandoff(){
  clearTimeout(idleTimer)
  const notice=$('idleNotice')
  notice.hidden=true
  if(document.hidden || !['desk','result'].includes(state()))return
  idleTimer=window.setTimeout(()=>{
    const idleEnd=performance.now()+20000
    function countdown(){
      const remaining=Math.ceil((idleEnd-performance.now())/1000)
      if(remaining<=0){home();return}
      write('idleSeconds',String(remaining))
      notice.hidden=false
      idleTimer=window.setTimeout(countdown,1000)
    }
    countdown()
  },120000)
}
for(const event of ['pointerdown','keydown','focusin','input','click','wheel'] as const)addEventListener(event,scheduleHandoff,{passive:true})
document.addEventListener('visibilitychange',scheduleHandoff)
function change(next:string){
  rear=false
  inputDevice.clear()
  mobile.clear()
  clock.bank=0
  last=performance.now()
  radio.close()
  board.close()
  if(document.activeElement instanceof HTMLElement) document.activeElement.blur()
  main.dataset.state=next
  if(next==='grid' && game.countdown==='Boarding')boardingTip()
  if(next!=='result')$('confetti').replaceChildren()
  audio.active(live())
  if(!live()) rumble.cancel()
  scheduleHandoff()
  screen.draw()
}

function reset(){
  game=new Race({...singleRace(choice),session:++session})
  savedEntry=undefined
  gridTime=0
  resumeGrid=false
  $('lights').hidden=true
  $('ceremony').hidden=true
  main.classList.remove('packing')
  for(const key of ['outcome','activation','source'])delete $('cue').dataset[key]
  ranked=true
  rearLock=false
  $('pack').hidden=true
  $('pack').replaceChildren()
  $('cue').replaceChildren()
  until=0
  write('danger','')
  write('why','')
  initials.value=''
  write('saved','')
  write('joke','')
  $('record').hidden=true
  $('podium').replaceChildren()
  $('resultMetrics').replaceChildren()
}
function home(){
  audio.clearRace()
  choice=defaultSelection
  runId=''
  losses=0
  menu.reset()
  reset()
  change('home')
  $('quickRace').focus()
  screen.adapt()
}
function start(){
  if(!screen.ready() || state()==='grid' || live() || screen.adapt(start)) return
  audio.clearRace()
  audio.unlock()
  reset()
  runId=crypto.randomUUID()
  frames=stalls=attempts=0
  game.countdown='Boarding'
  const [first,...rest]=game.road.name.split(' ')
  write('trackFirst',first)
  write('trackRest',rest.join(' '))
  tipIndex++
  $('flightProgress').style.width='0%'
  $('boarding').hidden=false
  hud()
  change('grid')
  inputDevice.sample()
}
function back(){
  if(radio.open())radio.back()
  else if(board.open)board.close()
  else if(live() || state()==='grid')interrupt('Paused')
  else if(state()!=='loading' && state()!=='home')home()
}
function interrupt(reason:string){
  if(!live() && state()!=='grid')return
  resumeGrid=state()==='grid'
  ranked=false
  write('why',reason)
  $('lighter').hidden=stalls<2 && attempts<=120
  change('paused')
}
function pause(reason:string){
  if(radio.open() || board.open) return
  if(live() || state()==='grid') interrupt(reason)
  else if(state()==='paused' && screen.ready()) change(resumeGrid?'grid':'play')
}

$('start').onclick=()=>{if(state()==='home')menu.enter()}
$('quickRace').onclick=()=>{if(state()==='home'){choice=defaultSelection;start()}}
$('again').onclick=$('retry').onclick=start
$('skipScene').onclick=()=>{
  main.classList.remove('packing')
  $('ceremony').hidden=true
  $('confetti').replaceChildren()
  finished=performance.now()-4600-extraTime
  screen.draw()
}

$('quickRetry').onclick=()=>$('again').click()
$('back').onclick=$('next').onclick=$('handoff').onclick=home
$('lighter').onclick=()=>{
  const select=$('graphics') as HTMLSelectElement
  select.value='low'
  select.dispatchEvent(new Event('change'))
}
$('pause').onclick=()=>interrupt('Paused')
$('pause').onpointerdown=e=>{
  if(e.button===0 && (e.pointerType==='touch' || e.pointerType==='pen')){
    e.preventDefault()
    interrupt('Paused')
  }
}
$('resume').onclick=()=>pause('Paused')
addEventListener('keydown',e=>{
  if(e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey || board.open || radio.open())return
  if(e.key==='Escape'){e.preventDefault();if(!e.repeat)back();return}
  if(e.target===initials || state()==='desk')return
  if(e.code==='KeyP'){e.preventDefault();if(!e.repeat)pause('Paused')}
  if(e.key==='Enter' && ['home','result','paused'].includes(state())){
    if(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)return
    e.preventDefault()
    if(!e.repeat)$(state()==='home'?'quickRace':state()==='result'?'again':'resume').click()
  }
})
addEventListener('blur',()=>interrupt('The game window lost focus.'))
document.addEventListener('visibilitychange',()=>{if(document.hidden) interrupt('You switched away from the game.')})
$('options').addEventListener('toggle',()=>{
  if(radio.open() && (live() || state()==='grid')){
    resumeGrid=state()==='grid'
    ranked=false
    write('why','Radio opened')
    rear=false
    inputDevice.clear()
    clock.bank=0
    main.dataset.state='paused'
    audio.active(false)
    rumble.cancel()
  }
})

$('rankings').onclick=()=>{board.showModal();showBoard(choice.road)}
$('closeBoard').onclick=()=>board.close()
$('record').onsubmit=async e=>{
  e.preventDefault()
  const entry=savedEntry
  if(!entry || state()!=='result')return
  const saved=records.rename(entry,entry.id,initials.value)
  if(!saved)return
  const rows=await saved
  if(!records.memory)updates?.postMessage('times')
  if(savedEntry!==entry || state()!=='result')return
  showRank(rows,entry,true)
}
function showRank(rows:Entry[],entry:Entry,renamed=false){
  const {rank,text}=winningContext(rows,entry)
  $('record').hidden=!rank
  write('saved',(renamed && rank?'Initials updated. ':'')+text+
    (records.memory?' Times are in this tab only.':''))
}
function finish(){
  const attempt=game,r=game.result!,win=r.place===1
  const saved=records.save(attempt,ranked,runId)
  write('saved',!win?'First place is required for the leaderboard.':
    !ranked?'Unranked. The race was interrupted.':saved?'Saving winning time…':'This win could not be ranked.')
  if(saved)void saved.then(({entry,rows})=>{
    if(!records.memory)updates?.postMessage('times')
    if(attempt!==game || state()!=='result')return
    savedEntry=entry
    showRank(rows,entry)
  })
  const data=$('play').dataset
  data.tick=String(game.tick)
  data.stage=String(game.judge.stage)
  data.s=String(game.player.s)
  write('place',places[r.place])
  const order=settleField(game)
  const rival=win?game.field.find(k=>k.id && (r.shared?k.active:game.judge.packed.at(-1)===k.id))!.id:r.by
  const other=name(rival),gate=r.place===4?'Gate 1':r.place===3?'Gate 2':'Plane'
  $('ceremony').setAttribute('aria-label','Arrival')
  $('podium').replaceChildren(...order.map((o,i)=>{
    const d=game.field[o.id].driver
    const row=document.createElement('li')
    const self=o.id===0
    row.value=o.place
    row.className='resultRow'+(self?' resultYou':'')
    row.style.setProperty('--row-index',String(i))
    const rank=document.createElement('strong')
    rank.className='resultRank'
    rank.textContent=String(o.place).padStart(2,'0')
    const driver=document.createElement('span')
    driver.className='resultDriver'
    driver.innerHTML=portrait(d)
    const label=document.createElement('span')
    label.textContent=roster[d].name
    driver.append(label)
    if(self){
      const you=document.createElement('small')
      you.className='resultYouTag'
      you.textContent='YOU'
      driver.append(you)
    }
    const meta=document.createElement('span')
    meta.className='resultMeta'
    const status=document.createElement('strong')
    status.textContent=o.place===1?'Boarded':o.place===2?'Packed at plane':o.place===3?'Packed at Gate 2':'Packed at Gate 1'
    meta.append(status)
    row.append(rank,driver,meta)
    return row
  }))

  $('podium').scrollTop=0
  $('result').classList.toggle('boarded',win)
  write('tag',(win?'Boarding pass':'Claim tag')+' / '+game.road.name)
  write('finish',win?(r.shared?'Joint 1st':'1st')+' · '+time(r.time):places[r.place]+': Packed!')
  write('cause',win?(r.shared?'Dead heat with '+other+' at the plane.':'You beat '+other+' to the plane by '+margin(r.margin)+'.'):
    (game.judge.tiebreak?'Tied at '+gate+'. '+other+' went through on '+game.judge.tiebreak+'.':
    other+' beat you to '+(gate==='Plane'?'the plane':gate)+' by '+margin(r.margin)+'.')+' Survival time: '+time(r.time)+'.')
  losses=win?0:losses+1
  write('joke',line(game,losses))
  write('loadout',roster[game.player.driver].name+' / '+roster[game.player.body].car)
  const metrics=$('resultMetrics'),c=game.player.stats
  metrics.replaceChildren(...([
    [c.hits,'Hits landed'],[c.taken,'Hits taken']
  ] as [number,string][]).map(([count,label])=>{
    const card=document.createElement('div')
    card.className='resultMetric'
    const value=document.createElement('strong'),caption=document.createElement('span')
    value.textContent=String(count);caption.textContent=label
    card.append(value,caption)
    return card
  }))
  if(!motion.matches){
    main.classList.add('packing')
    $('ceremony').hidden=false
  }

  $('resultBody').scrollTop=0
  const duration=main.dataset.renderer==='legacy' || motion.matches?0:departureDuration(game)
  extraTime=Math.max(0,duration-arrivalsAt)*1000
  finished=performance.now()
  change('result')
  if(win && !motion.matches){
    const pieces=document.createDocumentFragment(),colors=['#ffcc41','#43eee5','#ff5769','#fff4d1','#a996ff']
    for(let i=0;i<44;i++){
      const piece=document.createElement('i')
      piece.style.left=(9+i*41%83)+'%'
      piece.style.top=(-6+i*19%17)+'%'
      piece.style.backgroundColor=colors[i%colors.length]
      piece.style.setProperty('--drift',(i*17%45-22)+'vw')
      piece.style.setProperty('--spin',(i%2?-1:1)*(260+i*73%620)+'deg')
      const secondWave=i>=26
      piece.style.setProperty('--time',((secondWave?2.3:2.7)+i*21%18*.064)+'s')
      piece.style.animationDelay=(duration+(secondWave?1.37:0)+i*17%21*.026)+'s'
      pieces.append(piece)
    }
    $('confetti').append(pieces)
  }
}
function slot(id:string,n:number,hotkey:string,label:string,on:boolean,caption:string){
  const button=$(id)
  const key=n+'-'+on+'-'+label+hotkey
  if(button.dataset.slot!==key){
    button.dataset.slot=key
    button.classList.toggle('ready',!!n && !on)
    button.classList.toggle('active',on)
    button.innerHTML=icon(n)+'<strong>'+label+'</strong><kbd>'+hotkey+'</kbd><span></span>'
  }
  const span=button.querySelector('span')!
  if(span.textContent!==caption)span.textContent=caption
}
const seconds=(ticks:number)=>(Math.ceil(ticks/6)/10).toFixed(1)+' s'
const name=(id:number)=>roster[game.field[id].driver].name
const short=(id:number)=>id<0?'Ramp':name(id).replace('Captain ','').split(' ')[0]
function hud(){
  const k=game.player,stage=game.judge.stage,p=k.power,lines=game.road.lines
  if(game.tick-game.cutAt>118 && !$('pack').hidden)$('pack').hidden=true
  const data=$('play').dataset
  data.tick=String(game.tick)
  data.s=String(k.s)
  data.d=String(k.d)
  if(data.command!==String(k.control.steer))data.command=String(k.control.steer)
  if(data.steerTick!==String(game.steeringTick))data.steerTick=String(game.steeringTick)
  if(data.steer!==String(k.steer))data.steer=String(k.steer)
  if(data.stage!==String(stage))data.stage=String(stage)
  if(data.item!==String(p.slot))data.item=String(p.slot)
  if(data.boost!==String(Number(game.tick>=k.ready)))data.boost=String(Number(game.tick>=k.ready))
  if(!game.tick || state()!=='play'){
    data.seed=String(game.setup.seed)
    data.driver=String(k.driver)
    data.body=String(k.body)
    data.road=game.road.name
    data.rows=String(game.powers.rows.length)
  }
  if(data.rear!==String(rear))data.rear=String(rear)
  write('place',game.tick<12?'—':places[game.place])
  const warning=game.powers.shots.find(b=>b.life && b.target===0)
  const swapWarning=game.field.some(a=>a.active && a.power.swap && a.power.swapTarget===0)
  const status=p.freeze?'Frozen '+seconds(p.freeze):k.braced?'Immune to attacks':game.road.safe(k.s)?'Safe from item attacks':p.immunity?'Protected':k.draft?'Draft boost':''
  const dist=Math.max(0,Math.ceil(lines[stage]-k.s))
  const cap=3-stage
  const next=stage<2?'Gate '+(stage+1)+': '+cap+' get through':'Plane: 1 seat'
  write('notice',next+', '+dist+' m')
  write('gap',gap(game))
  const impacts=[p.hit?(p.attack===9?'Barrier ':'Bag ')+seconds(p.hit):'',p.slip?'Slick '+seconds(p.slip):'',
    p.wave?(p.assisted?'Help ':'Push ')+seconds(p.wave):''].filter(Boolean).join(', ')
  write('status',[rear?'Rear view':'',status,p.bubble?'Shield '+seconds(p.bubble):'',p.swap?'Car Swap '+seconds(p.swap):'',p.coffee?'Coffee '+seconds(p.coffee):'',p.belt?'Belt boost':'',
    impacts?impacts+' by '+short(p.source):'',p.drag?'Heavy '+seconds(p.drag)+' by '+short(p.heavySource):''].filter(Boolean).join(', '))
  write('danger',swapWarning?'Car Swap incoming: Shield now':warning?'Incoming bag: Dodge or shield':'')
  const cue=$('cue')
  if(game.tick>=until && cue.firstChild){
    cue.replaceChildren()
    delete cue.dataset.outcome
  }
  const hideMarker=game.tick>64 || rear
  if($('you').hidden!==hideMarker)$('you').hidden=hideMarker
  if(game.tick<=64){
    // Canvas follows the player. WebGL starts wide and limits its field of view on narrow screens.
    const width=Math.max(1.06,Math.min(2.5,innerWidth/innerHeight))
    const lane=main.dataset.renderer==='legacy'?0:game.road.spawn[game.setup.lane]
    $('you').style.left=50+lane*5.7/width*(1-game.tick/100)+'%'
  }
  const reason=p.slot>2 && !p.swap?aim(game,k).reason:''
  const caption=p.swap?'Swapping…':reason?itemReason(reason)+'. Use it to clear the slot':p.slot?'Ready':''
  slot('item',p.slot,touch?'':pad?'South':'Space',items[p.slot] || 'Item',false,caption)
  const wait=k.ready-game.tick
  slot('special',specialIconId(k.driver),touch?'':pad?'West':'Shift',roster[k.driver].boost,wait>0,k.timer?'Active '+seconds(k.timer):wait>0?'Ready in '+Math.ceil(wait/60)+' s':'Special ready')
  const style=$('special').style,ready=Math.min(1,1-wait/(k.ready===300?300:900))*360+'deg'
  if(style.getPropertyValue('--ready')!==ready)style.setProperty('--ready',ready)
}
function step(){
  if(game.result || !live()) return
  const command=inputDevice.sample()
  game.step(command)
  if(!command.rear)rearLock=false
  rear=command.rear && !rearLock

  for(const {cue,id} of game.events){
    if(cue==='zip'){
      rear=false
      rearLock=true
      pack(id)
    }
    if(id && cue!=='zip') continue
    audio.race(cue==='boost'?['boost','bread','ram','sleet'][game.player.driver]:cue)
    if(['stamp','land','hit','pickup','boost','pop','bump'].includes(cue)) rumble.pulse(cue==='stamp'?3:1)
  }
  if(!game.facts.length)return
  const impacts=['shielded','hit','assisted','resisted']
  const incoming=game.facts.find(f=>f.target===0 && f.source>0 && impacts.includes(f.outcome))
  const feedback=incoming??game.facts.find(f=>f.source===0 && f.outcome==='hit')??
    game.facts.find(f=>f.source===0 && (impacts.includes(f.outcome) || f.outcome==='missed' || f.outcome==='rejected'))
  if(!feedback)return
  const {source,target,outcome,item,effect,signature,activation}=feedback
  const node=$('cue'),label=document.createElement('span')
  const ability=signature===3?roster[3].boost:items[item]
  node.dataset.outcome=outcome
  node.dataset.activation=String(activation)
  node.dataset.source=String(source)
  node.innerHTML=icon(signature===3?18:item)
  if(incoming){
    node.insertAdjacentHTML('beforeend','<svg viewBox="0 0 48 24" aria-hidden="true"><path fill="currentColor" d="M1 12 19 1v6l28 4v2l-28 4v6z"/></svg>'+portrait(game.field[source].driver))
    label.className='cueSummary'
    label.textContent=name(source)+', '+ability+': '+effect
  }else{
    label.textContent=itemFeedback(feedback,short(target))
  }
  node.append(label)
  until=game.tick+64
}
function frame(now:number){
  let dt=Math.max(0,now-last)
  last=now
  if(state()==='result' && now-finished>=5000+extraTime && main.classList.contains('packing'))$('skipScene').click()
  const wasLive=live()
  inputDevice.menu()
  if(!wasLive && live()) dt=0
  if((live() || state()==='grid') && !document.hidden)mobile.check()
  if(state()==='grid' && !document.hidden){
    inputDevice.sample()
    if(dt>250 && frames<3){
      console.warn('Race launch frame gap',Math.round(dt),'ms')
      frames=0;stalls++
    }
    if(frames<3 && (stalls>=2 || ++attempts>120)){
      interrupt('The race could not start smoothly. Restart or try Low graphics.')
    }else if(screen.ready()){
      if(++frames>=3){
        gridTime+=Math.min(dt,100)
        if(gridTime<boardingTime){
          $('flightProgress').style.width=100*gridTime/boardingTime+'%'
        }else if(gridTime<boardingTime+2*lightTime){
          const phase=gridTime<boardingTime+lightTime?'Ready':'Set'
          if(game.countdown!==phase){
            game.countdown=phase
            $('boarding').hidden=true
            $('lights').hidden=false
            $('lights').dataset.phase=phase
            write('lights',phase)
            audio.race('stamp')
          }
        }else{
          game.countdown='Go'
          write('lights',game.countdown)
          $('lights').dataset.phase='Go'
          audio.race('ready')
          clock.bank=0
          main.dataset.state='play'
          last=now
          audio.active(true)
          hud()
        }
      }
      screen.draw()
    }
  }else if(live() && !document.hidden){
    if(game.tick>=22 && !$('lights').hidden)$('lights').hidden=true
    screen.sample(dt)
    if(!clock.advance(dt,step)){
      console.warn('Race frame gap',Math.round(dt),'ms')
      interrupt('The game was interrupted.')
    }
    else if(game.result) finish()
    else {
      hud()
      audio.steer((game.player.speed-18)/224)
      screen.draw()
    }
  }else if(state()==='desk' && !motion.matches && !document.hidden){
    menu.advance(dt)
    screen.draw()
  }else if(state()==='result' && now-finished<5000+extraTime){
    if(now-finished>=resultAt*1000+extraTime){main.classList.remove('packing');$('ceremony').hidden=true}
    screen.draw()
  }else if(state()==='home' && !motion.matches && !document.hidden && !radio.open() && !board.open)screen.draw()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
