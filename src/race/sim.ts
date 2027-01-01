import { clamp,prixRoad,standard,type Road } from './course.ts'
import { defensive,freezeTarget,Inventory,items,Powers,shoveWeight,tune,type PowerCue } from './items.ts'
import { Judge,crossings,podium,pointsByPlace } from './score.ts'
import { drivers as roster,resolve,rules,counters,freezeTicks,specialReady,specialCooldown,type Outcome,type Fact } from './drivers.ts'
export { roster }
export type Setup={seed:number,road:Road,driver:number,body:number,lane:number,assignment:number,policy:number,pickups:boolean,session:number,prix:boolean,contenders:number[]}
export const fixed:Setup={seed:9,road:standard,driver:0,body:0,lane:0,assignment:0,policy:0,pickups:true,session:0,prix:false,contenders:[]}
export const seed=9
export type Input={steer:number,boost:boolean,item?:boolean,itemPress?:boolean,boostPress?:boolean,cancel?:boolean,rear?:boolean}
export type Cue=PowerCue|'zip'|'stamp'|'land'|'boost'|'skid'|'bump'|'cone'|'finish'|'ready'|'end'|'assist'
export class Kart {
  s=0; prev=0; d:number; lateral:number
  steer=0; yaw=0; slip=0; speed=22; height=0; rise=0; spring=0; air=0
  active=true; draft=false; scrub=0; effect=-1; timer=0; held=false; ready=specialReady; cast=0
  stats=counters()
  driver:number; body:number; policy:number; bot:boolean; statsTune:ReturnType<typeof resolve>
  startLane=0; passLane=0; passUntil=0; followSince=0; recoverUntil=0; easeOff=0
  lastPlace=1
  get flying(){return this.effect===1 && !!(this.height || this.rise)}
  get braced(){return this.effect===2}
  get resistance(){return this.statsTune.resist}
  power=new Inventory()
  control:Input={steer:0,boost:false}
  id:number; priority:number; plan:number[]
  constructor(id:number,priority:number,plan:number[],driver:number,body:number,lane:number,policy:number,road:Road){
    this.id=id
    this.priority=priority
    this.plan=plan
    this.startLane=this.d=this.lateral=road.spawn[lane]
    this.driver=driver
    this.body=body
    this.policy=policy
    this.bot=id!==0
    this.statsTune=resolve(body)
  }
}

// Choose space at a projected meeting point. No change to the player's controls or contacts.
function traffic(k:Kart,game:Race,line:number){
  const {road,field,tick}=game
  const rivals=field.filter(o=>o!==k && o.active && road.connected(k,o) && o.s-k.s>-6 && o.s-k.s<12)
  const until=road.lines[game.judge.stage]-k.s
  const attack=until<58 || k.braced || k.flying || k.effect===0 && k.timer>0
  k.easeOff=0
  const close=rivals.filter(o=>Math.abs(o.s-k.s)<3.35)
  const launch=clamp((tick-32)/96,0,1)
  line=k.startLane*(1-launch)+line*launch
  if(road.separated(k.s) || road.separated(k.s+13) || road.jumps.some(([a])=>a-k.s>0 && a-k.s<38))return line
  if(!rivals.length){k.passUntil=0;return line}
  // Hold a flank once committed. Losing the gap cancels the move.
  const leader=rivals.filter(o=>o.s>k.s+.05 && Math.abs(o.d-k.d)<2.18).sort((a,b)=>a.s-b.s)[0]
  const space=(d:number)=>Math.abs(d)<=4.94 && !rivals.some(o=>o.s-k.s>-3.9 && o.s-k.s<7.1 &&
    Math.abs(o.d+clamp(o.slip*.24,-.7,.7)-d)<2.27 && !(o===leader && o.s>k.s+4.1)) &&
    !road.bags.some(([s,x])=>s>k.s && s<k.s+11 && Math.abs(x-d)<1.35)
  const gap=leader?leader.s-k.s:99
  let desired=line
  if(k.passUntil>tick && space(k.passLane)){
    desired=k.passLane
  }else{
    k.passUntil=0
    if(leader && gap<9.1){
      const options=[leader.d-2.84,leader.d+2.84].filter(d=>space(d) &&
        !close.some(o=>(o.d-k.d)*(o.d-d)<0))
      const cost=(d:number)=>Math.abs(d-line)*.5+Math.abs(d-k.d)*.8+Math.abs(d)*.12
      options.sort((a,b)=>cost(a)-cost(b))
      const closing=k.speed-leader.speed
      const ready=attack || gap<4.12 || closing>[.55,.94,.84,1.25][k.driver] || tick-k.followSince>46
      if(options.length && ready && (k.recoverUntil<tick || attack)){
        k.passLane=desired=options[0]
        k.passUntil=tick+(attack?30:48)
      }else if(gap>3.05){
        desired=leader.d
        if(gap<5.75 && !attack)k.easeOff=clamp(closing+(5.2-gap)*1.18,0,2.75)
      }else if(gap<3.05 && !attack) k.easeOff=1.45
    }else k.followSince=tick
  }
  // Never choose a line through someone already alongside, including a third kart.
  let lo=-5.23,hi=5.23
  for(const o of rivals){
    if(o.s-k.s>4.4 || o.s-k.s< -3.5 || k.flying && k.height>1.1)continue
    const width=attack?2.15:2.49
    const x=o.d+clamp(o.slip*.22,-.47,.47)
    if(k.d<o.d || k.d===o.d && k.id<o.id)hi=Math.min(hi,x-width)
    else lo=Math.max(lo,x+width)
  }
  if(lo>hi){
    if(!attack)k.easeOff=1.65
    return clamp((lo+hi)*.5,-5.2,5.2)
  }
  return clamp(desired,lo,hi)
}

