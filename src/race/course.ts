export const lines=[370,690,1120]
export const edge=7.2, rail=edge-.98
export const bags=[[458,-3],[502,1],[555,2.45],[555,5.9],[858,2],[951,-3],[984,4]]
export const cones=[[34,-5.8],[40,-5.4],[48,-5],[63,5.7]]
export const slicks=[[435,482,-1],[884,943,-1]]
export const belt=[482,550,4.2,1.13]
export const takeoff=776
export const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))
export const mix=(a:number,b:number,u:number)=>a+(b-a)*u

// Integrate unit length segments along the forward (-Z) axis. Positive curvature turns right.
const bends=[ [4,92,-.011],[100,215,.017],[229,312,-.012],[399,606,.011],
  [718,755,-.004],[817,957,-.016],[966,1044,.006] ]
function pulse(s:number,a:number,b:number){
  const t=clamp(Math.min(s-a,b-s)/21,0,1)
  return t*t*(3-2*t)
}
function grade(s:number){
  return .053*pulse(s,390,627)-.047*pulse(s,676,754)-.054*pulse(s,788,955)
    +.16*clamp((s-762)/8,0,1)*clamp((783-s)/7,0,1)+.102*clamp((s-1090)/8,0,1)*clamp((1120-s)/6,0,1)
}
export const standardRows=[[64,-4,-1.25,1.25,4],[197,-4.6,-1.95,.55,3.3],[282,-3.5,.05,2.55,5],[421,-4,-1.25,1.25,4],
  [589,-4.4,-1.85,.65,4.2],[833,-4,-1.25,1.25,4],[997,-4,-.75,1.75,4.5]]
const original={indoor:false,dusk:false,name:'Gate Expectations',tip:'Catch the right belt after Gate 1. Turn in early for the ice.',lines,bags,cones,slicks,belts:[belt],jumps:[[takeoff,0,7,822]],
  bends,grade,rows:standardRows,divider:[0,0,0],landmarks:[92,192,312,606,755,957,1044]}
// The automatic sorter steers the deck itself. Each lane still travels 60 m,
// so steering, bot commands and saved replay ticks stay in deck coordinates.
export const sorterLength=60
function build(config:typeof original & {lapLength?:number}){
const {lines,bags,cones,slicks,belts,bends,grade,divider}=config
const length=lines[2]
let x=0,y=0,z=80,heading=0
function guide(s:number){
  if(!config.lapLength || s<0 || s>length)return 0
  const end=s<=config.lapLength?config.lapLength:length
  return (end===length?1:-1)*.39*Math.sin(Math.PI*clamp((end-s)/sorterLength,0,1))**2
}
const road=Array.from({length:length+161},(_,i)=>{
  const s=i-80,pitch=grade(s)
  let turn=0
  for(const [a,b,k] of bends) turn+=k*pulse(s,a,b)
  const bank=clamp(-turn*(config.indoor?16:14),-.23,.23)
  const sample={x,y,z,heading:heading+guide(s),pitch,bank,turn}
  const angle=heading+turn/2+guide(s+.5),slope=grade(s+.5)
  heading+=turn
  x+=Math.sin(angle)*Math.cos(slope)
  y+=Math.sin(slope)
  z-=Math.cos(angle)*Math.cos(slope)
  return sample
})
function segment(s:number){ return road[clamp(Math.floor(s)+80,0,road.length-1)] }

// The championship repeats the same fork on lap two. Both paths use the
// same progress coordinate at the split and merge, but different arc lengths.
const [split,merge,wall]=divider
const lap=config.lapLength??length
const separated=(s:number)=>s%lap>=split && s%lap<merge
function point(s:number,d=0,height=0){
  if(merge && separated(s)){
    const phase=(s%lap-split)/(merge-split)
    const spread=Math.sin(Math.PI*phase)**2
    const left=d<wall
    d+=(left?-1:1)*spread*(config.dusk?6:3.6)
    if(config.dusk && left)height-=spread*3.4
  }
  const a=segment(s),b=segment(s+1),t=s-Math.floor(s)
  const yaw=mix(a.heading,b.heading,t),pitch=mix(a.pitch,b.pitch,t),roll=mix(a.bank,b.bank,t)
  const sn=Math.sin(yaw),cs=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch)
  const across=d*Math.cos(roll)-height*Math.sin(roll),up=d*Math.sin(roll)+height*Math.cos(roll)
  return {x:mix(a.x,b.x,t)+cs*across-sn*sp*up, y:mix(a.y,b.y,t)+cp*up,
    z:mix(a.z,b.z,t)+sn*across+cs*sp*up,yaw,pitch,roll,width:edge*2}
}
function surface(s:number,d:number){
  if(Math.abs(d)>5.65) return 'shoulder'
  for(const belt of belts) if(s>=belt[0] && s<belt[1] && Math.abs(d-belt[2])<belt[3]) return 'belt'
  for(const [a,b,side] of slicks) if(s>=a && s<b && d*side>2.8) return 'ice'
  return 'steel'
}

