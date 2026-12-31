import { Race,cloneRace,roster,type Input } from './sim.ts'
import { items,tune } from './items.ts'
import { specialReady,specialCooldown } from './drivers.ts'

export const lessons=[
  ['Ground Handling','Steer right onto the green belt. The buggy accelerates for you.'],
  ['Baggage Claim','Collect a case, then tap Item once to use it. Extra cases are skipped while you hold one.'],
  ['Personal Boundaries','Use Personal Space between two buggies. See who gets helped.'],
  ['Employee Benefits','Wait for Special, press once, then press again after 15 seconds.'],
  ['Final Boarding','Survive both boarding gates, then use your own Special in the final duel.'],
  ['Check Your Mirrors','Hold Rear to see the bag coming. Use Item to block it.']
]
type Card=[name:string,description:string,stats:[label:string,value:string][]]
const seconds=(ticks:number)=>Number((ticks/60).toFixed(2))+' s'
const metres=(distance:number)=>distance+' m'
const descriptions=[
  'Get a burst of speed and recover faster from a crash or suitcase hit. Use it to get back up to speed after a hit or pull ahead out of a bend. A Heavy Trunk still weighs you down.',
  'Launch your kart into the air and steer over traffic, spills and loose bags. Time your hop to clear a chasing suitcase. You need to be on the ground to take off.',
  'You’re invulnerable to attacks from power-ups and specials for 4 seconds.',
  'Freeze the closest rival ahead in place for half a second. If you’re leading, freeze the closest rival behind instead. It works at any distance, even at gates. A bubble shield or Hugh’s active special can stop it.'
]
export const specialCards:Card[]=roster.map((r,i)=>[r.boost,descriptions[i],[
  [i===1?'Air control lasts up to':i===3?'Freeze duration':'Effect duration',seconds(r.ticks)],['First use after',seconds(specialReady)],['Cooldown',seconds(specialCooldown)]
]])
export const guide:Card[]=[
  [items[1],'Get a quick burst of speed. Use it coming out of a bend or to squeeze past a rival. If you’re already boosting, wait for it to wear off to get the most out of both.',[
    ['Boost duration',seconds(tune.coffee)],['During Priority Boarding',seconds(tune.coffee+18)]]],
  [items[2],'Put up a bubble that blocks one hit. Pop it when a suitcase is closing in or you’re about to cross a trap. It breaks on the first hit or fades on its own.',[
    ['Shield lasts up to',seconds(tune.bubble)]]],
  [items[3],'Send a chasing suitcase after the nearest available racer ahead. Fire when they’re close and have little room to dodge. They can steer clear, shield, or reach a protected gate.',[
    ['Target range',metres(tune.range)],['Suitcase stays in play up to',seconds(tune.shotLife)]]],
  [items[4],'Leave a slippery puddle behind you. Drop it in the lane of someone chasing you to make them slide. They can steer around it, hop over it, or shield.',[
    ['Spill lasts up to',seconds(tune.trap)],['Slide duration before recovery bonus',seconds(tune.slip)]]],
  [items[5],'Send out a shockwave that shoves nearby racers away. Anyone ahead gets a kick forward, and anyone behind gets pushed back. Use it right after a pass to protect your lead. A shield blocks the shove.',[
    ['Range',metres(tune.radius)],['Shove duration',seconds(tune.wave)]]],
  [items[6],'Drop a heavy trunk onto the nearest available racer ahead to slow them down. Use it when you’re close enough to pass while they’re weighed down. A shield blocks it, and racers with better recovery shake it off sooner.',[
    ['Target range',metres(tune.range)],['Slowdown before recovery bonus',seconds(tune.drag)]]],
  [items[7],'Lay a speed belt just ahead of your wheels. Line it up on a clear stretch and stay on it for the full boost. Anyone behind you can ride it too, as long as their wheels are on the ground.',[
    ['Belt length',metres(tune.stripLength)],['Belt stays open for',seconds(tune.stripLife)]]],
  [items[8],'Dodge sideways into the next lane. Steer toward open space as you use it to dodge an attack or slip past a rival. Traffic, rails and jumps can stop the move.',[
    ['Sideways distance',metres(tune.exitDistance)]]],
  [items[9],'Drop a barrier behind you to slow racers on your tail. Use it when someone’s close enough to follow your line. They can steer through the gap or use a shield.',[
    ['Barrier stays up for',seconds(tune.barrierLife)],['Slowdown on impact',seconds(tune.barrierHit)]]],
  [items[10],'Trade track positions with the closest racer you can reach ahead. Use it to jump up a place when both cars have clear track. They can shield during the warning, and the swap can fall through near gates, jumps or traffic.',[
    ['Target range',metres(tune.swapRange)],['Warning before swap',seconds(tune.swap)]]],
  ...specialCards
]
function stage(s:number,driver=0){
  const r=new Race({driver})
  for(const k of r.field){
    k.bot=false
    k.s=k.prev=s-k.id*4
    k.d=k.lateral=0
    k.power.cluster=r.powers.rows.filter(row=>row[0]<=s).length
  }
  return r
}
export function lesson(i:number){
  const r=stage([466,56,111,35,350,135][i])
  const [k,a,b,c]=r.field
  if(i===0){
    r.judge.stage=1;c.active=false;k.d=k.lateral=2
    a.d=-4;b.d=-2
  }
  if(i===1){
    k.d=k.lateral=0
    for(const o of [a,b,c]){o.s-=17;o.d=4}
  }
  if(i===2){
    k.power.slot=5
    a.s=k.s+3.4;b.s=k.s-3.4;c.d=5
  }
  if(i===4){
    r.tick=900
    a.d=a.lateral=-4;b.d=b.lateral=4;c.s-=14
  }
  if(i===5){
    k.power.slot=2
    a.s=k.s-27;a.power.slot=3;a.control.item=true
    b.active=c.active=false
  }
  return r
}
function mirrorBlock(r:Race){
  const shot=r.history.find(e=>e.outcome==='fired' && e.item===3 && e.target===0)
  const shield=r.history.find(e=>e.outcome==='fired' && e.source===0 && e.item===2)
  return !!shot && !!shield && r.replay.commands.some(([t,,flags])=>t>=shot.tick && t<shield.tick && (flags&32)) &&
    r.history.some(e=>e.outcome==='shielded' && e.target===0 && e.activation===shot.activation && e.tick>=shield.tick)
}
export function learned(i:number,r:Race,mirror:boolean){
  const k=r.player,c=k.stats
  const commands=r.replay.commands
  const right=commands.findIndex(a=>a[1]>0)
  const release=commands.findIndex((a,n)=>n>right && a[1]===0)
  const exit=commands.some((a,n)=>n>release && a[1]<0)
  return [right>=0 && release>right && exit && r.road.surface(k.s,k.d)==='belt',c.pickups && c.used,c.helps && c.hits,c.casts>=2,r.judge.stage>=2 && c.casts>=1,mirror && mirrorBlock(r)][i]
}
export const pickupCount=items.length-1
export function demonstration(i:number,variant=0){
  const r=stage(i===6?88.5:i===2 && variant===2?304:135,Math.max(0,i-pickupCount))
  const [k,a,b,c]=r.field
  r.tick=300
  a.s=a.prev=k.s+(i===4?3.4:i===2 && variant!==2?9:7)
  b.s=b.prev=k.s-3.4;c.active=false
  r.powers.rows=[]
  if(i<pickupCount)k.power.slot=i+1
  if(i===4){
    a.d=a.lateral=-.7;b.d=b.lateral=.7
    if(variant)b.power.bubble=90
  }
  if(i===6){a.d=a.lateral=3;b.s=b.prev=k.s-5;b.d=b.lateral=0}
  if(i===7)k.control.steer=1
  if(i===8){b.s=b.prev=k.s-10;b.d=b.lateral=3.6}
  if(i===9){
    a.s=a.prev=k.s+12;a.d=a.lateral=-1.4
    k.d=k.lateral=1.4;b.active=false
    if(variant)a.power.slot=2
  }
  if(i===pickupCount){k.scrub=36;k.speed=18}
  if(i===pickupCount+1){
    a.s=a.prev=k.s+7
    a.speed=19;k.speed=23
    if(variant){
      b.s=b.prev=k.s-6;b.power.slot=3;b.control.item=true
    }else{
      b.active=false
      Object.assign(r.powers.traps[a.id],{owner:a.id,s:k.s+4,d:k.d,life:90,activation:1})
    }
  }
  if(i===pickupCount+3){
    a.s=a.prev=k.s+6;a.d=a.lateral=-1.4
    b.d=b.lateral=1.35
    if(variant)a.power.bubble=90
  }
  if(i===1 && !variant){a.s=a.prev=k.s-6;b.active=false;a.power.slot=3;a.control.item=true}
  if(i===2 && variant===1)a.control.steer=-1
  // Keep the complete field when the example reaches the first cut.
  if(i===2 && variant===2)c.active=true
  if(i===3)b.s=b.prev=k.s-4.4
  if(i===pickupCount+2){
    k.d=k.lateral=-1
    a.s=a.prev=k.s+7;a.d=a.lateral=.65
    b.s=b.prev=k.s-7;b.power.slot=6;b.control.item=true
  }
  return r
}
export function demoStep(r:Race){
  const edge=r.tick===300
  if(r.tick===312 && r.player.power.swap && r.field[1].power.slot===2)r.field[1].control.item=true
  r.step({steer:edge && r.player.power.slot===8?1:0,boost:edge&&!r.player.power.slot,item:edge&&!!r.player.power.slot})
}