function driveBot(k:Kart,game:Race) {
  const {field,tick,road}=game
  const {segment,bags}=road
  const s=k.s+(k.driver===3?19:14),turn=segment(s).turn,kind=k.policy
  const error=k.plan[Math.floor(s/85)]??0
  const exit=segment(s+22).turn
  const bend=turn || exit
  let target=(kind===1?-2:kind===2?1:3.6)+error
  if(s>88 && bend){
    const inside=kind===2?3.9:kind===1?1.7:2.6*Math.sin(s/28)
    // Enter wide, aim in at the apex and release toward the next bend.
    const apex=k.driver===2?3.7:k.driver===3?2.85:inside
    const line=!turn?-.9:!exit || turn*exit<0?apex*.4:apex
    target=Math.sign(bend)*line+error
  }
  if(k.driver===3)for(const [from,to,side] of road.slicks)
    if(s>from-12 && s<to && target*side>2.3)target=1.9*side
  if(k.driver===1 && !k.timer){
    for(const o of field)if(o!==k && o.active && road.connected(k,o) && o.s-k.s>6 && o.s-k.s<13 && Math.abs(o.d-k.d)<2.6){target=o.d;break}
  }
  for(const [a,b,x] of road.belts) if((kind===2 || k.driver===1) && s>a-18 && s<b+13) target=x+error*.45
  for(const [a,x] of road.jumps)if(s>a-55 && s<a+24)target=x+error*.25
  if(road.separated(s+38) || road.separated(s-9)){
    const wall=road.divider[2]
    const left=road.separated(k.s)?k.d<wall:kind===1
    target=left?wall<0?-4.6:-3.5:kind===2?wall+1.9:3.8
    if(!road.separated(s+12) && road.separated(k.s))target=wall+(left?-1.6:1.6)
  }
  for(const [at,d] of bags) if(at-s>-13 && at-s<12 && Math.abs(target-d)<1.3)
    target+=target<d?-1.8:1.8
  target=traffic(k,game,target)
  if(road.dusk)for(const [at,x,width] of road.jumps)
    if(k.s>at-40 && k.s<at)target=clamp(target,x-width*.55,x+width*.55)
  if(Math.abs(k.d)>5.25)target=Math.sign(k.d)*2.1
  k.control.steer=clamp((clamp(target,-5.3,5.3)-k.d-k.slip*.22)*.76,-1,1)
  k.control.boost=false
  if(tick<k.ready || k.power.freeze)return
  const waiting=tick-k.ready
  const stage=game.judge.stage,approach=road.lines[stage]-k.s
  if(k.driver===1){
    k.control.boost=!k.height && !k.rise && (k.draft || bags.some(([at,d])=>at-k.s>2 && at-k.s<14 && Math.abs(d-k.d)<1.65) ||
      field.some(a=>a!==k && a.active && a.s>k.s && a.s-k.s<8 && Math.abs(a.d-k.d)<2.1) ||
      waiting>=125 && approach>65 && Math.abs(k.steer)<.5)
    return
  }
  if(k.driver===2){
    k.control.boost=!!(k.power.hit || k.power.slip || k.power.drag || k.power.wave ||
      game.powers.shots.some(b=>b.life && b.target===k.id) ||
      field.some(a=>a!==k && a.active && (a.driver===3 && a.ready<=tick || a.power.swap && a.power.swapTarget===k.id ||
        waiting>=90 && (approach>55 || a.driver===3))))
    return
  }
  if(k.driver===3){
    const rival=freezeTarget(game,k)
    const farFromPrixFinish=game.laps && approach>260
    k.control.boost=!!rival && !rival.braced && !rival.power.bubble && (farFromPrixFinish || approach>95 && approach<235) &&
      rival.s-k.s>(farFromPrixFinish?9:stage===2?39:stage===1?18:7)
    return
  }
  k.control.boost=!k.power.coffee && (k.scrub>0 || Math.abs(k.steer)<.6 || waiting>=100)
}