function ramp(s:number,d:number){
  if(config.jumps.length>1)for(const [at,x,width] of config.jumps)
    if(s<=at && s>at-9 && Math.abs(x-d)<=width)return (s-at+9)*.07
  return 0
}
function safe(s:number){
  return s>=lines[2]-52 || s>=lines[0]-52 && s<=lines[0] || s>=lines[1]-52 && s<=lines[1]
}
const lengths=[-1,1].map(side=>{
  const d=wall+side*1.5
  return Array.from({length:merge-split},(_,i)=>{
    const a=point(split+i,d),b=point(split+i+1,d)
    return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  })
})
function metres(s:number,d:number){
  return merge && separated(s)?lengths[d<wall?0:1][Math.floor(s%lap)-split]:1
}
function connected(a:{s:number,d:number},b:{s:number,d:number}){
  return !(separated(a.s) || separated(b.s)) || (a.d<divider[2])===(b.d<divider[2])
}
return Object.freeze({...config,segment,point,metres,surface,length,ramp,safe,connected,separated,rail,edge,spawn:[-1.8,-5.25,1.8,5.25]})
}
export const standard=build(original)
const indoor=build({
  indoor:true,dusk:false,name:'Carousel 6',tip:'Drop into the spiral. Take the left belt, then cross the bridge on the right belt.',
  lines:[392,740,1160],bends:[[18,200,.018],[220,345,-.013],[420,606,.020],[640,715,.018],[758,938,.020498],[952,1100,-.022]],
  bags:[[104,1],[193,-2],[262,3.1],[432,0],[554,2.2],[617,-3.8],[705,1],[813,-1],[896,-4],[996,2],[1044,-2.3]],
  belts:[[430,589,-4.15,1.25],[767,915,4.15,1.25]],slicks:[[276,316,1],[614,668,-1]],cones,jumps:[],
  grade:s=>-.082*pulse(s,8,343)+.135*pulse(s,437,732)+.1*pulse(s,1110,1160),
  rows:[[58,-4,-1.25,1.25,4],[155,-4,-.25,2.25,4.5],[274,-4.5,-1.75,.75,4],[411,-4,-1.25,1.25,4],[599,-4,-1.25,1.25,4],
    [753,-4,-1.25,1.25,4],[939,-4,-1.25,1.25,4],[1082,-4,-1.25,1.25,4]],
  divider:[456,569,-1.6],landmarks:[110,235,520,680,824,981]
})
const dusk=build({
  indoor:false,dusk:true,name:'Last Connection',tip:'Line up left then right for the ramps. Draft after the service lane rejoins.',
  lines:[410,766,1240],bends:[[18,132,-.012],[148,216,.016],[290,373,.012],[420,546,-.021],[558,691,.021],[709,780,-.007],[864,942,-.016],[970,1066,.014]],
  bags:[[78,1],[164,2],[235,4],[340,-2],[461,1],[506,-4],[564,-1],[649,2.5],[794,-3],[889,2],[945,-5],[1019,0],[1084,4]],
  belts:[[962,1032,-4.6,1.04]],slicks:[[306,349,1],[606,661,-1],[891,921,-1]],cones,
  jumps:[[237,-3.25,2.75,272],[805,3.25,2.75,840]],
  grade:s=>.105*pulse(s,36,189)-.091*pulse(s,280,440)+.098*pulse(s,523,682)-.035*pulse(s,853,1004)-.081*pulse(s,1067,1200)+.1*pulse(s,1204,1240),
  rows:[[57,-4,-1.25,1.25,4],[179,-4.6,-1.25,1.25,4],[293,-4,-1.75,.75,4],[428,-4,-1.25,1.25,4],[545,-4,-1.25,1.25,4],
    [680,-4,-1.25,1.25,4],[857,-4,-1.25,1.25,4],[974,-4,-1.25,1.25,4],[1110,-4,-1.25,1.25,4]],
  divider:[933,1055,-2.25],landmarks:[80,205,307,498,624,736,900,1040]
})
const terminal=build({...original,indoor:true,name:'Terminal Rush',tip:'Take the walkway on the right or the stair ramp on the left.',
  lines:[380,730,1180],divider:[448,602,0],belts:[[455,586,3.7,1.56]],jumps:[[535,-3.5,2.3,574],[872,2,2,914]],
  bends:[[66,178,.017],[212,321,-.017],[415,480,-.009],[570,706,.015],[771,860,-.018],[925,1048,-.014]],
  grade:s=>.04*pulse(s,361,520)-.05*pulse(s,625,766)+.093*pulse(s,1145,1180),
  bags:[[170,-3],[232,1],[423,4],[631,-2],[831,-4],[961,3],[1031,0]],slicks:[],landmarks:[90,213,448,602,810,935]})
