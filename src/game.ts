import { demonstration, frame, guidance } from './presentation.ts'
import { aperture, Run, SIDES, type ScoreEvent } from './core.ts'
import { CHAPTERS, COURSE, LEVELS, ROLES, numberLabel } from './courses.ts'
import { haptics } from './haptics.ts'
import { radioMenu } from './radio.ts'
import { flightSound } from './sound.ts'
import { graphics } from './graphics.ts'
import { broadcast } from './display.ts'
import { controls, controller } from './controls.ts'
import { campaignPrefix } from './progress.ts'
import { $, board, boards, debrief, filter, labels, pilot, progress, selectCourse, showRows } from './panels.ts'

const main=document.querySelector('main')!
const motion=matchMedia('(prefers-reduced-motion: reduce)')
let reduced=motion.matches
const initials=$('initials') as HTMLInputElement
const save=$('save') as HTMLButtonElement
const record=$('record'), rankText=$('rank'), flight=$('flight'), notice=$('notice')
const state=()=>main.dataset.state!
const steering=controls(()=>state()==='play' && !live.rest)
const sound=flightSound($('mute'))
const options=radioMenu(sound,state)
const formation=document.querySelector<HTMLVideoElement>('#formation video')!
function animateHome(){
  if(state()!=='home' || reduced || document.hidden || options.open()) {
    formation.pause()
  } else if(formation.paused && !formation.error) {
    void formation.play().catch(()=>{ /* Keep the still when autoplay is unavailable. */ })
  }
}
formation.onplaying=()=>formation.classList.add('ready')
formation.onerror=()=>formation.classList.remove('ready')
motion.addEventListener('change',event=>{ reduced=event.matches; animateHome() })
document.addEventListener('visibilitychange',animateHome)
$('options').addEventListener('toggle',animateHome)
const rumble=haptics($('haptics') as HTMLButtonElement)
const demo=demonstration()
let live=new Run('academy'), preview=live
let last=0, bank=0, replayTick=0
let activeBoard=LEVELS[1].id, selected=progress.remaining[0]?.id??'academy'
let advance:string|undefined, flightId='', stalled=false
let fromResult=false, tab='device', marks:HTMLElement[]=[]
let paintedRun:Run|undefined, paintedTick=-2
const ranked=()=>!stalled && live.course.ranked
const display=graphics(main,()=>{paintedRun=undefined},()=>interrupt('graphics'))
const write=(el:HTMLElement,text:string)=>{ if(el.textContent!==text) el.textContent=text }

type Screen='loading'|'home'|'select'|'board'|'play'|'interrupted'|'paused'|'result'|'replay'
function screen(name:Screen) {
  options.close()
  if(document.activeElement instanceof HTMLElement) document.activeElement.blur()
  steering.clear()
  bank=0
  last=performance.now()
  paintedRun=undefined
  if(state()==='play' && name!=='play') rumble.cancel()
  main.dataset.state=name
  animateHome()
  sound.active(name==='play')
  if(name!=='play') $(name==='paused'?'interrupted':name).scrollTop=0
  $('clear').hidden=!board(activeBoard).entries.length
  $('clear').textContent='Clear '+COURSE[activeBoard].name+' scores'
}

function homeProgress() {
  const next=progress.remaining[0]
  selected=next?.id??'academy'
  const level=COURSE[selected]
  $('values').textContent=progress.count+' of 30 levels'
  const completed=$('completed') as HTMLProgressElement
  completed.value=progress.count
  $('chapterName').textContent='Chapter '+numberLabel(level.chapter)+': '+CHAPTERS[level.chapter-1]
  $('levelName').textContent=level.name
  $('levelNumber').textContent=numberLabel(level.number)
  $('brief').classList.toggle('long',level.name.length>6)
  $('startLabel').textContent=next ? (progress.count?'Continue':'Play') : 'Play again'
  $('learn').hidden=!progress.count
}
function home() {
  screen('home')
  homeProgress()
}

function begin() {
  flightId=crypto.randomUUID()
  flight.dataset.variant=live.variant
  $('ceiling').textContent='/ '+live.course.ceiling
  $('routeName').textContent=numberLabel(live.course.number)+': '+live.course.name
  $('eligibility').textContent=stalled?'Unranked: Restart to rank':''
  screen('play')
  rumble.pulse(0)
  marks=[]
  hud()
}
async function start(v:string) {
  if(state()==='play' || state()==='loading') return
  sound.unlock()
  const ready=display.ready()
  if(ready) {
    screen('loading')
    await ready
    if(state()!=='loading') return
    if(document.hidden) return home()
  }
  selected=v
  live=new Run(v)
  if(live.course.ranked) activeBoard=v
  stalled=false
  delete flight.dataset.interruption
  begin()
}

