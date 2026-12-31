import { emblem, song, stations } from './stations.ts'
import type { flightSound } from './sound.ts'

export function radioMenu(sound:ReturnType<typeof flightSound>,state:()=>string){
  const $=(id:string)=>document.getElementById(id)!
  const dialog=$('options') as HTMLDialogElement
  const player=sound.player
  const key='last-ones-luggage-streamlined:station'
  let current=0,held=false,loaded=-1,errors=0,failed=false
  try {
    const saved=Number(localStorage.getItem(key))
    if(Number.isInteger(saved) && stations[saved]) current=saved
  } catch { /* Session only. */ }
  let selected=current
  const cursors=stations.map(()=>0)
  const track=(i:number)=>stations[i].tracks[cursors[i]]
  const buttons=stations.map((station,i)=>{
    const b=document.createElement('button')
    b.style.setProperty('--angle',i*45+'deg')
    b.setAttribute('aria-label',station.name)
    b.innerHTML=emblem(i)+(station.frequency?'':'<span>Radio off</span>')
    b.onclick=()=>tune(i)
    b.onfocus=()=>highlight(i)
    b.onpointerenter=e=>{ if(e.pointerType==='mouse') highlight(i) }
    $('stations').append(b)
    return b
  })
  function highlight(i:number){
    selected=i
    const station=stations[i]
    const info=station.frequency?song(track(i)):null
    $('frequency').textContent=station.frequency?station.frequency+' FM':''
    $('channel').textContent=station.name
    $('genre').textContent=station.genre
    $('track').textContent=info?.title??''
    $('artist').textContent=info?.artist??''
    $('needle').style.transform='rotate('+i*45+'deg)'
    buttons.forEach((b,n)=>{
      b.classList.toggle('selected',n===i)
      b.setAttribute('aria-pressed',String(n===current))
    })
  }
  function nowPlaying(){
    const station=stations[current]
    const info=station.frequency?song(track(current)):null
    $('stationName').textContent=station.name+(info?': '+station.frequency:'')
    $('song').textContent=failed?'Audio unavailable: select to retry':info?info.title+': '+info.artist:'Choose a station'
    $('emblem').innerHTML=emblem(current)
    if(dialog.open) highlight(selected)
  }
  function play(){
    const id=track(current)
    if(id===undefined || !sound.ready() || failed) return
    if(id!==loaded){
      loaded=id
      player.src='/radio/'+id+'.mp3'
    }
    if(player.paused) void player.play().catch(error=>{
      if(loaded===id && error.name==='NotAllowedError'){
        failed=true
        nowPlaying()
      }
    })
  }
  function advance(){
    const list=stations[current].tracks
    if(!list.length) return
    cursors[current]=(cursors[current]+1)%list.length
    nowPlaying()
    play()
  }
  player.onended=advance
  player.onplaying=()=>{ errors=0 }
  player.onerror=()=>{
    if(loaded<0 || failed) return
    if(++errors<stations[current].tracks.length) advance()
    else { failed=true; loaded=-1; nowPlaying() }
  }
  sound.connect(play)
  nowPlaying()
  function tune(i:number){
    current=i
    failed=false
    errors=0
    try { localStorage.setItem(key,String(i)) } catch { /* Session only. */ }
    if(!stations[i].frequency){
      loaded=-1
      player.pause()
      player.removeAttribute('src')
      player.load()
    }
    nowPlaying()
    sound.unlock()
    close()
  }

  const rows={master:'Master',radio:'Radio',engine:'Engine',effects:'Effects',menu:'Menu sounds'}
  const sliders=(Object.keys(rows) as (keyof typeof rows)[]).map(bus=>{
    const row=document.createElement('label')
    const input=document.createElement('input')
    input.type='range'
    input.min='0'
    input.max='100'
    input.id='volume-'+bus
    input.setAttribute('aria-label',rows[bus])
    const value=document.createElement('span')
    const draw=()=>{
      input.value=String(sound.mix[bus])
      value.textContent=input.value+'%'
      input.setAttribute('aria-valuetext',value.textContent)
      input.style.setProperty('--value',value.textContent)
    }
    input.oninput=()=>{
      sound.set(bus,input.valueAsNumber)
      draw()
    }
    input.onchange=()=>{ sound.unlock(); sound.hit(1,true) }
    row.append(rows[bus],input,value)
    $('levels').append(row)
    draw()
    return draw
  })
  $('resetMix').onclick=()=>{
    sound.set()
    sliders.forEach(draw=>draw())
  }

  type View='preferences'|'mix'|'tuner'
  let previous:View='preferences'
  function show(view:View){
    if(view==='mix') previous=dialog.dataset.view as View
    dialog.dataset.view=view
    dialog.setAttribute('aria-label',{preferences:'Settings',mix:'Audio mix',tuner:'Radio'}[view])
    for(const id of ['preferences','mix','tuner']) $(id).hidden=id!==view
    $('closeOptions').hidden=view==='tuner'
    if(!dialog.open) dialog.showModal()
    dialog.scrollTop=0
    if(view==='tuner'){
      $('tuneHint').innerHTML=held?'Release <kbd>R</kbd> to tune':'Choose a station'
      highlight(current)
      buttons[current].focus({preventScroll:true})
    } else $(view==='mix'?'volume-engine':'closeOptions').focus({preventScroll:true})
  }
  function close(){
    held=false
    if(dialog.open) dialog.close()
  }
  function back(){
    if(dialog.dataset.view==='mix') show(previous)
    else close()
  }
  $('closeOptions').onclick=back
  $('radioBack').onclick=close
  $('radioMix').onclick=$('openMix').onclick=()=>{ held=false; show('mix') }
  $('settings').onclick=()=>show('preferences')
  $('tuned').onclick=$('radio').onclick=$('pauseRadio').onclick=()=>show('tuner')
  dialog.oncancel=e=>{ e.preventDefault(); back() }
  window.addEventListener('keydown',e=>{
    if(e.altKey || e.ctrlKey || e.metaKey || e.target===$('initials')) return
    if(e.code==='KeyM' && !e.repeat) { $('mute').click(); return }
    if(e.code==='KeyR' && !dialog.open && !e.repeat && state()!=='loading'){
      e.preventDefault()
      held=true
      sound.unlock()
      show('tuner')
    }
    if(!dialog.open || dialog.dataset.view!=='tuner') return
    if(['ArrowUp','ArrowDown','ArrowRight','ArrowLeft'].includes(e.code)){
      e.preventDefault()
      e.stopImmediatePropagation()
      const step=e.code==='ArrowRight' || e.code==='ArrowDown'?1:-1
      const next=(selected+step+buttons.length)%buttons.length
      highlight(next)
      buttons[next].focus({preventScroll:true})
    } else if(e.key==='Enter' && buttons.includes(document.activeElement as HTMLButtonElement)){
      e.preventDefault()
      tune(selected)
      e.stopImmediatePropagation()
    }
  },true)
  window.addEventListener('keyup',e=>{ if(held && e.code==='KeyR') tune(selected) })
  window.addEventListener('blur',()=>{ if(held) close() })
  $('tuner').onclick=e=>{ if(e.target===$('tuner')) close() }
  $('tuner').onpointermove=e=>{
    if(!held || e.pointerType!=='mouse') return
    const rect=$('dial').getBoundingClientRect()
    const x=e.clientX-rect.x-rect.width/2,y=e.clientY-rect.y-rect.height/2
    if(Math.hypot(x,y)<rect.width*.18) return
    const index=(Math.round(Math.atan2(x,-y)*4/Math.PI)+8)%8
    if(index!==selected) highlight(index)
  }
  return {open:()=>dialog.open,close,back}
}
