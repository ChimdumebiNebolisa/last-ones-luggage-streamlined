import type { Race } from './sim.ts'
const lines=[
  ['Two boarding passes. One very confused seat.','Please share the armrest.'],
  ['Seat 1A. Your luggage is right behind you.','Welcome aboard. Please disregard the screaming from below.','Your rivals are in the overhead bin.','Three bags checked. One passenger boarded.'],
  ['You’ve been upgraded to cargo.','You can see your seat from the baggage hold.','Seat 1A just waved at you.','Running alongside the aircraft does not count as boarding.'],
  ['Your connecting flight has left without you.','Please proceed to baggage claim. You are the baggage.','They’ve put a handle where your steering wheel was.','Gate 2 is closed. Try carousel three.'],
  ['You haven’t even left the airport.','You’re back in time to check yourself in.','Your luggage will be travelling without supervision.','We’ll tell your family you made the flight.']
]
// Suppress repeated lines across handoffs without keeping a player's identity or streak.
const previous=new Map<number,string>()
const prix=[
  'The timekeeper has asked for a raise.',
  'Please return all four wheels to the rental desk.',
  'Two laps. Still no sign of a parking space.',
  'Next stop, a very long queue at customs.'
]
export function line(game:Race,losses:number){
  const r=game.result!,k=game.player,c=k.stats
  const place=r.shared?0:r.place
  const context=game.fullField?'':!place?'':place>1 && r.margin>0 && r.margin<1?'We could see you. We closed the doors anyway.':
    place===1 && k.lastPlace===4?'We’d already printed your luggage tag.':
    place===2 && c.assisted & (1<<r.by)?'Thank you for assisting with their departure.':
    c.bagsHit>=2?'Your baggage allowance has been exceeded.':
    losses===3?'Baggage claim has given you a permanent locker.':
    !c.used && place===1?'You flew through customs with nothing to declare.':
    c.hits>=3?'Security would like a word about your hand luggage.':
    game.judge.packed.some(i=>game.field[i].driver===2)?'Hugh goes on the oversize carousel.':''
  const pool=game.fullField?prix:lines[place]
  const choices=(place===2?[...pool,'Ah, almost, almost!']:pool).filter(t=>t!==previous.get(game.fullField?-1:place))
  const joke=context && previous.get(place)!==context?context:choices[Math.floor(Math.random()*choices.length)]
  previous.set(game.fullField?-1:place,joke)
  return joke
}
export function margin(value:number){
  return value<=0?'tiebreak':value<.01?'<0.01 m':value.toFixed(2)+' m'
}
export function summary(game:Race){
  const c=game.player.stats
  return c.passes+(c.passes===1?' clean pass, ':' clean passes, ')+c.hits+(c.hits===1?' hit landed, ':' hits landed, ')+c.taken+' taken'
}