function retry(pass:number) {
  sound.unlock()
  live.retry(pass)
  begin()
}
function roles(container:string,count:number) {
  $(container).replaceChildren(...ROLES.slice(0,count).map((name,i)=>{
    const b=document.createElement('button')
    b.textContent='Refly '+name
    b.dataset.role=String(i)
    b.onclick=()=>retry(i)
    return b
  }))
}
function results() {
  screen('result')
  $('resultScore').focus({preventScroll:true})
}
function replay() {
  replayTick=0
  screen('replay')
  $('watching').textContent=live.course.name+': Team replay'
  $('skip').focus({preventScroll:true})
}
function finish() {
  advance=debrief(live,ranked())
  save.disabled=false
  initials.removeAttribute('aria-invalid')
  initials.value=''
  rankText.textContent=''
  record.hidden=!ranked()
  for(const id of ['advance','nextNow']){
    $(id).hidden=!advance
    if(advance) $(id).textContent=(live.course.number===30?'Continue':'Next')+': '+COURSE[advance].name+' →'
  }
  roles('refly',3)
  if(reduced) results()
  else replay()
}

initials.oninput = () => {
  initials.removeAttribute('aria-invalid')
  rankText.textContent = ''
}
record.onsubmit = async e => {
  e.preventDefault()
  if (!ranked() || state()!=='result' || record.hidden || !live.done || save.disabled) return
  if (!initials.validity.valid) {
    initials.setAttribute('aria-invalid','true')
    rankText.textContent = 'Use only letters A–Z or digits 0–9.'
    initials.focus()
    return
  }
  const local = board(live.variant), id = flightId
  save.disabled = true
  const rank = await local.save(id,initials.value,live.score)
  if (id!==flightId) return
  if (!rank) {
    save.disabled = false
    rankText.textContent = 'Score could not be saved. Try again.'
    return
  }
  record.hidden = true
  rankText.textContent = rank>20 ? 'Outside the top 20. Score not saved.' :
    local.entries[rank-1].name+': Rank #'+rank+(local.persistent ? ' on this device' : ': Memory only')
  if (state()==='result') $('resultScore').focus({preventScroll:true})
  else if (state()==='board' && tab==='device') populate()
}


$('start').onclick=()=>start(selected)
$('again').onclick=()=>start(live.variant)
$('advance').onclick=$('nextNow').onclick=()=>{ if(advance) void start(advance) }
$('skip').onclick=results
$('watch').onclick=replay
$('learn').onclick=()=>start('academy')
$('next').onclick=()=>{ pilot.reset(); initials.value=''; home() }
$('back').onclick=home
$('circuits').onclick=$('pick').onclick=()=>{
  fromResult=state()==='result'
  $('total').textContent=progress.count+' / 30'
  screen('select')
  selectCourse(selected,start,key=>{ preview=new Run(key) })
}
function back() {
  if(state()==='replay') return results()
  if(fromResult && ['select','board'].includes(state())) results()
  else home()
}
$('closeSelect').onclick=$('closeBoard').onclick=back

function populate() { showRows(filter.value,tab) }
$('resultRankings').onclick=$('rankings').onclick=()=>{
  if(!['home','result'].includes(state())) return
  fromResult=state()==='result'
  filter.value=activeBoard
  tab='device'
  screen('board')
  populate()
  filter.focus({preventScroll:true})
}
filter.onchange=populate
for(const button of $('tabs').querySelectorAll('button')) {
  button.onclick=()=>{ tab=button.id; populate() }
}
window.addEventListener('storage',e=>{
  if(e.key?.startsWith(campaignPrefix)){
    const key=e.key.slice(campaignPrefix.length).split(':')[0]
    progress.refresh(key)
    if(state()==='home') homeProgress()
    if(state()==='select'){
      $('total').textContent=progress.count+' / 30'
      for(const row of $('routes').querySelectorAll('button')){
        if(row.dataset.course===key) write(row.querySelector('span')!,progress.award(key))
      }
    }
  }
  if(e.key!==null && !e.key.startsWith('youx3:board:v1:')) return
  for(const local of boards.values()) local.refresh(e.key)
  $('clear').hidden=!board(activeBoard).entries.length
  if(state()==='board' && tab==='device') populate()
})
async function clear(v:string) {
  if(!confirm('Clear all local '+COURSE[v].name+' scores on this browser?')) return
  await board(v).clear()
  $('clear').hidden=!board(activeBoard).entries.length
  if(state()==='board') populate()
  if(!board(v).persistent) alert('Cleared in memory. Browser storage was unavailable.')
}
$('clear').onclick=()=>clear(activeBoard)
$('clearBoard').onclick=()=>clear(filter.value)

