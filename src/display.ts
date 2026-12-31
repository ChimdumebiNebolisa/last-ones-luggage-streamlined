import type { Board } from './board.ts'
import type { Run } from './core.ts'
import { COURSE, ROLES, type Ranked } from './courses.ts'
import './display.css'

const channel='youx3:display:relay:v2'
let sender:BroadcastChannel|undefined
let sequence=0, sessionStart:number|undefined
let previous:Run|null=null

function snapshot(run:Run|null,board:Board,label:string,activeBoard:Ranked,unranked:boolean,screen:string,sample:number) {
  if(run && previous!==run) sessionStart=performance.timeOrigin+performance.now()
  previous=run
  const course=run?.variant??activeBoard
  const replay=screen==='replay'
  const event=run?.tracks[run.pass].events.filter(e=>e.tick<=sample).at(-1)
  const gate=run?.approachingGate
  const positions=run ? [run.path,...run.tracks.slice(0,run.pass).map(t=>t.positions)].map(p=>p[sample]??2) : []
  const stopped=screen==='interrupted' && !run?.failed
  const phase=!run ? 'Next player' : replay ? 'Team replay' : run.done ? 'Final score' :
    ROLES[run.pass]+': '+(run.failed?'Retry '+run.failed.id:stopped?'Interrupted':screen==='paused'?'Paused':run.target?.id??'Exit')
  return {
    version:2, session:sessionStart??performance.timeOrigin, seq:++sequence, at:Date.now(),
    screen,
    state:!run ? 'idle' : run.done && !replay ? 'done' : 'live', phase, course, gate, unranked,
    tiers:run?.tiers??[], award:event && label ? event.tier : 0,
    score:run?.score??0, label, positions, entries:COURSE[course].ranked?board.entries.slice(0,6):[]
  }
}

export function broadcast(run:Run|null,board:Board,label:string,activeBoard:Ranked,unranked:boolean,screen:string,sample:number) {
  try {
    sender??=new BroadcastChannel(channel)
    sender.postMessage(snapshot(run,board,label,activeBoard,unranked,screen,sample))
  } catch { /* The second screen is optional. */ }
}

export function mountDisplay() {
  const main = document.querySelector('main')!
  main.classList.add('yx-display')
  main.innerHTML = `
    <div class="yx-top"><strong>Barely <em>Air</em></strong> <b>Spectator display</b><span>Connecting</span></div>
    <div class="yx-field">
      <div class="yx-status"><span></span><strong></strong></div>
      <div class="yx-points"><div class="yx-score"></div><b></b></div>
      <div class="yx-gates" aria-label="Target precision"></div>
      <div class="yx-lanes"><i>▲</i><i>I</i><i>II</i></div>
      <div class="yx-key"><span>▲ Live pilot</span><span>I Architect</span><span>II Operator</span></div>
      <div class="yx-idle">Alpine<br>relay<small>Your past is your team</small></div>
    </div>
    <div class="yx-leaders"><strong>Local leaders</strong><div class="yx-caption"></div><ol></ol>
      <div class="yx-help"></div></div>`
  const get = (selector: string) => main.querySelector<HTMLElement>(selector)!
  const status = get('.yx-top span')
  const pilots = main.querySelectorAll('i')
  const list = get('ol')
  const gates = get('.yx-gates')
  const help = get('.yx-help')
  let session = 0, lastFlight = 0, seq = 0, timeout = 0, lastBoard = ''
  const idle = (message: string) => {
    session = lastFlight = seq = 0
    main.dataset.feed = 'idle'
    status.textContent = message
    get('.yx-top b').textContent = 'Spectator display'
    get('.yx-leaders strong').textContent = 'Second screen'
    get('.yx-caption').textContent = ''
    help.textContent = 'Open the game in another tab on this device. Use the same browser profile.'
    list.hidden = true
    list.replaceChildren()
    lastBoard = ''
  }
  try { sender = new BroadcastChannel(channel) } catch { return idle('Display unavailable') }
  idle('Waiting for game')
  sender.onmessage = ({ data }: MessageEvent<ReturnType<typeof snapshot>>) => {
    if (!data || data.version!==2 || !Array.isArray(data.tiers) || !Object.hasOwn(COURSE,data.course) || !Number.isFinite(data.session) || !Number.isInteger(data.seq) ||
      !Number.isFinite(data.at) || Math.abs(Date.now()-data.at)>2500 ||
      (data.session === session && data.seq <= seq) || !Array.isArray(data.positions) || !Array.isArray(data.entries)) return
    // An idle tab can be newer than the flight already in progress when the
    // spectator joins. Keep the last active session as the stale-flight cutoff.
    const joining=main.dataset.feed==='idle' && data.state==='live' && data.screen && data.session>lastFlight
    if (data.session < session && !joining) return
    if (data.session !== session && main.dataset.feed !== 'idle' && data.state === 'idle') return
    if (data.session !== session && main.dataset.feed === 'live' && data.state !== 'live') return
    const course = COURSE[data.course]
    if (!course) return
    session = data.session
    if (data.state!=='idle') lastFlight=session
    seq = data.seq
    clearTimeout(timeout)
    timeout = window.setTimeout(() => idle('Waiting for game'), 2500)
    main.dataset.feed = data.state
    main.dataset.award = String(data.award ?? 0)
    status.textContent = data.screen==='paused' ? 'Paused' : data.screen==='interrupted' ? 'Stopped' :
      data.screen==='replay' ? 'Team replay' : data.state === 'live' ? 'In flight' : data.state === 'done' ? 'Finished' : 'Next player'
    get('.yx-top b').textContent = course.name + (data.unranked ? ': Unranked' : course.ranked ? ': Spectator' : ': Practice')
    get('.yx-status span').textContent = data.phase
    const tiers = data.tiers ?? []
    get('.yx-status strong').textContent = data.state === 'done'
      ? `${tiers.filter(t => t === 3).length} / ${course.gateCount} perfect` : data.label
    get('.yx-score').textContent = String(data.score).padStart(4, '0')
    get('.yx-points b').textContent = '/ ' + course.ceiling
    if (gates.childElementCount !== tiers.length) {
      gates.replaceChildren(...tiers.map(() => document.createElement('div')))
    }
    tiers.forEach((tier, i) => {
      const mark = gates.children[i] as HTMLElement
      const name = ['–','100','200','300'][tier]
      mark.textContent = course.targets[i]?.id+' '+name
      mark.dataset.tier = String(tier)
      mark.classList.toggle('current', i === data.gate)
    })
    pilots.forEach((pilot, i) => {
      const x = data.positions[i]
      pilot.hidden = x === undefined
      if (pilot.hidden) return
      pilot.style.left = `${10 + x * 20}%`
      const crowd = data.positions.some((p, j) => i !== j && Math.abs(x - p) < 0.65)
      pilot.style.top = crowd ? ['50%', '20%', '80%'][i] : '50%'
    })
    get('.yx-leaders strong').textContent = course.ranked ? 'Local leaders' : 'Academy'
    get('.yx-caption').textContent = course.ranked ? course.name + ': This device' : 'Unranked practice'
    list.hidden = !course.ranked
    help.textContent = course.ranked ? '' : 'Hold a switch. Watch your echo power the gate.'
    const serialized = JSON.stringify(data.entries)
    if (serialized === lastBoard) return
    lastBoard = serialized
    list.replaceChildren(...data.entries.map(({ name, score }) => {
      const row = document.createElement('li')
      const points = document.createElement('b')
      points.textContent = String(score)
      row.append(name, points)
      return row
    }))
  }
}
