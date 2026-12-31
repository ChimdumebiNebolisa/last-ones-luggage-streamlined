import { roads } from './course.ts'
import { Records,key,localDay,trackIds } from './records.ts'
import type { Race } from './sim.ts'

export const time=(s:number)=>s.toFixed(3)+' s'
export const places=['','1st','2nd','3rd','4th']

export function channel(){
  try { return new BroadcastChannel(key) } catch { return undefined }
}

export function leaderboard(root:HTMLElement,records:Records,monitor=false){
  root.innerHTML='<h2>Daily Leaderboard</h2><div class="boardFilters">'+
    '<label>Track <select></select></label><time></time></div>'+
    '<ol class="boardTimes" aria-label="Fastest winning times"></ol><p role="status"></p>'
  const select=root.querySelector('select')!
  select.append(...roads.map((road,i)=>new Option(road.name,trackIds[i])))
  const dayLabel=root.querySelector('time')!,list=root.querySelector('ol')!,message=root.querySelector('p')!
  let day='',seen=0
  async function refresh(){
    const track=trackIds[select.selectedIndex],stamp=++seen
    const today=localDay()
    if(day!==today){
      day=today
      dayLabel.dateTime=today
      dayLabel.textContent=new Date().toLocaleDateString(undefined,{dateStyle:'medium'})
    }
    const rows=await records.sync({track,day:today})
    if(stamp!==seen)return
    list.replaceChildren(...rows.map(row=>{
      const li=document.createElement('li'),name=document.createElement('span'),value=document.createElement('strong')
      name.textContent=row.name
      value.textContent=time(row.time)
      li.append(name,value)
      return li
    }))
    message.textContent=(records.memory?(monitor?'Shared storage unavailable. Tab-only times appear in the game window.':'Times are in this tab only.')+' ':'')+
      (rows.length?'':'No winning times today. Win a race to set the first time.')
  }
  select.onchange=()=>{list.replaceChildren();void refresh()}
  const updates=channel()
  if(updates)updates.onmessage=()=>{if(monitor || root.closest('dialog')?.open)void refresh()}
  setInterval(()=>{
    if(day!==localDay() && (monitor || root.closest('dialog')?.open)){
      list.replaceChildren()
      void refresh()
    }
  },1000)
  addEventListener('focus',()=>{if(monitor)void refresh()})
  return (index=select.selectedIndex)=>{
    select.selectedIndex=index
    list.replaceChildren()
    void refresh()
  }
}

export function display(){
  const main=document.querySelector('main')!
  main.className='display'
  main.dataset.state='display'
  main.innerHTML='<div class="departures"><h1 class="wordmark">Last One’s <em>Luggage!</em></h1></div>'+
    '<div id="monitorBoard"></div>'
  leaderboard(main.querySelector('#monitorBoard')!,new Records(),true)()
}

export function gap(game:Race){
  const k=game.player,others=game.field.filter(a=>a.active && a!==k).sort((a,b)=>b.s-a.s)
  const next=others.find(a=>a.s<=k.s)
  if(!others.length)return 'Solo'
  const diff=next?k.s-next.s:others.at(-1)!.s-k.s
  return game.tick<12?'Grid':(next?'Pursuer −':'Qualify +')+diff.toFixed(1)+' m'
}