export function demoOutcome(r:Race,entry:number,variant:number){
  const fired=r.history.find(f=>f.source===0 && (f.outcome==='fired' || f.outcome==='special'))
  if(!fired)return 'The move didn’t go off.'
  const results=r.history.filter(f=>f.activation===fired.activation)
  if(entry===pickupCount+3){
    const frozen=results.find(f=>f.signature===3 && f.outcome==='hit')
    if(frozen)return roster[r.field[frozen.target].driver].name+' froze in place for '+seconds(frozen.duration)+'.'
    if(results.some(f=>f.signature===3 && f.outcome==='shielded'))return 'The shield blocked Sleet Feet. The racer kept moving.'
    if(results.some(f=>f.signature===3 && f.outcome==='resisted'))return 'Hugh was invulnerable and kept moving.'
  }
  if(entry===4 && results.some(f=>f.outcome==='assisted')){
    return results.some(f=>f.outcome==='shielded')?'The racer ahead got a kick forward. The shield blocked the rear shove.':
      'The wave shoved the racer ahead forward and pushed the one behind back.'
  }
  if(r.history.some(f=>f.outcome==='shielded'))return entry===9?
    'The shield blocked Car Swap. Both racers kept their positions.':'One hit blocked. Shield spent.'
  if(entry===2 && results.some(f=>f.outcome==='missed'))return variant===2?'The gate protected the target.':'The driver dodged the suitcase.'
  const hit=results.find(f=>f.outcome==='hit')
  if(hit){
    if(entry===9)return 'Both racers traded track positions, including their lanes.'
    const effect=hit.item===3?'took a suitcase hit':hit.item===4?'lost grip on the spill':hit.item===6?'slowed under the trunk':'hit the barrier'
    return roster[r.field[hit.target].driver].name+' '+effect+'.'
  }
  if(entry===pickupCount+2 && r.history.some(f=>f.target===0 && f.effect==='Invulnerable'))return 'The trunk bounced off. Hugh kept moving.'
  return [
    'The coffee gave your kart a burst of speed.','The bubble is up and ready to block a hit.',
    'The suitcase is chasing the racer ahead.','The spill is waiting for a racer to cross it.',
    'The shockwave pushed nearby racers away.','The trunk weighed down the racer ahead.',
    'You entered at the start and got a boost along the belt.','You dodged into the open lane.',
    'The barrier is up. Drivers can still use the gap.','The swap fell through.',
    'Carrie shook off the slowdown and got back up to speed.',
    variant===1?'Crumbs took flight to dodge the chasing suitcase.':'Crumbs hopped over the spill.',
    'Hugh is invulnerable to attacks.','Skidney sent ice after a rival.'
  ][entry]
}