export function raceTickLimit(length:number){
  const ticks=Math.ceil(length/.3)
  const moving=ticks+Math.ceil(ticks/(tune.immunity-8))*8+2
  // The one Skidney in a race can pause a kart once per recharge.
  return moving+Math.ceil(moving/(specialCooldown-freezeTicks))*freezeTicks
}
export class Race {
  get limit(){
    return raceTickLimit(this.road.length)
  }
  get sprint(){return this.setup.contenders.length>0}
  get laps(){return this.setup.prix}
  get fullField(){return this.laps || this.sprint}
  get lap(){return this.laps && this.player.s>=this.setup.road.length?2:1}
  usedItems=new Set<number>()
  iceClean=0;iceRun=0;serviceLane=false
  countdown=''
  standings:ReturnType<typeof podium>=[]
  angle?:number
  powers:Powers
  tick=0
  steeringTick=-1
  judge:Judge
  setup:Setup
  road:Road
  serial=0; seq=0
  history:Fact[]=[]
  facts:Fact[]=[]
  replay:{rules:string,grid:Omit<Setup,'road'>,road:string,commands:number[][]}
  passes=new Int16Array(16)
  log(outcome:Outcome,source:number,target=-1,item=0,effect='',duration=0,activation=0,signature=-1){
    const f={session:this.setup.session,seq:++this.seq,tick:this.tick,activation,source,target,item,signature,effect,duration,outcome}
    this.facts.push(f)
    this.history.push(f)
    if(this.history.length>96)this.history.shift()
  }
  field:Kart[]
  pairs=new Int32Array(16)
  events:{cue:Cue,id:number}[]=[]
  cutAt=0
  constructor(options:number|Partial<Setup>=seed){
    this.setup=Object.freeze({...fixed,...(typeof options==='number'?{seed:options}:options)})
    const {seed:courseSeed,driver,body,lane,assignment,policy,pickups}=this.setup
    const {road:track,...setup}=this.setup
    this.replay={rules,grid:setup,road:track.name,commands:[]}
    const road=this.road=this.laps?prixRoad(track):this.sprint?{...track,length:280,lines:[90,180,280],safe:(s:number)=>s>=228}:track
    this.judge=new Judge(road.lines)
    if(this.fullField)this.judge.stage=2
    this.powers=new Powers(courseSeed,pickups?road.rows:[])
    let n=courseSeed
    const rand=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)
    const grid=[0,1,2,3]
    for(let i=3;i>0;i--){
      const j=Math.floor(rand()*(i+1))
      ;[grid[i],grid[j]]=[grid[j],grid[i]]
    }
    const rest=(n:number)=>[0,1,2,3].filter(i=>i!==n)
    const bodies=rest(body)
    const perm=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]][assignment]
    const count=Math.ceil((road.length+80)/85)
    this.field=grid.map((priority,id)=>new Kart(id,priority,Array.from({length:count},()=>rand()*4-2),
      id?rest(driver)[id-1]:driver,id?bodies[perm[id-1]]:body,(id+lane)%4,id?(id-1+policy)%3+1:0,road))
    if(this.sprint)for(const k of this.field){
      k.active=this.setup.contenders.includes(k.driver)
      if(!this.setup.contenders.includes(driver)) k.bot=true
    }
  }
  get player(){ return this.field[0] }
  get result(){ return this.judge.result }
  get place(){ return this.result?.place??1+this.field.filter(k=>(k.active || this.judge.tickets[2].some(t=>t.id===k.id)) && k.s>this.player.s).length }

  private special(k:Kart){
    if(k.timer && !--k.timer){
      this.log('expired',k.id,-1,0,'Special',0,k.cast,k.driver)
      k.effect=-1
      this.events.push({cue:'end',id:k.id})
    }
    if(this.tick===k.ready){
      this.events.push({cue:'ready',id:k.id})
      this.log('ready',k.id,-1,0,roster[k.driver].boost,0,0,k.driver)
    }
    const edge=k.control.boostPress ?? (k.control.boost && !k.held)
    k.held=k.control.boost
    if(!edge || this.tick<k.ready || k.power.freeze || k.driver===1 && (k.height || k.rise) ||
      k.driver===3 && !freezeTarget(this,k))return
    k.effect=k.driver
    k.cast=++this.serial
    k.timer=roster[k.driver].ticks
    k.ready=this.tick+specialCooldown
    k.stats.casts++
    this.log('special',k.id,-1,0,roster[k.driver].boost,k.timer,k.cast,k.driver)
    if(k.effect===0){k.scrub=Math.floor(k.scrub*.35);k.power.hit=Math.floor(k.power.hit*.35)}
    if(k.braced)k.power.clearHarm()
    if(k.effect===1){
      k.air=this.road.point(k.s,k.d).y+this.road.ramp(k.s,k.d)+.04
      k.height=.04
      k.rise=6.65
    }
    this.events.push({cue:'boost',id:k.id})
  }

  private advance(k:Kart){
    const {s,d,control,statsTune:stats}=k
    const {surface,segment,point,bags,cones,rail,jumps,divider,separated}=this.road
    k.prev=s
    k.lateral=d
    const p=k.power
    if(p.freeze)return
    const mat=surface(s,d),turn=segment(s).turn
    const flying=k.flying,ice=!flying && (mat==='ice' || p.slip>0)
    const braking=(!control.steer || control.steer*k.slip<0) && !ice && !k.scrub && !k.height && !k.rise && k.spring<.1 && !p.hit && !p.drag && !p.wave && (mat==='steel'||mat==='belt')
    const slew=flying?.15:braking?.141:stats.slew,limit=flying?.65:braking?.625:.45
    k.steer+=clamp(control.steer-k.steer,-slew,slew)
    const target=k.steer*(flying?9.25:7.8)-clamp(turn*(flying?110:ice?440:292)/stats.grip,-6,6)
    k.slip+=clamp((target-k.slip)*(flying?.14:k.height?.009:ice?.026:braking?.167:.114),-limit,limit)
    k.slip=clamp(k.slip,-8,8)
    k.yaw+=(k.steer*.19+k.slip*.012-k.yaw)*.14
    const weight=shoveWeight(p.wave)
    k.d+=(k.slip+p.side*weight*.48)/60
    if(separated(s) || separated(s+k.speed/60+Math.max(0,p.push)*weight/60)){
      const wall=divider[2],side=d<wall?-1:1
      if((k.d-wall)*side<1){k.d=wall+side;k.slip=side*Math.min(1.5,Math.abs(k.slip)*.22);k.scrub=18}
    }
    if(Math.abs(k.d)>rail){
      if(!k.scrub) this.events.push({cue:'skid',id:k.id})
      k.d=Math.sign(k.d)*rail
      k.slip=-k.slip*.22
      k.scrub=22
    }
    const thrust=k.effect===0?4.6:0
    const boosted=p.coffee || p.belt
    const turnGain=mat==='belt' && this.road.belts.length>1?0:clamp(turn*d*31,-2,1.86)
    const pace=stats.cruise-(k.bot?.15+k.easeOff:0)+turnGain-.52*Math.abs(k.steer)
      -(mat==='shoulder'?3.9:ice && !p.slip?1.75:0)+(mat==='belt'?2.35:0)
      +(k.draft?.58:0)+Math.max(boosted?6:0,thrust)-Math.max(k.scrub?4.6:0,p.hit?4:0,p.drag?tune.dragCost:0)
    const accel=thrust || boosted?.32:stats.accel
    k.speed+=clamp(pace-k.speed,-.24,accel)
    k.speed=clamp(Math.round(k.speed*1e6/60),300000,433333)*60/1e6
    const metres=this.road.metres(s,d)
    const delta=clamp(Math.round(k.speed*1e6/60/metres),300000,433333)+
      clamp(Math.round(p.push*weight*1e6/60/metres),-175000,175000)
    k.s=(Math.round(s*1e6)+delta)/1e6
    if(this.road.safe(k.s)) p.clearHarm()
    if(k.scrub) k.scrub--
    for(const [at,side] of bags) if(s<at && k.s>=at && Math.abs(k.d-side)<1.34 && !flying){
      k.scrub=Math.round(43*stats.penalty)
      this.log('hazard',-1,k.id,0,'Soft bag',k.scrub)
      this.events.push({cue:'bump',id:k.id})
    }
    if(s<65) for(const [at,side] of cones) if(s<at && k.s>=at && Math.abs(k.d-side)<1.24)
      this.events.push({cue:'cone',id:k.id})
    for(const [takeoff,x,radius] of jumps)if(!flying && s<takeoff && k.s>=takeoff && Math.abs(k.d-x)<=radius) {
      k.air=point(s,d).y+this.road.ramp(takeoff,x)
      k.rise=6.4
    }
    if(k.rise || k.height){
      k.air+=(k.rise-9.81/120)/60
      k.rise-=9.81/60
      k.height=Math.max(0,k.air-point(k.s,k.d).y)
      if(!k.height){
        k.rise=0
        k.spring=1
        if(Math.abs(k.slip)>3.4) k.scrub=32
        this.events.push({cue:'land',id:k.id})
      }
    }
    k.spring*=.9
  }

  step(input:Input){
    this.events.length=this.facts.length=0
    if(this.result) return
    const {field,tick,judge,road}=this
    const {lines,rail}=road
    const steer=Math.round(clamp(input.steer,-1,1)*1024)/1024
    if(steer!==this.player.control.steer)this.steeringTick=tick+1
    if(!this.player.bot)this.player.control={...input,steer}
    const c=this.player.control
    const flags=+c.boost | (Number(!!c.item)<<1) | (Number(!!(c.itemPress ?? (c.item && !this.player.power.held)))<<2) |
      (Number(!!(c.boostPress ?? (c.boost && !this.player.held)))<<3) | (Number(!!c.cancel)<<4) | (Number(!!c.rear)<<5)
    if(!this.player.bot)Object.assign(c,{item:!!c.item,itemPress:!!(flags&4),boostPress:!!(flags&8),cancel:!!c.cancel,rear:!!c.rear})
    const last=this.replay.commands.at(-1)
    if(tick<=this.limit && (!last || last[1]!==c.steer || last[2]!==flags))this.replay.commands.push([tick,c.steer,flags])
    for(const k of field) if(k.active){
      if(k.bot && tick%6===0) driveBot(k,this)
      k.power.tick()
      this.special(k)
      k.draft=false
      for(const other of field) if(other.active && other.s-k.s>2.7 && other.s-k.s<11 && Math.abs(other.d-k.d)<1.1 && road.connected(k,other)) k.draft=true
    }
    // Tick order: sample controls, age statuses, defend before attacks, then move.
    // Cleanse at the boundary before contact, swept pickups and line decisions.
    for(const k of field) if(k.active && defensive(k.power.slot)) this.powers.activate(this,k)
    for(const k of field)if(k.active && k.effect===3 && k.timer===freezeTicks)this.powers.freezeRival(this,k)
    for(const k of field) if(k.active && !defensive(k.power.slot)) this.powers.activate(this,k)
    this.powers.resolveSwaps(this)
    this.powers.rideStrips(this)
    let scoring=false
    for(const k of field) if(k.active){
      this.advance(k)
      if(k.s>=lines[judge.stage]-10) scoring=true
    }
    for(const a of field) if(a.active) for(const b of field){
      if(!b.active || a.id>=b.id || !road.connected(a,b)) continue
      const pair=a.id*4+b.id,ds=b.s-a.s,dd=b.d-a.d,gap=Math.abs(dd)
      if(Math.abs(ds)>2.96 || gap>2.18 || Math.abs(a.height-b.height)>1.1){
        this.pairs[pair]=0
        continue
      }
      if(Math.abs(ds)>2.65 || gap>=1.92) continue
      const side=dd<0?-1:1
      const shift=Math.min(.26,1.92-gap)
      const left=side>0?a:b,right=side>0?b:a
      if(left.power.freeze && right.power.freeze)continue
      const push=left.power.freeze?0:right.power.freeze?Math.min(shift,left.d+rail):
        clamp(shift/2,shift-(rail-right.d),left.d+rail)
      left.d-=push
      if(!right.power.freeze)right.d+=Math.min(shift-push,rail-right.d)
      const closing=(left.slip-right.slip)*gap/1.92+((a.power.freeze?0:a.speed)-(b.power.freeze?0:b.speed))*ds/2.65
      if(!this.pairs[pair] && closing>.12){
        const kick=clamp(closing*.5,1.6,3.6)
        if(!left.power.freeze)left.slip=Math.max(-8,left.slip-kick*left.resistance*right.statsTune.force)
        if(!right.power.freeze)right.slip=Math.min(8,right.slip+kick*right.resistance*left.statsTune.force)
        this.pairs[pair]=1
        for(const hit of [a,b]){hit.recoverUntil=this.tick+25;hit.passUntil=0}
        a.stats.contacts++
        b.stats.contacts++
        this.log('contact',a.id,b.id,0,'Bump')
        this.events.push({cue:'bump',id:a.id})
      }
    }
    this.powers.collide(this)
    let approaching:{kart:Kart,fraction:number}[]|undefined
    for(const k of field)if(k.active){
      const row=this.powers.rows[k.power.cluster]
      if(row && k.s>=row[0]){
        const fraction=k.prev>=row[0]?0:(row[0]-k.prev)/(k.s-k.prev)
        ;(approaching??=[]).push({kart:k,fraction})
      }
    }
    if(approaching)for(const {kart:k} of approaching.sort((a,b)=>a.fraction-b.fraction || a.kart.priority-b.kart.priority)){
      if(this.powers.collect(k,field,tick,road)){
        this.log('picked up',k.id,-1,k.power.slot)
        k.stats.pickups++
        this.events.push({cue:'pickup',id:k.id})
      }
    }
    for(const k of field) if(k.active){
      if(tick>60)for(const a of field) if(a.active && a!==k){
        const i=k.id*4+a.id
        if(k.s<a.s-.18)this.passes[i]=1
        else if(this.passes[i] && k.s>a.s && ++this.passes[i]===16){
          this.log('passed',k.id,a.id)
          this.passes[i]=0
          k.stats.passes++
        }else if(k.s<=a.s && this.passes[i])this.passes[i]=1
      }
    }
    if(this.player.active){
      const k=this.player
      if(!k.power.freeze && road.surface(k.s,k.d)==='ice' && !k.scrub && !k.height)this.iceClean=Math.max(this.iceClean,++this.iceRun)
      else this.iceRun=0
      if(road.name==='Last Connection' && road.separated(k.s) && k.d<road.divider[2])this.serviceLane=true
      for(const e of this.facts)if(!e.source && e.outcome==='fired' && e.effect===items[e.item])this.usedItems.add(e.item)
    }
    if(this.player.active && this.place===4 && tick>300)this.player.lastPlace=4
    this.tick++
    if(!scoring) return
    if(this.fullField){
      const stamps=judge.tickets[2]
      for(const stamp of crossings(field.filter(k=>k.active).map(k=>({id:k.id,from:Math.round(k.prev*1e6),
        to:Math.round(k.s*1e6),marker:0,priority:k.priority})),road.length*1e6,tick,false)){
        stamps.push(stamp)
        field[stamp.id].active=false
        this.powers.remove(stamp.id)
        this.events.push({cue:'stamp',id:stamp.id})
      }
      if(field.some(k=>k.active))return
      this.standings=podium(stamps)
      const [winner,runner]=this.standings
      const me=this.standings.find(row=>!row.id)??winner
      const shared=this.standings.some(row=>row!==me && row.place===me.place)
      for(const row of this.standings){
        if(row.place===1)field[row.id].active=true
        else judge.packed.push(row.id)
      }
      judge.stage=3
      this.cutAt=this.tick
      judge.result=Object.freeze({place:me.place,time:me.time,by:winner.id,shared,
        margin:shared?0:Math.abs(me.time-(me===winner?runner:winner).time)})
      this.events.push({cue:'finish',id:0})
      return
    }
    const stage=judge.stage,stamps=judge.tickets[stage],count=stamps.length
    const out=judge.resolve(field.filter(k=>k.active).map(k=>({id:k.id,from:Math.round(k.prev*1e6),
      to:Math.round(k.s*1e6),marker:99,priority:k.priority})),tick)
    for(let i=count;i<stamps.length;i++) this.events.push({cue:'stamp',id:stamps[i].id})
    if(out!==undefined){
      this.cutAt=this.tick
      if(out>=0) {
        this.log('packed',stamps.at(-1)!.id,out,0,stage===2?'Plane':'Gate '+(stage+1))
        field[out].active=false
        field[out].power=new Inventory()
        this.powers.remove(out)
        this.events.push({cue:'zip',id:out})
      }
      if(this.result){
        if(judge.stage===3)this.standings=eliminationOrder(this)
        this.events.push({cue:'finish',id:0})
      }
    }
  }
}

