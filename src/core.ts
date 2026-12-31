import { COURSE, type Side, type Target, type Value, type Variant } from './courses.ts'
export type { Variant }

export const PREVIEW = 145
export const DWELL = 6
export const BREAK = 24
export const OPEN = 24
export const MAX_SPEED = 0.035
export const SIDES = ['L','R'] as const
export const start = (row:Target) => row.tick - (row.kind==='contact' ? 7 : 3)
export const end = (row:Target) => row.tick + (row.kind==='contact' ? 7 : row.span!-4)
export const required = (row:Target) => row.kind==='contact' ? DWELL : row.span!
export const visible = (row:Target,tick:number) => start(row)-PREVIEW<=tick && tick<=end(row)+22

export function move(x: number, v: number, input: number) {
  const target = Number.isFinite(input) ? Math.sign(input) * MAX_SPEED : 0
  const change = MAX_SPEED / (target === 0 ? 4 : 5)
  v += Math.max(-change, Math.min(change, target - v))
  x = Math.max(0, Math.min(4, x + v))
  return { x, v: x === 0 || x === 4 ? 0 : v }
}

export type Choices = Partial<Record<string,Side>>
export function resolve(value:Value, choices:Choices, side?:Side, fork?:string) {
  if (typeof value==='number') return value
  const key = value.on===fork ? side : choices[value.on]
  if (key) return value[key]
}

export function aperture(row:Target, choices:Choices, tick:number, side?:Side) {
  const x = resolve(row.x,choices,side,row.fork)
  const r = resolve(row.r,choices,side,row.fork)
  const to = row.toX===undefined ? x : resolve(row.toX,choices,side,row.fork)
  if (x===undefined || r===undefined || to===undefined) return
  const i = Math.max(0,Math.min(tick-start(row),end(row)-start(row)))
  const center = row.toX===undefined ? x : x+(to-x)*i/(row.span!-1)
  return { x, r, to, center }
}

export type ScoreEvent = {
  id:string; pass:number; tick:number; gate:number; tier:number; gain:number
  side?:Side; x:number; error:number
}
export type Track = { positions:number[]; inputs:number[]; events:ScoreEvent[] }
const fresh = ():Track=>({ positions:[], inputs:[], events:[] })
const inside = (error:number,limit=1)=>error<=limit+1e-10

export class Run {
  readonly variant:Variant
  readonly course:typeof COURSE[string]
  readonly duration:number
  readonly tracks:Track[] = [fresh()]
  readonly choices:Choices = {}
  readonly tiers:number[]
  readonly ledger:ScoreEvent[] = []
  pass = 0
  tick = 0
  elapsed = 0
  rest = 0
  x = 2
  v = 0
  score = 0
  done = false
  failed?:Target
  dwell = 0
  private worst = 0
  private side?:Side
  private index = 0

  constructor(variant:Variant) {
    this.variant = variant
    this.course = COURSE[variant]
    this.duration = this.course.ticks
    this.tiers = Array(this.course.gateCount).fill(0)
  }

  get gates() { return this.course.flights[this.pass] }
  get target():Target|undefined { return this.gates[this.index] }
  get approachingGate() { return this.target ? this.ledger.length : undefined }
  get path() { return this.tracks[this.pass].positions }

  // Choices can be read ahead for route signs. Only recorded events can supply power.
  event(id:string, sample:number) {
    const track = this.tracks['AOP'.indexOf(id[0])]
    const event = track?.events.find(e=>e.id===id)
    if (event && event.tick<=sample && track.positions[event.tick]!==undefined) return event
  }

  power(row:Target, sample:number) {
    if (!row.requires?.length) return 0
    let last = -1
    for (const id of row.requires) {
      const source = this.event(id,sample)
      if (!source) return 0
      last = Math.max(last,source.tick)
    }
    return Math.min(1,(sample-last)/OPEN)
  }

