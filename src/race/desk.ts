import { roads,sorterLength } from './course.ts'
import { roster,Race } from './sim.ts'
import { attributes,probe,units } from './probe.ts'
import { resolve } from './drivers.ts'
import { portrait,silhouette } from './icons.ts'
import { specialCards } from './school.ts'
import { defaultSelection,type Selection } from './open.ts'

export type Presentation='driver'|'vehicle'|'track'
const strengths=['High top speed','Quick acceleration','Quick steering','Hard shoves','Resists shoves','Quick recovery','Grips ice']
const weaknesses=['Low top speed','Slow acceleration','Slower steering','Soft shoves','Easier to shove','Slow recovery','Slides on ice']
const $=(id:string)=>document.getElementById(id)!
export function desk(show:()=>void,open:(selection:Selection)=>void,leave:()=>void,redraw:()=>void){
  let {driver,body,road}=defaultSelection
  let preview=new Race(),touring=false,orbit:number|undefined
  let selection:Presentation='driver',physicalOpen=false
  let distance=0
  function tourFrame(){
    const s=[110,755,210,421,79,83][road]+distance
    const k=preview.player
    k.s=k.prev=s
    k.d=k.lateral=[0,4,-3.25,3.7,-3.7,0][road]
    k.yaw=0
    k.height=preview.road.ramp(s,k.d)
    for(const [takeoff,x,r,landing] of preview.road.jumps){
      if(s>takeoff && s<landing && Math.abs(x-k.d)<r){
        const t=(s-takeoff)/(landing-takeoff)
        k.height=.63*(1-t)+4.8*t*(1-t)
      }
    }
  }
  const root=$('desk')
  function button(id:string,label:string,selected?:boolean){
    return '<button id="'+id+'"'+(selected?' class="chosen"':'')+(selected===undefined?'':' aria-pressed="'+selected+'"')+'>'+label+'</button>'
  }
  function bind(id:string,fn:()=>void){$(id).onclick=fn}
  function abilityStats(stats:typeof specialCards[number][2]){
    return '<dl class="abilityStats">'+stats.map(([label,value])=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>'
  }
  function garage(){
    touring=selection==='track'
    distance=0
    const r=roster[driver],b=roster[body],track=roads[road]
    const stats=resolve(body).ratings
    const extremes=(labels:string[],value:number)=>labels.filter((_,i)=>stats[i]===value).join(', ')
    const bars=stats.map((v,i)=>'<div class="rating"><span>'+attributes[i]+'</span><i role="meter" aria-label="'+attributes[i]+'" aria-valuemin="0" aria-valuemax="10" aria-valuenow="'+v+'"><b style="width:'+v*10+'%"></b></i>'+v+'</div>').join('')
    const route=track,[split,merge,wall]=route.divider,samples=200
    const markers=[0,...route.lines]
    const branch=(s:number,side:number)=>{
      if(!merge || !route.separated(s) || s===split)return route.point(s)
      const phase=(s-split)/(merge-split)
      const spread=Math.sin(Math.PI*phase)**2
      // The divider opens from a shared mouth. Blend the lane samples back into it.
      const lane=route.point(s,wall+side*1.5),mouth=route.point(s)
      const mix=Math.min(1,spread*6)
      return {...lane,x:mouth.x+(lane.x-mouth.x)*mix,y:mouth.y+(lane.y-mouth.y)*mix,z:mouth.z+(lane.z-mouth.z)*mix}
    }
    const stations=[...new Set([
      ...Array.from({length:samples+1},(_,i)=>route.length*i/samples),
      ...markers,split,merge,track.length-sorterLength
    ])].sort((a,b)=>a-b)
    const point=(s:number)=>branch(s,1)
    const plan=stations.map(point)
    const forks=merge?[Array.from({length:41},(_,i)=>branch(split+(merge-split)*i/40,-1))]:[]
    const points=plan.concat(...forks)
    const xs=points.map(p=>p.x),zs=points.map(p=>p.z),min=Math.min(...xs),max=Math.max(...zs)
    const width=max-Math.min(...zs),height=Math.max(...xs)-min,scale=Math.min(264/width,121/height)
    const map=(p:typeof plan[number])=>[145+(max-p.z-width/2)*scale,74+(p.x-min-height/2)*scale]
    const path=(p:typeof plan,color:string,w:number)=>'<polyline points="'+p.map(map).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="'+w+'"/>'
    let line=path(plan,'#6aeaca',4)+forks.map(fork=>path(fork,'#ffce41',3)).join('')
    const section=(a:number,b:number)=>[point(a),...plan.filter((_,i)=>stations[i]>a && stations[i]<b),point(b)]
    if(track.name==='Carousel 6')line+=path(section(710,902),'#10243c',9)+path(section(710,902),'#6aeaca',4)
    if(track.name==='Last Connection'){
      const tunnel=section(631,714).map(map).join(' L')
      line+=path(section(462,579),'#ffce41',4)+'<path d="M'+tunnel+'" fill="none" stroke="#10243c" stroke-width="5" stroke-dasharray="3 2"/>'
    }
    const marks=markers.map((s,i)=>{
      const [x,y]=map(point(s))
      const label=i===0?'S':s===route.length?'F':String(i)
      const plane=s===route.length?'<path fill="ivory" stroke="#09172a" stroke-width="1.2" transform="translate('+(x+(x>145?-19:19))+' '+y+')" d="M0 -9 Q2 -9 2 -3 L8 1 V4 L2 2 V5 L4 7 V9 L0 8 -4 9 V7 L-2 5 V2 L-8 4 V1 L-2 -3 Q-2 -9 0 -9Z"/>':''
      return plane+'<circle cx="'+x+'" cy="'+y+'" r="10" fill="'+(s>0&&s<route.length?'#ffce41':'ivory')+'" stroke="#09172a" stroke-width="2"/>'+
        '<text x="'+x+'" y="'+(y+5)+'" text-anchor="middle" fill="#09172a" font-size="14" font-weight="bold">'+label+'</text>'
    }).join('')
    const low=Math.min(...plan.map(p=>p.y)),range=Math.max(.1,...plan.map(p=>p.y-low))
    const profile=plan.map((p,i)=>[12+stations[i]*266/route.length,183-(p.y-low)*23/range]).join(' ')
    const active=(mode:Presentation)=>mode===selection
    const tabs:[Presentation,string,string][]=[['driver','Driver',r.name],['vehicle','Vehicle',b.car],['track','Track',track.name]]
    const selectionTabs='<div class="selectionTabs" role="group" aria-label="Choose race setup">'+tabs.map(([mode,title,choice])=>
      '<button id="select'+title+'" class="selectionTab" aria-pressed="'+active(mode)+'" aria-controls="choices-'+mode+'"><span>'+title+'</span><strong>'+choice+'</strong></button>').join('')+'</div>'
    const pane=(mode:Presentation,content:string)=>'<div class="choicePanel" id="choices-'+mode+'"'+(active(mode)?'':' hidden')+'>'+content+'</div>'
    const [specialName,specialDescription,specialStats]=specialCards[driver]
    const cardTitle=(title:string,bio:string,accent:string)=>'<div class="selectionIdentity" style="--accent:'+accent+'"><h3>'+title+'</h3><p>'+bio+'</p></div>'
    const color=(n:number)=>'#'+n.toString(16).padStart(6,'0')
    const routeMarkup='<div class="routeCard"><div class="routeHeading"><h3>'+track.name+'</h3><strong>'+(route.length/1000).toFixed(2)+' km</strong></div>'+
      '<div class="route"><svg role="img" aria-label="'+track.name+' route and elevation" viewBox="0 0 290 192">'+line+marks+'<polyline fill="none" points="'+profile+'" stroke="#91b7db" stroke-width="3"/></svg>'+
      '<div class="routeInfo"><p>'+track.tip+'</p><dl><dt>Distance</dt><dd>'+route.length+' m</dd><dt>Elevation</dt><dd>'+Math.round(range)+' m</dd><dt>Format</dt><dd>2 elimination gates</dd></dl></div></div></div>'
    root.dataset.presentation=selection
    root.innerHTML='<div id="garageBody"><div class="deskTop">'+button('deskBack','← Main Menu')+'</div>'+
      '<h2>Race Setup</h2>'+
      selectionTabs+
      pane('driver','<div class="choices rosterChoices">'+roster.map((a,i)=>button('pilot'+i,portrait(i)+a.name,i===driver)).join('')+'</div>'+
        cardTitle(r.name,r.story,color(r.color))+'<div class="abilityCard"><strong>'+specialName+'</strong><p>'+specialDescription+'</p>'+abilityStats(specialStats)+'</div>')+
      pane('vehicle','<div class="choices rosterChoices">'+roster.map((a,i)=>button('body'+i,silhouette(i)+a.car,i===body)).join('')+'</div>'+
        '<div class="cost"><span><b>Strengths</b>'+extremes(strengths,Math.max(...stats))+'</span><span><b>Weaknesses</b>'+extremes(weaknesses,Math.min(...stats))+'</span></div>'+
        cardTitle(b.car,b.storyCar,color(b.color))+'<div class="handlingPanel"><h3>Vehicle stats</h3>'+
        '<div class="ratingGrid">'+bars+'</div>'+
        '<details id="handlingDetails"'+(physicalOpen?' open':'')+'><summary>Measured handling and stat guide</summary><div id="physicalMeasurements"></div><p>Strength displaces rivals. Stability resists a shove. Recovery controls impact penalty duration. Grip reduces lateral error on ice.</p></details></div>')+
      pane('track','<div class="choices roads">'+roads.map((t,i)=>button('road'+i,t.name,i===road)).join('')+'</div>'+routeMarkup)+
      '</div><div id="dispatch"><div class="dispatchSummary"><strong>'+track.name+'</strong><span>'+r.name+' / '+b.car+'</span></div>'+
      '<div class="dispatchActions"><button id="openRace" class="primary">Race</button></div></div>'
    for(const [mode,title] of tabs)bind('select'+title,()=>{
      selection=mode;orbit=undefined;garage();redraw();$('select'+title).focus()
    })
    const detail=$('handlingDetails') as HTMLDetailsElement | null
    if(detail){
      const measures=()=>{
        const labels=['Straight-line speed','18→22 m/s acceleration','Lane change','Outgoing shove','Incoming shove','Recovery penalty','Ice deviation']
        const numbers=probe(stats)
        $('physicalMeasurements').innerHTML='<dl class="probeStats">'+numbers.map((value,i)=>'<dt>'+labels[i]+'</dt><dd>'+value.toFixed(i===0?1:2)+' '+units[i]+'</dd>').join('')+'</dl><p class="setupNote">Controlled simulation comparisons; race conditions and item effects change these values.</p>'
      }
      detail.ontoggle=()=>{if(!detail.isConnected)return;physicalOpen=detail.open;if(physicalOpen && active('vehicle'))measures()}
      if(physicalOpen && active('vehicle'))measures()
    }
    for(let i=0;i<4;i++){
      bind('pilot'+i,()=>{driver=i;selection='driver';garage();redraw();$('pilot'+i).focus()})
      bind('body'+i,()=>{body=i;selection='vehicle';garage();redraw();$('body'+i).focus()})
    }
    for(let i=0;i<roads.length;i++)bind('road'+i,()=>{road=i;selection='track';garage();redraw();$('road'+i).focus()})
    bind('deskBack',leave)
    bind('openRace',()=>open({road,driver,body}))
    preview=new Race({driver,body,road:track})
    preview.angle=orbit
    if(touring)tourFrame()
  }
  function advance(dt:number){
    if(touring){
      distance=(distance+Math.min(dt,100)*.018)%106
      tourFrame()
    }
  }
  const art=$('art')
  let drag:{id:number,x:number}|undefined
  art.addEventListener('pointerdown',e=>{
    if(document.querySelector('main')?.dataset.state!=='desk' || selection==='track' || e.button!==0 || drag)return
    art.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX}
    touring=false
    redraw()
  })
  art.addEventListener('pointermove',e=>{
    if(!drag || e.pointerId!==drag.id)return
    preview.angle=orbit=(preview.angle??.68)+(e.clientX-drag.x)*.014
    drag.x=e.clientX
    redraw()
  })
  art.onlostpointercapture=()=>{drag=undefined}
  return {
    advance,
    enter(){garage();root.scrollTop=0;show();$('selectDriver').focus()},
    reset(){
      ({driver,body,road}=defaultSelection)
      orbit=undefined
      touring=physicalOpen=false
      selection='driver'
      preview=new Race()
      root.replaceChildren()
    },
    bay:()=>!touring,tour:()=>touring,preview:()=>preview,presentation:()=>selection
  }
}
