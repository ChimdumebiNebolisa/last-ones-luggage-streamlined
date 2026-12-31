import type { Race } from './sim.ts'
import type { Fact } from './drivers.ts'
const lines=[
  ['Two boarding passes. One very confused seat.','Please share the armrest.',
    'The agent cut the boarding pass in half.','Security says you both get priority boarding. Customs says pick one.'],
  ['Seat 1A. Your luggage is right behind you.','Welcome aboard. Please disregard the screaming from below.','Your rivals are in the overhead bin.','Three bags checked. One passenger boarded.',
    'The pilot clapped. Everyone else is in a suitcase.','You made the flight. Your tyres will be on the next one.',
    'We’ve upgraded you to a seat with fewer wheels.','Please stow your victory lap under the seat in front of you.'],
  ['You’ve been upgraded to cargo.','You can see your seat from the baggage hold.','Seat 1A just waved at you.','Running alongside the aircraft does not count as boarding.',
    'The plane waited for you. The door didn’t.','Your boarding pass made it. You’re going round again.',
    'You were close enough to hear them buckle up.','Ah, almost, almost!'],
  ['Your connecting flight has left without you.','Please proceed to baggage claim. You are the baggage.','They’ve put a handle where your steering wheel was.','Gate 2 is closed. Try carousel three.',
    'Your connecting flight is now a connecting conveyor belt.','Gate 1 waved you through. Gate 2 waved goodbye.',
    'Good news. Your buggy fits under the seat.','Stay inside the yellow line. The carousel is still moving.'],
  ['You haven’t even left the airport.','You’re back in time to check yourself in.','Your luggage will be travelling without supervision.','We’ll tell your family you made the flight.',
    'At least you found the bag drop.','You’ve been bumped to the next conveyor belt.',
    'Gate 1 says you’re eligible for an early checkout.','Would you like a fragile sticker or the usual?']
]
const close=[
  'We could see you. We closed the doors anyway.',
  'Your bumper made a persuasive case. The gate denied it.',
  'Please direct complaints about that inch to the nearest carousel.'
]
// Rotate each outcome's lines across handoffs without storing player data.
const used=new Map<number,Set<string>>()
const prix=[
  'The timekeeper has asked for a raise.',
  'Please return all four wheels to the rental desk.',
  'Two laps. Still no sign of a parking space.',
  'Next stop, a very long queue at customs.'
]
export function line(game:Race,losses:number){
  const r=game.result!,k=game.player,c=k.stats
  const place=r.shared?0:r.place
  const pool=game.fullField?prix:lines[place],bucket=game.fullField?-1:place
  const seen=used.get(bucket)??new Set<string>()
  let choices=pool.filter(t=>!seen.has(t))
  if(!choices.length){
    const last=[...seen].at(-1)!
    seen.clear()
    seen.add(last)
    choices=pool.filter(t=>t!==last)
  }
  const context=game.fullField || !place?'':place>1 && r.margin>0 && r.margin<1?close.find(t=>!seen.has(t)):
    place===1 && k.lastPlace===4?'We’d already printed your luggage tag.':
    place===2 && c.assisted & (1<<r.by)?'Thank you for assisting with their departure.':
    c.bagsHit>=2?'Your baggage allowance has been exceeded.':
    losses===3?'Baggage claim has given you a permanent locker.':
    !c.used && place===1?'You flew through customs with nothing to declare.':
    c.hits>=3?'Security would like a word about your hand luggage.':
    game.judge.packed.some(i=>game.field[i].driver===2)?'Hugh goes on the oversize carousel.':''
  const joke=context && !seen.has(context)?context:choices[Math.floor(Math.random()*choices.length)]
  seen.add(joke)
  used.set(bucket,seen)
  return joke
}
export function margin(value:number){
  return value<=0?'tiebreak':value<.01?'<0.01 m':value.toFixed(2)+' m'
}

export function itemReason(reason:string){
  if(reason==='Target guarded')return 'That racer is protected'
  if(reason==='Attacks off')return 'Item attacks are off near the gate'
  return reason
}

export function itemFeedback(fact:Fact,rival:string){
  switch(fact.outcome){
    case 'hit': return fact.signature===3?'Froze '+rival:fact.item===10?'Swapped with '+rival:'Hit '+rival
    case 'shielded': return rival+'’s shield blocked it'
    case 'resisted': return fact.effect==='Invulnerable'?rival+' is immune to attacks':'Attack didn’t land'
    case 'assisted': return 'Boosted '+rival
    case 'missed': return fact.item===10?'Car Swap fell through':fact.item===3?'Suitcase missed':'Item missed'
    case 'rejected': return 'Item discarded. '+itemReason(fact.effect.replace(/^Discarded: /,''))
    default: return ''
  }
}
export function summary(game:Race){
  const c=game.player.stats
  return c.passes+(c.passes===1?' clean pass, ':' clean passes, ')+c.hits+(c.hits===1?' hit landed, ':' hits landed, ')+c.taken+' taken'
}
