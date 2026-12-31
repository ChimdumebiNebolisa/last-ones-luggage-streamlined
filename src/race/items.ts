import { clamp, mix, standard, standardRows } from './course.ts'
import { freezeTicks } from './drivers.ts'
import type { Kart, Race } from './sim.ts'

export const items=['','Espresso Express','Bubble Trouble','Baggage Barrage','Slippery Business','Personal Space','Heavy Trunk',
  'Conveyor Belt','Emergency Exit','Security Check','Car Swap']
export function defensive(item:number){
  return item===2
}
export const clusters=standardRows
export const tune={coffee:84,bubble:300,immunity:75,slip:42,drag:90,hit:28,trap:260,range:29,
  radius:5,wave:30,pulse:20,push:10.5,shotSpeed:37,shotLife:138,homing:3.4,dragCost:2.8,
  stripLength:14,stripLife:120,stripLead:1.6,stripWidth:2.9,stripBoost:12,pickupRespawn:90,pickupPop:12,
  exitDistance:3.3,barrierLife:180,barrierHit:26,swap:30,swapRange:18}
export function shoveWeight(wave:number){
  return Math.min(1,wave/22)
}
export const weights=[
  [14,23,0,21,10,0,11,7,14,0],
  [13,13,12,8,9,11,8,8,9,9],
  [22,9,19,0,9,16,11,9,0,5]
]
export const protectedAt=standard.safe
export type PowerCue='pickup'|'coffee'|'bubble'|'launch'|'spill'|'pulse'|'trunk'|'hit'|'pop'
const cues:PowerCue[]=['pickup','coffee','bubble','launch','spill','pulse','trunk','coffee','launch','spill','launch']
export class Inventory {
  slot=0; last=0; cluster=0; held=false; next=0
  coffee=0; bubble=0; hit=0; slip=0; drag=0; immunity=0; pulse=0; pop=0
  source=-1; heavySource=-1; attack=0; assisted=false; wave=0; push=0; side=0
  belt=0; flash=0; swap=0; swapTarget=-1; swapId=0; freeze=0
  clearHarm(){
    this.wave=this.push=this.side=0
    this.assisted=false
    this.hit=this.slip=this.drag=0
  }
  tick(){
    if(this.freeze)this.freeze--
    if(this.belt)this.belt--
    if(this.flash)this.flash--
    if(this.wave && !--this.wave){this.push=this.side=0;this.assisted=false}
    if(this.coffee) this.coffee--
    if(this.bubble) this.bubble--
    if(this.immunity) this.immunity--
    if(this.hit) this.hit--
    if(this.drag) this.drag--
    if(this.slip) this.slip--
    if(this.pulse) this.pulse--
    if(this.pop) this.pop--
  }
}

export function choose(rank:number,count:number,gap:number,previous:number,random:number){
  const row=weights[rank===1?0:rank===count?2:1]
  let total=0
  const chances=row.map((chance,i)=>{
    if(i+1===previous) chance*=.27
    if(!i) chance*=1+clamp(gap-10,0,30)/50
    if((i===2 || i===5 || i===9) && count===1) chance=0
    return total+=chance
  })
  return 1+chances.findIndex(v=>v>total*random)
}