setInterval(()=>{
  const name=state()
  const run=['play','result','replay','paused','interrupted'].includes(name)?live:null
  const label=name==='play'?notice.textContent!:name==='interrupted'?(live.failed?'Retry':'Restart level'):name==='replay'?'All flights':''
  broadcast(run,board(run?.variant??activeBoard),label,activeBoard,stalled,name,name==='replay'?replayTick:live.tick-1)
},150)

function failure() {
  const row=live.failed!
  const gap=aperture(row,live.choices,live.tick-1)
  const direction=gap && Math.abs(gap.center-live.x)>.12 ? (gap.center<live.x?'left':'right') : ''
  $('status').textContent=live.course.name+': '+ROLES[live.pass]
  $('question').textContent=row.id+': '+(row.kind==='sync'?'Link lost':row.kind==='gate'?'Missed opening':'Switch missed')
  $('why').textContent=row.fork?'Pick one side and hold it until the strip lights up.':
    row.toX!==undefined?'Follow the moving stripe all the way '+(gap!.to>gap!.x?'right.':'left.'):
    (direction?'Steer '+direction+' earlier. ':'Brake earlier. ')+(row.kind==='contact'?'Hold for six ticks.':'Keep your wings inside until the far edge.')
  $('retry').textContent='Retry '+ROLES[live.pass]+' ↵'
  $('resume').hidden=true
  $('retry').hidden=false
  roles('redo',live.pass)
  screen('interrupted')
  $('retry').focus({preventScroll:true})
}