function eliminationOrder(r:Race){
  const order=podium(r.judge.tickets[2])
  for(const [i,id] of r.judge.packed.entries()){
    const last=r.judge.tickets[i].at(-1)!
    const place=4-i
    order.push({id,place,points:pointsByPlace[place],time:(last.tick+last.num/last.den)/60})
  }
  return order.sort((a,b)=>a.place-b.place)
}

// Copy the mutable physics while retaining the course functions and item methods.
export function cloneRace(r:Race){
  const copy=new Race(r.setup)
  const {road,setup,...data}=r
  const snapshot=structuredClone(data)
  Object.assign(copy,snapshot,{judge:Object.assign(copy.judge,snapshot.judge),powers:Object.assign(copy.powers,snapshot.powers),
    field:copy.field.map((k,i)=>Object.assign(k,snapshot.field[i],{power:Object.assign(k.power,snapshot.field[i].power)}))})
  return copy
}

// Advancing the survivors cannot move the result camera.
export function settleField(r:Race){
  if(!r.result || r.standings.length)return r.standings
  const copy=cloneRace(r)
  copy.judge.result=undefined
  while(!copy.result && copy.tick<copy.limit)copy.step({steer:0,boost:false})
  if(!copy.result)throw Error('Unsettled race')
  return r.standings=copy.standings
}
export function replay(setup:Partial<Setup>,commands:number[][],ticks:number){
  const r=new Race(setup)
  if(!Number.isInteger(ticks)||ticks<0||ticks>r.limit||commands.length>ticks)throw Error('Invalid replay length')
  let index=0,steer=0,flags=0
  for(let i=0;i<ticks;i++){
    if(r.result)throw Error('Input after finish')
    if(commands[index]?.[0]===i){
      const row=commands[index++]
      steer=row[1];flags=row[2]
      if(row.length!==3||!Number.isInteger(steer*1024)||Math.abs(steer)>1||!Number.isInteger(flags)||flags<0||flags>63)throw Error('Invalid input')
    }
    r.step({steer,boost:!!(flags&1),item:!!(flags&2),itemPress:!!(flags&4),boostPress:!!(flags&8),cancel:!!(flags&16),rear:!!(flags&32)})
  }
  if(index!==commands.length || JSON.stringify(commands)!==JSON.stringify(r.replay.commands))throw Error('Invalid command order')
  return r
}

// The caller handles interruptions before requesting steps. Never carry stale time across a pause.
export class Clock {
  bank=0
  advance(ms:number,step:()=>void){
    if(ms>250 || ms<0){ this.bank=0; return false }
    this.bank+=ms*.06
    while(this.bank>=1-1e-9){ this.bank=Math.max(0,this.bank-1); step() }
    return true
  }
}