// Practice waits consume controls without advancing any race clocks.
export class Coach {
  index:number
  phase=0
  wait=''
  prompt=''
  done=false
  seen=0
  after=0
  private checkpoint?:{game:Race,wait:string,prompt:string,phase:number,seen:number}
  constructor(i:number){this.index=i}
  retry(){
    const c=this.checkpoint
    if(!c)return
    this.phase=c.phase;this.seen=c.seen;this.after=0;this.done=false
    this.stop(c.wait,c.prompt)
    return cloneRace(c.game)
  }
  stop(action:string,text:string){this.wait=action;this.prompt=text}
  update(r:Race,input:Input){
    const k=r.player,c=k.stats,i=this.index,t=r.tick
    if(this.done)return false
    if(this.after){
      r.step({steer:0,boost:false})
      if(!--this.after)this.done=true
      return true
    }
    if(!this.wait){
      if(i===0){
        if(!this.phase && t>=10)this.stop('right','Steer right toward the green belt.')
        if(this.phase===1 && k.d>=3.95)this.stop('release','Release steering to straighten up.')
        if(this.phase===2 && r.road.surface(k.s,k.d)==='belt')this.stop('left','Belt reached. Turn left to exit.')
      }
      if(i===1 && !this.phase && c.pickups)this.stop('item','Case collected! Tap Item once to use it.')
      if(i===2 && !this.phase)this.stop('item','Push both rivals. Watch the one ahead speed up.')
      if(i===2 && this.phase===1 && t>=52 && c.helps && c.hits){
        const [,a,b]=r.field
        a.s=a.prev=k.s-3.3;b.s=b.prev=k.s-3.6
        a.d=a.lateral=k.d-1.35;b.d=b.lateral=k.d+1.35
        k.power.slot=5
        a.power.immunity=b.power.immunity=0
        this.stop('item','Now both rivals are behind. Push them back.')
      }
      if(i===3 && t>=k.ready)this.stop('special',c.casts?'Use Special again.':'Special is ready. Accelerate.')
      if(i===4 && r.judge.stage===2 && !c.casts)this.stop('special','Two gates cleared! Use '+roster[k.driver].boost+' in the final duel.')
      if(i===5 && !this.phase && t>=35)this.stop('rear','Hold Rear to see the incoming suitcase.')
    }
    if(this.wait){
      const action=this.wait
      if(this.checkpoint?.phase!==this.phase && action!=='release'){
        this.checkpoint={game:cloneRace(r),wait:action,prompt:this.prompt,phase:this.phase,seen:this.seen}
      }
      if(action==='rear'){
        if(input.rear){
          this.seen=r.powers.shots.find(b=>b.life && b.target===0)?.activation??0
          if(this.seen){this.phase++;this.stop('item','Use Item to block that suitcase.')}
        }
        return false
      }
      const ok=action==='item'?input.itemPress:action==='special'?input.boostPress:
        action==='release'?!input.steer:action==='left'?input.steer<0:input.steer>0
      if(!ok)return false
      this.wait=''
      this.prompt=i===5?'Watch the shield stop the suitcase.':i===1?'Item spent. You can collect another now.':
        i===2 && !this.phase?'The rival ahead got a boost. The one behind slowed down.':
        i===3?'Release Special and watch it recharge.':''
      this.phase++
    }
    r.step({...input,steer:i===0?input.steer:0,itemPress:(i===1||i===2||i===5)&&this.phase>0&&!!input.itemPress,
      boostPress:(i===3||i===4)&&this.phase>0&&!!input.boostPress})
    if(i===0 && this.phase===1 && input.steer<=0 && k.d<3.95){
      Object.assign(r,this.retry())
      this.prompt='Keep holding right until you reach the belt.'
      return false
    }
    if(i===0 && this.phase===3 && learned(0,r,false) || i===1 && this.phase===1 && c.pickups && c.used>=1 ||
      i===2 && this.phase===2 && c.helps && r.facts.some(a=>a.outcome==='hit' && a.target===1 && r.facts.some(b=>b.target===2 && b.outcome==='hit' && b.activation===a.activation)) ||
      i===3 && c.casts===2 || i===4 && r.judge.stage===2 && c.casts===1 ||
      i===5 && r.facts.some(e=>e.activation===this.seen && e.target===0 && e.outcome==='shielded'))this.after=40
    return true
  }
}