function interrupt(reason:'hidden'|'rotation'|'pause'|'navigation'|'graphics') {
  if(state()!=='play') return
  const detail={hidden:'The game tab was hidden.', graphics:'3D stopped. Switched to 2D.',
    rotation:'The screen rotated.',pause:'',navigation:'You left the flight screen.'}[reason]
  flight.dataset.interruption=reason
  const pause=!live.course.ranked || reason==='pause'
  if(live.course.ranked) stalled=true
  $('status').textContent=live.course.name+': '+ROLES[live.pass]
  $('question').textContent=pause?'Flight paused':'Flight interrupted'
  $('why').textContent=(detail+' '+(stalled?'Restart to rank. Resumed flights are unranked.':'Resume from the same position.')).trim()
  $('resume').hidden=!pause
  $('retry').hidden=!live.course.ranked
  $('retry').textContent='Restart level ↵'
  roles('redo',live.pass+1)
  screen(pause?'paused':'interrupted')
  $(pause?'resume':'retry').focus({preventScroll:true})
}
$('retry').onclick=()=>live.failed ? retry(live.pass) : start(live.variant)
$('pause').onclick=()=>interrupt('pause')
$('resume').onclick=()=>{
  if(state()!=='paused' || document.hidden) return
  sound.unlock()
  if(stalled) $('eligibility').textContent='Unranked: Restart to rank'
  screen('play')
  hud()
}
// Restart before the normal steering listener sees the initial keydown.
window.addEventListener('keydown',e=>{
  if(e.ctrlKey || e.metaKey || e.altKey || e.target===initials || e.repeat) return
  if(options.open()) return
  if(state()==='home' && ['ArrowUp','ArrowDown'].includes(e.code)){
    e.preventDefault()
    const items=[...$('menu').querySelectorAll('button')]
    const index=Math.max(0,items.findIndex(el=>el===document.activeElement))
    items[(index+(e.code==='ArrowDown'?1:-1)+items.length)%items.length].focus()
  }
  else if(e.key==='Escape') back()
  else if(state()==='interrupted' && live.failed && ['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
    e.preventDefault()
    retry(live.pass)
  } else if(e.key==='Enter' && (e.target===document.body || e.target===$('resultScore'))){
    if(state()==='home') void start(selected)
    else if(state()==='result') void start(live.variant)
    else if(state()==='interrupted') $('retry').click()
  } else if(e.code==='KeyP' && state()==='play') interrupt('pause')
  else if(state()==='select' && ['ArrowDown','ArrowUp','ArrowLeft','ArrowRight'].includes(e.code)){
    e.preventDefault()
    const current=preview.course
    const change=({ArrowUp:-1,ArrowDown:1,ArrowLeft:-5,ArrowRight:5} as Record<string,number>)[e.code]
    const target=LEVELS[(current.number-1+change+LEVELS.length)%LEVELS.length]
    if(target.chapter!==current.chapter) $('chapters').querySelectorAll('button')[target.chapter-1].click()
    $('routes').querySelectorAll('button')[(target.number-1)%5].focus()
  }
},true)
document.addEventListener('visibilitychange',()=>{ last=performance.now(); if(document.hidden) interrupt('hidden') })
window.addEventListener('pagehide',()=>interrupt('navigation'))
window.addEventListener('hashchange',()=>interrupt('navigation'))
window.addEventListener('popstate',()=>interrupt('navigation'))
window.screen.orientation?.addEventListener('change',()=>interrupt('rotation'))
matchMedia('(orientation: portrait)').addEventListener('change',()=>interrupt('rotation'))

function note(event:ScoreEvent) {
  sound.hit(event.tier)
  rumble.pulse(event.tier)
}

function hud() {
  const {pass,tick,x,score,rest,duration,target}=live
  const data=flight.dataset
  if(!marks.length || data.pass!==String(pass)){
    data.pass=String(pass)
    write($('phase'),'Flight '+(pass+1)+' of 3')
    write($('task'),ROLES[pass])
    marks=live.gates.map(row=>{
      const mark=document.createElement('span')
      mark.textContent=row.id
      return mark
    })
    $('strip').replaceChildren(...marks)
  }
  if(data.gate!==(target?.id??'exit') || !tick){
    data.gate=target?.id??'exit'
    marks.forEach((mark,i)=>{
      const event=live.tracks[pass].events[i]
      mark.dataset.tier=String(event?.tier??0)
      mark.classList.toggle('current',live.gates[i]===target)
      mark.setAttribute('aria-label',live.gates[i].id+': '+labels[event?.tier??0])
    })
  }
  data.tick=String(tick)
  if(data.x!==String(x)) data.x=String(x)
  if(data.rest!==String(rest)) data.rest=String(rest)
  sound.steer(live.v)
  write($('clock'),((duration-tick)/60).toFixed(1)+' s')
  write($('score'),String(score))
  $('meter').style.transform='scaleX('+(1-tick/duration)+')'
  const lastEvent=live.tracks[pass].events.at(-1)
  const event=lastEvent && tick-lastEvent.tick<=42 ? lastEvent : undefined
  if(notice.dataset.tier!==String(event?.tier??0)) notice.dataset.tier=String(event?.tier??0)
  write(notice,rest?'Echo '+'I'.repeat(pass)+' ready':event?event.id+': '+labels[event.tier]+' +'+event.gain:'')
  write($('guide'),guidance(live))
  const aim=$('aim')
  aim.hidden=!target
  if(target){
    for(const [i,marker] of [...aim.querySelectorAll('span')].entries()){
      const gap=aperture(target,live.choices,tick,target.fork?SIDES[i]:undefined)
      marker.hidden=(!target.fork && i===1) || !gap
      if(gap && !marker.hidden){
        marker.style.left=(10+gap.center*20)+'%'
        marker.style.width=(40*gap.r)+'%'
      }
    }
    aim.querySelector('b')!.style.left=(10+x*20)+'%'
  }
}

function paint() {
  const name=state()
  if(!['play','home','select','paused','interrupted','replay'].includes(name)) return
  const menu=name==='home' || name==='select'
  const run=name==='home'?demo:name==='select'?preview:live
  const sample=name==='home'?135:name==='replay'?replayTick:run.tick-1
  if(run===paintedRun && sample===paintedTick) return
  paintedRun=run
  paintedTick=sample
  display.paint(frame(run,menu,sample,reduced,name==='replay'))
}

function update() {
  const now=performance.now(), dt=now-last
  last=now
  controller(options.open() || state()!=='play',options.open()?options.back:back,()=>{
    if(!options.open()) state()==='paused'?$('resume').click():interrupt('pause')
  })
  if(document.hidden) { interrupt('hidden'); return }
  if(!['play','home','replay'].includes(state())) return
  if(state()==='play' || !reduced) display.sample(dt)
  if(dt>250) {
    if(state()==='play') steering.clear()
    if(state()==='play' && ranked()) {
      stalled=true
      flight.dataset.interruption='frame gap '+Math.round(dt)+' ms'
      $('eligibility').textContent='Frame delay: Unranked'
    }
    return
  }
  bank+=dt*.06
  while(bank>=1) {
    bank--
    if(state()==='play') {
      const pass=live.pass
      const event=live.step(live.rest?0:steering.intent())
      if(pass!==live.pass) steering.clear()
      if(event) note(event)
      if(live.failed) { hud(); failure(); return }
      if(live.done) { hud(); finish(); return }
    } else if(state()==='replay') {
      if(++replayTick>=live.duration) { results(); return }
    }
  }
  if(state()==='play') hud()
}

function loop() {
  update()
  paint()
  requestAnimationFrame(loop)
}
home()
loop()
