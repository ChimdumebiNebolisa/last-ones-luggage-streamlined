import { COURSE, CHAPTERS, LEVELS, numberLabel, RANKED, type Ranked, type Variant } from './courses.ts'
import { BENCHMARKS } from './benchmarks.ts'
import { Board } from './board.ts'
import type { Run } from './core.ts'
import { Campaign, Pilot, medal } from './progress.ts'

export const $ = (id:string) => document.getElementById(id)!
export const labels = ['Pending','Clear','Sharp','Perfect']
export const progress = new Campaign()
export const pilot = new Pilot()
export const boards = new Map<Variant,Board>()
export function board(v:Variant) {
  if (!boards.has(v)) boards.set(v,new Board(COURSE[v].id))
  return boards.get(v)!
}

function el(tag:string, text:string) {
  const node = document.createElement(tag)
  node.textContent = text
  return node
}
function targets(v:Variant) {
  const {bronze,silver,gold} = COURSE[v].medals
  return 'Bronze '+bronze+': Silver '+silver+': Gold '+gold
}

export function selectCourse(selected:string, start:(key:string)=>void, preview:(key:string)=>void) {
  const chapters=$('chapters'), routes=$('routes')
  function choose(key:string) {
    const level=COURSE[key]
    for(const row of routes.children) row.setAttribute('aria-current',String((row as HTMLElement).dataset.course===key))
    $('landmark').textContent=level.landmark
    $('lesson').textContent=level.lesson
    $('targetScores').textContent=level.ranked ? targets(key) : 'Tutorial: Unranked'
    $('launch').textContent='Fly '+numberLabel(level.number)+' →'
    $('launch').onclick=()=>start(key)
    preview(key)
  }
  function chapter(i:number, key=LEVELS[i*5].id) {
    for(const [j,button] of [...chapters.children].entries()) button.setAttribute('aria-pressed',String(i===j))
    routes.replaceChildren(...LEVELS.slice(i*5,i*5+5).map(level=>{
      const button=document.createElement('button')
      button.dataset.course=level.id
      button.onfocus=button.onpointerenter=()=>choose(level.id)
      button.onclick=()=>start(level.id)
      const best=pilot.get(level.id)
      const name=el('strong',level.name)
      const duration=((level.ticks*3+48)/60).toFixed(1)
      name.append(el('small',duration+' s'+(best===undefined?'':': Best '+best)))
      button.append(el('b',numberLabel(level.number)),name,el('span',progress.award(level.id)),el('i','→'))
      return button
    }))
    choose(key)
  }
  chapters.replaceChildren(...CHAPTERS.map((name,i)=>{
    const button=document.createElement('button')
    button.dataset.chapter=String(i)
    button.textContent=name
    button.onclick=()=>chapter(i)
    return button
  }))
  chapter(COURSE[selected].chapter-1,selected)
  routes.querySelector<HTMLButtonElement>('[aria-current=true]')?.focus({preventScroll:true})
}

export const filter = $('courseFilter') as HTMLSelectElement
for (const key of RANKED) filter.add(new Option(numberLabel(COURSE[key].number)+': '+COURSE[key].name,key))