// A separate lesson and instructor keep demonstrations out of the player's log.
export function rehearsal(i:number){
  const race=lesson(i),coach=new Coach(i)
  let hold=0,ticks=0,wait='',outro=0
  function step(){
    if(coach.done)return ++outro<60
    const a=coach.wait
    if(a!==wait){wait=a;hold=0}
    if(a && hold++<30)return true
    coach.update(race,{steer:a==='right'||i===0 && coach.phase===1 && !a?1:a==='left'?-1:0,
      boost:a==='special',boostPress:a==='special',item:a==='item',
      itemPress:a==='item',rear:a==='rear'})
    return ++ticks<3300
  }
  return {race,step,caption:()=>coach.done?'Cleared':coach.prompt||lessons[i][1]}
}

// Skip only the middle of the demonstration, using a separate race for the preview.
export function lapPreview(){
  const race=new Race({prix:true,pickups:false}),lap=race.setup.road.length
  let text='Grand Prix: All four continue onto lap two.'
  function approach(end:number){
    for(const k of race.field){
      k.bot=false
      k.s=k.prev=end-18-k.id*3
      k.d=k.lateral=race.road.spawn[k.id]
      k.height=k.rise=k.slip=k.steer=0
    }
  }
  approach(lap)
  function step(){
    if(race.tick===144){
      text='Final approach: Finish order decides the points.'
      approach(lap*2)
    }
    if(!race.result)race.step({steer:0,boost:false})
    if(race.result)text=race.standings.map(row=>roster[race.field[row.id].driver].name+': +'+row.points).join(', ')
    return true
  }
  return {race,step,caption:()=>text}
}