const freight=build({...original,dusk:true,name:'Frozen Freight',tip:'Settle the steering on ice. Turn on the dry loading aprons.',
  lines:[407,785,1260],divider:[0,0,0],belts:[[355,399,-4,1.3]],jumps:[],
  bends:[[40,272,-.01],[294,390,.019],[451,707,.011],[744,882,-.016],[913,1088,-.009],[1090,1170,.014]],
  grade:s=>.033*pulse(s,50,272)-.03*pulse(s,453,710)+.12*pulse(s,1222,1260),
  bags:[[130,-3],[259,1],[313,4],[521,0],[620,-3],[746,4],[842,1],[1080,-3],[1150,3]],
  slicks:[[92,206,-1],[220,280,1],[465,544,1],[569,679,-1],[757,838,1],[923,1031,-1]],
  rows:[...standardRows,[1138,-4,-1.25,1.25,4]],landmarks:[46,220,362,514,710,910,1040]})
const shops=build({...original,indoor:true,name:'Duty Free-for-All',tip:'Link the checkout bends. Leave the last aisle on the right.',
  lines:[365,689,1140],belts:[[810,905,-3.6,1.15]],jumps:[],slicks:[],
  bends:[[14,88,.019],[90,173,-.022],[174,256,.021],[257,338,-.021],[389,478,-.015],[480,685,.018],[731,892,-.018],[909,1030,.011]],
  grade:s=>.09*pulse(s,1100,1140),
  bags:[[88,-2],[151,3],[236,-3],[310,3],[437,0],[537,-2],[601,3],[809,1],[912,4],[1049,-2]],landmarks:[45,120,211,292,473,660,742,921]})
export const roads=[standard,indoor,dusk,terminal,freight,shops]
export function prixRoad(base:Road):Road{
  const n=base.length
  const twice=(rows:number[][],end=false)=>[...rows,...rows.map(([s,x,...rest])=>[s+n,end?x+n:x,...rest])]
  const road=build({...base,lapLength:n,lines:[...base.lines.slice(0,2),2*n],rows:twice(base.rows),bags:twice(base.bags),
    slicks:twice(base.slicks,true),belts:twice(base.belts,true),bends:twice(base.bends,true),
    jumps:[...base.jumps,...base.jumps.map(([s,x,w,e])=>[s+n,x,w,e+n])],
    landmarks:[...base.landmarks,n,...base.landmarks.map(s=>s+n)],grade:s=>s<n?base.grade(s)*clamp((n-50-s)/10,0,1):base.grade(s-n)})
  return Object.freeze({...road,safe:(s:number)=>s>=2*n-52})
}

export type Road=typeof standard
export const {segment,point,surface}=standard