export function showRows(v:Ranked, tab:string) {
  const {name,ceiling} = COURSE[v]
  const list = $('rows')
  list.replaceChildren()
  list.scrollTop = 0
  filter.value = v
  const local = board(v)
  const best = pilot.get(v)
  $('localBest').textContent = best === undefined ? 'No personal best this session' : 'Session best  '+best+' / '+ceiling
  $('version').textContent = name+': '+ceiling+' points max'
  $('criteria').textContent = targets(v)
  $('clearBoard').hidden = !local.entries.length || tab!=='device'
  for(const button of $('tabs').children) button.setAttribute('aria-pressed',String(button.id===tab))
  if (tab==='global') {
    list.append(el('h3','Global rankings are offline'),el('p','Scores stay on this device. Practice scores show simulated pilots.'))
    return
  }
  const practice = tab==='bench'
  const rows = practice ? BENCHMARKS[v] : local.entries
  if (!rows.length) {
    list.append(el('h3','No scores on this device'),el('p','Finish '+name+' and choose Save score. Leave your initials blank to fly as a guest.'))
    return
  }
  const table = document.createElement('table')
  const head = table.createTHead().insertRow()
  for(const title of ['Rank','Pilot','Score / '+ceiling]) head.append(el('th',title))
  const body = table.createTBody()
  rows.forEach((entry,index)=>{
    const row = body.insertRow()
    row.insertCell().textContent = String(index+1).padStart(2,'0')
    const player = row.insertCell()
    player.textContent = entry.name
    if(practice) player.append(el('span','Simulated pilot'))
    row.insertCell().textContent = String(entry.score)
  })
  list.append(table)
  if(!practice) list.append(el('p',local.persistent ? 'Ties follow save order.' : 'Memory only. Scores are lost on reload.'))
}

function paths(run:Run) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.setAttribute('viewBox','0 0 520 156')
  svg.setAttribute('role','img')
  svg.setAttribute('aria-label','Three recorded flight paths over time, left to right')
  let lines=''
  for(let lane=0;lane<5;lane++) lines+='<path d="M0 '+(14+lane*32)+'h520" stroke="#9babbc" stroke-dasharray="3 5"/>'
  for(const [i,track] of run.tracks.entries()){
    const points=track.positions.map((x,t)=>[(520*t/(run.duration-1)).toFixed(1),(14+32*x).toFixed(1)].join(',')).join(' ')
    lines+='<polyline points="'+points+'" stroke="'+['#1849ed','#101e36','#ce401e'][i]+'" stroke-width="3" fill="none" stroke-dasharray="'+['13 5','4 4','none'][i]+'"/>'
  }
  svg.innerHTML=lines
  $('map').replaceChildren(svg)
}

export function debrief(run:Run, ranked:boolean) {
  const v=run.variant, course=run.course
  progress.finish(v,run.score,ranked)
  const previous=ranked ? pilot.finish(v,run.score) : undefined
  $('finished').textContent=numberLabel(course.number)+': '+course.name+' / '+(ranked?'Flight complete':course.ranked?'Unranked':'Tutorial complete')
  $('final').textContent=String(run.score).padStart(4,'0')
  $('outof').textContent='/ '+course.ceiling
  $('best').textContent=!ranked ? 'Unranked: No score saved' :
    previous===undefined ? 'First flight this session' :
    run.score>previous ? 'New personal best  +'+(run.score-previous) : 'Session best '+previous
  $('counts').replaceChildren(...[3,2,1].map(index=>{
    const span=el('span','')
    span.append(el('b',String(run.tiers.filter(t=>t===index).length)),' '+labels[index])
    return span
  }))
  const prize=ranked ? medal(v,run.score) : ''
  $('medal').textContent=prize ? '◆ '+prize : ''
  $('medal').dataset.medal=prize
  const weakest=run.ledger.reduce((a,b)=>a.error>b.error?a:b)
  $('rematch').hidden=weakest.tier===3
  $('target').textContent=weakest.tier===3?'':weakest.id+': '+labels[weakest.tier]+' → '+labels[weakest.tier+1]+'  +100'
  $('tip').textContent='Stay near the center stripe for the whole crossing.'
  paths(run)
  $('gates').replaceChildren(...run.ledger.map(e=>{
    const col=el('span','')
    col.dataset.tier=String(e.tier)
    col.append(el('b',e.id),String(e.gain))
    return col
  }))
  const remaining=progress.remaining
  $('milestone').textContent=!remaining.length ? 'Campaign complete: All 30 levels cleared' :
    progress.count+' / 30 cleared'+(course.number===30?': Unfinished '+remaining.map(l=>numberLabel(l.number)).join(', '):'')
  return LEVELS[course.number]?.id ?? remaining[0]?.id
}