type ObjectState={life:number,s:number,d:number,owner:number,target:number,activation:number}
function pool(){
  return Array.from({length:4},():ObjectState=>({life:0,s:0,d:0,owner:0,target:0,activation:0}))
}
function clearRoad(r:Race,x:number,y:number){
  const lo=Math.min(x,y),hi=Math.max(x,y),road=r.road
  return !(r.laps && lo<r.setup.road.length && hi>=r.setup.road.length) && (r.fullField || !road.lines.some(s=>lo<s && hi>=s)) && !road.safe(lo) && !road.safe(hi)
    && (!road.divider[1] || !road.separated(lo) && !road.separated(hi))
}
function swapRoad(r:Race,k:Kart,a:Kart){
  return clearRoad(r,k.s,a.s) && [k,a].every(o=>!o.height && !o.rise && Math.abs(o.d)<r.road.rail-.03 &&
    !r.road.ramp(o.s,o.d) && !r.field.some(b=>b.active && b!==a && b!==k && Math.abs(b.s-o.s)<2.7 && Math.abs(b.d-o.d)<1.92))
}
function exitLane(r:Race,k:Kart){
  const side=Math.sign(k.control.steer) || (k.d>0?-1:1)
  const d=k.d+side*tune.exitDistance
  if(k.height || k.rise || Math.abs(d)>r.road.rail || !r.road.connected(k,{s:k.s,d}) ||
    r.road.separated(k.s) && Math.abs(d-r.road.divider[2])<1 ||
    r.field.some(o=>o!==k && o.active && Math.abs(o.s-k.s)<3 && (o.d-k.d)*side>0 && (o.d-k.d)*side<5.3))return
  return d
}
export function freezeTarget(game:Race,k:Kart){
  let next:Kart|undefined,behind:Kart|undefined
  for(const a of game.field)if(a.active && a!==k){
    if(a.s>k.s || a.s===k.s && a.priority<k.priority){
      if(!next || a.s<next.s || a.s===next.s && a.priority<next.priority)next=a
    }else if(!behind || a.s>behind.s || a.s===behind.s && a.priority<behind.priority)behind=a
  }
  return next??behind
}
export function aim(game:Race,k:Kart){
  const item=k.power.slot
  const victims:Kart[]=[]
  let reason='',ahead=false,behind=false,near=false,guard=false
  const road=game.road
  if([3,4,5,6,9,10].includes(item) && (road.safe(k.s) || item===4 && road.safe(k.s-2.7))) reason='Attacks off'
  let blockedSwap=false
  for(const a of game.field){
    if(!a.active || a===k || !road.connected(k,a)) continue
    const x=a.s-k.s,y=a.d-k.d
    if(x>0)ahead=true
    if(x<0 && x>-17 && Math.abs(y)<2.7)behind=true
    const close=x*x+y*y<tune.radius**2 && Math.abs(a.height-k.height)<1.1
    near ||= close
    if(item===5?close:x>0 && x<=(item===10?tune.swapRange:tune.range)){
      if(road.safe(a.s) || a.power.immunity){guard=true;continue}
      if(item===10 && !swapRoad(game,k,a)){blockedSwap=true;continue}
      victims.push(a)
    }
  }
  if([3,6,10].includes(item)) victims.sort((a,b)=>a.s-b.s || a.id-b.id)
  if(!reason && !victims.length && [3,5,6,10].includes(item))
    reason=guard?'Target guarded':blockedSwap?'Swap needs clear track':item!==5 && !ahead?'No one ahead':'Get closer'
  if(item===8 && exitLane(game,k)===undefined)reason='Lane blocked'
  if(item===9 && (!clearRoad(game,k.s-4,k.s) || road.separated(k.s)))reason='No room'
  return {reason,victims,behind,near}
}
export class Powers {
  shots=pool()
  traps=pool()
  strips=pool()
  barriers=pool()
  private streams:number[]
  private takenAt:number[][]=[]
  rows:number[][]
  constructor(seed:number,rows=clusters){
    this.rows=rows
    this.streams=[1,2,3,4].map(i=>Math.imul(seed+1,0x9e3779b1)^Math.imul(i,0x51ed270b))
  }
  pickupAge(row:number,box:number,tick:number){
    return tick-(this.takenAt[row]?.[box]??-Infinity)
  }
  collect(k:Kart,field:Kart[],tick:number,road=standard){
    const p=k.power,row=p.cluster,c=this.rows[row]
    if(!c || k.s<c[0]) return false
    p.cluster++
    if(p.slot || k.prev>=c[0] || k.height>1.2) return false
    const d=mix(k.lateral,k.d,(c[0]-k.prev)/(k.s-k.prev))
    let box=-1,distance=Infinity
    for(let i=1;i<c.length;i++){
      if(road.separated(c[0]) && (d<road.divider[2])!==(c[i]<road.divider[2]))continue
      const gap=Math.abs(c[i]-d)
      if(gap<distance){distance=gap;box=i-1}
    }
    if(distance>1.38 || this.pickupAge(row,box,tick)<tune.pickupRespawn)return false
    const taken=this.takenAt[row]??=[]
    taken[box]=tick
    this.grant(k,field,tick)
    return true
  }
  private grant(k:Kart,field:Kart[],tick:number){
    const p=k.power
    let rank=1,count=0,lead=k.s
    for(const a of field) if(a.active){
      count++
      if(a.s>k.s || a.s===k.s && a.priority<k.priority) rank++
      lead=Math.max(lead,a.s)
    }
    const rand=this.streams[k.id]=(Math.imul(this.streams[k.id],1664525)+1013904223)>>>0
    p.slot=p.last=choose(rank,count,lead-k.s,p.last,rand/4294967296)
    p.next=tick+18+rand%32
  }
  private counter(game:Race,k:Kart,source:Kart,id:number,item:number,signature=-1){
    const p=k.power
    if(k.braced){
      game.log('resisted',source.id,k.id,item,'Invulnerable',0,id,signature)
      return true
    }
    if(!p.bubble)return false
    p.bubble=0
    p.pop=18
    game.log('shielded',source.id,k.id,item,'Blocked',18,id,signature)
    k.stats.blocks++
    game.events.push({cue:'pop',id:k.id})
    return true
  }
  freezeRival(game:Race,k:Kart){
    const target=freezeTarget(game,k)
    if(!target || this.counter(game,target,k,k.cast,0,3))return
    target.power.freeze=freezeTicks
    target.slip=0
    k.stats.hits++;target.stats.taken++;k.stats.opponents|=1<<target.id
    game.log('hit',k.id,target.id,0,'Frozen',freezeTicks,k.cast,3)
    game.events.push({cue:'hit',id:target.id})
  }
  private impact(game:Race,k:Kart,type:number,source:Kart,id:number){
    const p=k.power
    const log=(outcome:'assisted'|'hit'|'resisted',effect:string,n=0)=>game.log(outcome,source.id,k.id,type,effect,n,id)
    if(!k.active || !source.active || p.immunity || type===5 && p.wave || game.road.safe(k.s) || game.road.safe(source.s) || !game.road.connected(source,k)){
      log('resisted','Guarded')
      return
    }
    if(!k.braced)p.immunity=tune.immunity
    if(this.counter(game,k,source,id,type))return
    let n=0,help=false
    if(type===3)n=p.hit=Math.round(tune.hit*k.statsTune.penalty)
    if(type===4)n=p.slip=Math.round(tune.slip*k.statsTune.penalty)
    if(type===6){n=p.drag=Math.round(tune.drag*k.statsTune.penalty);p.heavySource=source.id}
    if(type===9)n=p.hit=tune.barrierHit
    if(type===5){
      const x=k.s-source.s,y=k.d-source.d,r=Math.hypot(x,y)
      const dx=Math.abs(x)<.25?0:x,dy=y || (dx?0:Math.sign(k.priority-source.priority))
      const raw=source.statsTune.force*k.resistance
      const force=(raw<=1?raw:1+.11*(1-Math.exp(-(raw-1)*5)))*clamp((tune.radius-r)/2,0,1)/Math.hypot(dx,dy)
      const push=clamp(dx*force*tune.push,-tune.push,tune.push)
      n=p.wave=tune.wave
      p.push=push
      p.side=clamp(dy*force*7.2,-8,8)
      help=push>0
    }
    if(type===10){
      const {s,d}=k
      k.s=k.prev=source.s;k.d=k.lateral=source.d
      source.s=source.prev=s;source.d=source.lateral=d
      for(const o of [k,source]){
        o.power.flash=25
        o.power.immunity=tune.immunity
        while(this.rows[o.power.cluster]?.[0]<=o.s)o.power.cluster++
        for(const b of game.field){
          game.passes[o.id*4+b.id]=game.passes[b.id*4+o.id]=0
          game.pairs[o.id*4+b.id]=game.pairs[b.id*4+o.id]=0
        }
      }
      source.stats.hits++;k.stats.taken++;source.stats.opponents|=1<<k.id
      log('hit','Positions swapped')
      game.events.push({cue:'hit',id:k.id})
      return true
    }
    p.source=source.id
    p.attack=type
    p.assisted=help
    if(help){
      source.stats.helps++
      source.stats.assisted|=1<<k.id
    }else{
      k.stats.taken++
      if(type===3)k.stats.bagsHit++
      source.stats.hits++
      source.stats.opponents|=1<<k.id
    }
    log(help?'assisted':'hit',help?'Helped':['','','','Bag','Slick','Pushed','Heavy','','','Barrier'][type],n)
    game.events.push({cue:help?'assist':'hit',id:k.id})
  }
  activate(game:Race,k:Kart){
    const p=k.power,item=p.slot,bot=k.bot
    const down=!!k.control.item,edge=k.control.itemPress ?? (down && !p.held)
    p.held=down
    if(p.swap || p.freeze || !item || item>=items.length || (bot?game.tick<p.next:!edge || k.control.cancel)) return
    const {reason,victims,behind,near}=aim(game,k)
    const ahead=victims[0]
    if(bot){
      p.next=game.tick+12+k.policy*4
      if(item===1 && !k.scrub && (k.timer || Math.abs(k.steer)>.34)) return
      if(item===2 && !near && !this.shots.some(b=>b.life && b.target===k.id) &&
        !game.field.some(o=>o.active && o.power.swap && o.power.swapTarget===k.id) &&
        !this.traps.some(b=>b.life && b.owner!==k.id && b.s>k.s && b.s<k.s+14)) return
      if(item===10 && (!ahead || ahead.power.bubble || ahead.braced))return
      if(item===9 && !behind || item===4 && !behind || item===5 && !victims.some(a=>a.s<=k.s+.25)) return
    }
    if(reason){
      if(!bot){
        p.slot=0
        k.stats.refused++
        game.log('rejected',k.id,-1,item,'Discarded: '+reason)
      }
      return
    }
    const id=++game.serial
    if(item===1)p.coffee=tune.coffee+(k.timer && !k.effect?18:0)
    game.log('fired',k.id,[3,6,10].includes(item)?ahead.id:-1,item,items[item],
      [0,p.coffee,tune.bubble,tune.shotLife,tune.trap,tune.pulse,tune.drag,tune.stripLife,0,tune.barrierLife,tune.swap][item],id)
    k.stats.used++
    if(item===7)Object.assign(this.strips[k.id],{s:k.s+tune.stripLead,d:k.d,life:tune.stripLife,owner:k.id,activation:id})
    if(item===8){k.d=k.lateral=exitLane(game,k)!;p.flash=12}
    if(item===9)Object.assign(this.barriers[k.id],{s:k.s-4,d:clamp(-k.d,-3,3),life:tune.barrierLife,owner:k.id,activation:id})
    if(item===10){p.swap=tune.swap;p.swapTarget=ahead.id;p.swapId=id;game.events.push({cue:cues[item],id:k.id});return}
    if(item===2) p.bubble=tune.bubble
    if(item===3 || item===6){
      if(item===6) this.impact(game,ahead,item,k,id)
      else Object.assign(this.shots[k.id],{s:k.s,d:k.d,owner:k.id,target:ahead.id,life:tune.shotLife,activation:id})
    }
    if(item===4) Object.assign(this.traps[k.id],{s:k.s-2.7,d:k.d,owner:k.id,life:tune.trap,activation:id})
    if(item===5){
      p.pulse=tune.pulse
      for(const a of victims)this.impact(game,a,item,k,id)
    }
    p.slot=0
    game.events.push({cue:cues[item],id:k.id})
  }
  resolveSwaps(game:Race){
    let moved=0
    for(const k of game.field){
      const p=k.power
      if(!k.active || !p.swap || --p.swap)continue
      const a=game.field[p.swapTarget],id=p.swapId
      p.swapTarget=-1
      p.slot=0
      const pair=(1<<k.id)|(1<<a.id)
      if((moved&pair) || p.freeze || a.power.freeze || !a.active || a.s<=k.s || a.s-k.s>tune.swapRange || !game.road.connected(k,a) || !swapRoad(game,k,a)){
        game.log('missed',k.id,a.id,10,'Swap lost',0,id)
        continue
      }
      if(this.impact(game,a,10,k,id))moved|=pair
    }
  }
  rideStrips(game:Race){
    for(const b of this.strips)if(b.life){
      b.life--
      for(const k of game.field)if(k.active && !k.power.freeze && k.s>=b.s && k.s<b.s+tune.stripLength &&
        Math.abs(k.d-b.d)<tune.stripWidth/2 && !k.height && !k.rise && game.road.connected(k,b))k.power.belt=tune.stripBoost
    }
  }
  collide(game:Race){
    for(const b of this.barriers)if(b.life){
      b.life--
      for(const k of game.field)if(k.active && k.id!==b.owner && k.prev<b.s && k.s>=b.s && Math.abs(k.d-b.d)>2 && !k.height)
        this.impact(game,k,9,game.field[b.owner],b.activation)
    }
    for(const b of this.shots) if(b.life){
      b.life--
      const a=game.field[b.target],owner=game.field[b.owner]
      const prev=b.s
      b.s+=tune.shotSpeed/60
      if(!a.active || !owner.active || game.road.safe(b.s) || game.road.safe(a.s) || game.road.safe(owner.s) || !game.road.connected(owner,a))b.life=0
      b.d+=clamp(a.d-b.d,-tune.homing/60,tune.homing/60)
      if(b.life && b.s>=a.s && prev<=a.prev){
        b.life=0
        if(Math.abs(b.d-a.d)<1.23 && a.height<1.3){
          this.impact(game,a,3,owner,b.activation)
          continue
        }
      }
      if(!b.life)game.log('missed',b.owner,a.id,3,'Miss',0,b.activation)
    }
    for(const b of this.traps) if(b.life){
      b.life--
      const owner=game.field[b.owner]
      if(!owner.active || game.road.safe(owner.s) || game.road.safe(b.s)) b.life=0
      if(!b.life)game.log('expired',b.owner,-1,4,'Slick cleared',0,b.activation)
      else for(const a of game.field) if(a.active && a.id!==b.owner && a.prev<b.s && a.s>=b.s &&
        Math.abs(b.d-a.d)<1.62 && a.height<.3) this.impact(game,a,4,owner,b.activation)
    }
  }
  remove(id:number){
    for(const b of this.shots) if(b.owner===id || b.target===id) b.life=0
    for(const pool of [this.traps,this.barriers,this.strips])for(const b of pool)if(b.owner===id)b.life=0
  }
}