  private paired(row:Target) {
    const partner = this.course.flights[0].find(r=>r.kind==='sync' && r.tick===row.tick && r.span===row.span)
    if (!partner) return false
    const opening = aperture(partner,this.choices,this.tick,partner.fork ? this.choices[partner.fork] : undefined)
    const x = this.tracks[0]?.positions[this.tick]
    return opening && inside(Math.abs(x-opening.center)/opening.r) &&
      (this.tick!==end(row) || !!this.event(partner.id,this.tick))
  }

  private contact(row:Target) {
    for (const side of row.fork ? SIDES : [undefined]) {
      const gap = aperture(row,this.choices,this.tick,side)
      if (!gap) continue
      const error = Math.abs(this.x-gap.center)/gap.r
      if (inside(error)) return { side, error, center:gap.center }
    }
  }

  private resetHold() {
    this.dwell = this.worst = 0
    this.side = undefined
  }

  private sample(row:Target) {
    const hit = this.contact(row)
    const continuous = row.kind!=='contact'
    if (!hit || (row.kind==='gate' && this.power(row,this.tick)<1) ||
        (row.kind==='sync' && this.pass===1 && !this.paired(row))) {
      this.resetHold()
      if (continuous || this.tick===end(row)) this.failed = row
      return
    }
    if (this.side!==hit.side && this.dwell) {
      if (continuous) { this.failed=row; return }
      this.resetHold()
    }
    this.side = hit.side
    this.dwell++
    this.worst = Math.max(this.worst,hit.error)
    if (this.dwell<required(row)) {
      if (this.tick===end(row)) this.failed = row
      return
    }
    if (row.fork) this.choices[row.fork] = hit.side
    const tier = inside(this.worst,.25) ? 3 : inside(this.worst,.5) ? 2 : 1
    const event = Object.freeze({ id:row.id, pass:this.pass, tick:this.tick, side:hit.side,
      gate:this.ledger.length, tier, gain:tier*100, x:hit.center, error:this.worst })
    this.ledger.push(event)
    this.tracks[this.pass].events.push(event)
    this.tiers[event.gate] = tier
    this.score += event.gain
    this.index++
    this.resetHold()
    return event
  }

  private spawn(pass:number) {
    this.pass = pass
    this.tracks[pass] = fresh()
    this.x = 2
    this.v = this.tick = this.index = 0
    this.failed = undefined
    this.done = false
    this.resetHold()
  }

  retry(pass=this.pass) {
    if (!Number.isInteger(pass) || pass<0 || pass>this.pass) return
    this.tracks.length = pass
    const kept = this.tracks.flatMap(t=>t.events)
    this.ledger.length = kept.length
    this.tiers.fill(0,kept.length)
    this.score = kept.reduce((sum,e)=>sum+e.gain,0)
    for (const row of this.course.targets.slice(kept.length)) if (row.fork) delete this.choices[row.fork]
    this.elapsed = pass*(this.duration+BREAK)
    this.rest = 0
    this.spawn(pass)
  }

  step(input:number) {
    if (this.done || this.failed) return
    this.elapsed++
    if (this.rest) { this.rest--; return }
    const intent = Number.isFinite(input) ? Math.sign(input) : 0
    const pos = move(this.x,this.v,intent)
    this.x = pos.x
    this.v = pos.v
    const track = this.tracks[this.pass]
    track.inputs.push(intent)
    track.positions.push(this.x)
    const row = this.target
    const event = row && this.tick>=start(row) ? this.sample(row) : undefined
    this.tick++
    if (this.tick===this.duration && !this.failed) {
      if (this.target) { this.failed=this.target; return }
      Object.freeze(track.inputs)
      Object.freeze(track.positions)
      Object.freeze(track.events)
      Object.freeze(track)
      if (this.pass===2) this.done = true
      else {
        this.spawn(this.pass+1)
        this.rest = BREAK
      }
    }
    return event
  }
}
