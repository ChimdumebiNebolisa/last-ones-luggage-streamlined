export const rules='12.0'
export const specialReady=300,specialCooldown=900
export const freezeTicks=30
export const drivers=[
  {name:'Carrie On',car:'Excess Baggage',color:0xff571e,boost:'Priority Boarding',ticks:72,
    body:[8,8,9,5,6,9,5],
    story:'Carrie packs for a week in one cabin bag. Nobody has worked out where she puts the spare tyre.',
    storyCar:'It passed the cabin-size check once. The wheels were in a separate bag.'},
  {name:'Captain Crumbs',car:'Frequent Flyer',color:0xffbf17,boost:'Bread Alert!',ticks:84,
    body:[10,10,5,6,5,7,6],
    story:'Crumbs can hear a croissant hit the floor three gates away.',
    storyCar:'They still use it for the drinks round. Hold on to your cup.'},
  {name:'Hugh Turn',car:'Ram Van',color:0xb878ff,boost:'Ram & Cheese!',ticks:240,
    body:[7,4,4,10,10,6,7],
    story:'Hugh used to guide aircraft into their bays. They moved him after he parked one by hand.',
    storyCar:'The dent in the bumper is older than the airport. Maintenance paints around it.'},
  {name:'Skidney',car:'Cold Feet',color:0x36ebc4,boost:'Sleet Feet!',ticks:freezeTicks,
    body:[5,5,8,7,9,7,9],
    story:'Skidney practises drifting on the airport’s icy service roads so he can take corners at speed. He calls it warming up.',
    storyCar:'Someone swapped the de-icer for a pair of slush machines.'}
]
export function tuneStats([speed,accel,handling,strength,stability,recovery,grip]:number[]){
  return {cruise:22.39+(speed-7)*.14,accel:.096+(accel-7)*.006,
    slew:.102+(handling-7)*.006,force:1+(strength-7)*.068,resist:1-(stability-7)*.065,
    penalty:1-(recovery-7)*.055,grip:1+(grip-7)*.066}
}
export function resolve(body:number){
  const ratings=drivers[body].body
  return {ratings,...tuneStats(ratings)}
}
export type Outcome='fired'|'rejected'|'missed'|'shielded'|'resisted'|'hit'|'assisted'|'picked up'|'expired'|'passed'|'packed'|'special'|'hazard'|'ready'|'contact'
export type Fact={session:number,seq:number,tick:number,activation:number,source:number,target:number,item:number,signature:number,effect:string,duration:number,outcome:Outcome}
export function counters(){
  return {passes:0,hits:0,taken:0,blocks:0,helps:0,used:0,pickups:0,casts:0,refused:0,bagsHit:0,contacts:0,opponents:0,assisted:0}
}
