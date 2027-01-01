import { roster } from './sim.ts'
import { clamp,mix,sorterLength } from './course.ts'
import { shoveWeight,tune } from './items.ts'

import { podiumSlot } from './score.ts'
import { arrivalScene,ease,gateOpening,gearExtension,gesture,medallists,paradePosition,podiumAt,podiumBands,podiumRise,steppingOn } from './staging.ts'
import type { View } from './graphics.ts'

export function legacy(image:HTMLImageElement){
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d')!
  function paint({game,home,alpha,boarding,rear=false,bay=false,preview=false,inspect=false,reduce,clock,elapsed=0,presentation,finishScene=arrivalScene}:View){
    const {lines,point,bags,belts,slicks,jumps,divider}=game.road,clusters=game.powers.rows
    const dir=rear || inspect && game.powers.shots.some(b=>b.life && b.target===0)?-1:1
    if(home){ctx.clearRect(0,0,canvas.width,canvas.height);return}
    const w=canvas.width,h=canvas.height,k=game.player.bot?game.field.find(k=>k.active)??game.player:game.player
    const order=game.result?medallists(finishScene.order??game.standings):game.standings,arrive=podiumAt(finishScene)
    const podium=!preview && !!game.result && !!order.length && (reduce || elapsed>=arrive)
    const parade=!podium && !preview && !!game.result && finishScene.mode==='prix'
    const front=parade?paradePosition(game.road.length,0,game.standings.length,elapsed)[0]:0
    const s=parade?front-10:mix(k.prev,k.s,alpha),d=parade?0:mix(k.lateral,k.d,alpha),show=preview || !!game.result
    const opening=gateOpening(game,alpha,reduce),visualTick=game.tick-1+alpha
    ctx.fillStyle='#718caf'
    ctx.fillRect(0,0,w,h)
    if(game.road.indoor){ctx.fillStyle="#243550";ctx.fillRect(0,0,w,h*.65)}else if(image.naturalWidth) ctx.drawImage(image,0,0,w,h*.82)
    const eye=point(s,d),lens=Math.min(w*.9,h*.96)
    const cs=Math.cos(eye.yaw),sn=Math.sin(eye.yaw)
    function project(at:number,side:number,height=0){
      const a=point(at,side,height),x=a.x-eye.x,z=a.z-eye.z
      const scale=lens/Math.max(1,(inspect && dir>0?13:9)+dir*(x*sn-z*cs))
      return {x:w*(show && w>h?.74:.5)+dir*(x*cs+z*sn)*scale,y:h*(show && w<h?.035:.323)+(eye.y+4.4-a.y+k.height*.55)*scale,scale}
    }
    function box(color:string,x:number,y:number,width:number,height:number){
      ctx.fillStyle=color
      ctx.fillRect(x-width/2,y-height,width,height)
    }
    // Full-body counterpart of the four 3D mascots for lightweight devices.
    // Draw at normalized scale, with feet at y=0.
    function mascot(id:number,x:number,y:number,size:number,t=0,rank=0){
      const fur=['#e6642d','#91b0cd','#f5d9b5','#173049'][id],coat=['#f06b31','#244974','#9070cf','#152941'][id],pants=['#263c58','#162b51','#493b72','#18273e'][id]
      const ellipse=(color:string,x:number,y:number,w:number,h:number)=>{ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill()}
      ctx.save();ctx.translate(x,y);ctx.scale(size,size)
      ellipse('#091a2d55',0,.03,.52,.095)
      if(id===0){ellipse('#a6381d',.38,-.49,.23,.3);ellipse('#fff0cf',.48,-.65,.12,.16)}
      for(const side of [-1,1]){
        ellipse(pants,side*.18,-.29,.14,.24);ellipse(id===3?'#ffc84a':'#1b283e',side*.19,-.1,.17,.1)
      }
      ellipse(coat,0,-.75,[.38,.34,.42,.35][id],[.37,.42,.38,.42][id])
      ellipse(id===2?'#d5b7ff':id===1?'#7199b8':'#fff1d5',0,-.76,.225,.25)
      box('#ffce48',0,-.44,.13,.065)
      for(const side of [-1,1]){
        ctx.save();ctx.translate(side*.32,-.95)
        const victory=gesture(id,rank,side<0,t,reduce)
        ctx.rotate(-side*victory);ellipse(coat,side*.05,.17,.115,.215);ellipse(id===2?'#303653':id===3?fur:'#fff1cf',side*.102,.38,.115,.13);ctx.restore()
      }
      if(id===0){for(const side of [-1,1]){ctx.fillStyle='#a33924';ctx.beginPath();ctx.moveTo(side*.14,-1.69);ctx.lineTo(side*.48,-1.95);ctx.lineTo(side*.44,-1.48);ctx.fill();ctx.fillStyle='#fff2cd';ctx.beginPath();ctx.moveTo(side*.24,-1.69);ctx.lineTo(side*.41,-1.84);ctx.lineTo(side*.38,-1.56);ctx.fill()}}
      if(id===2){for(const side of [-1,1]){ctx.fillStyle='#edab35';ctx.beginPath();ctx.arc(side*.43,-1.63,.25,0,Math.PI*2);ctx.fill();ellipse('#b57436',side*.44,-1.63,.12,.13)}}
      ellipse(fur,0,-1.42,.46,.40)
      if(id===3){ellipse('#fff3d5',0,-1.43,.36,.3);box('#f24b38',0,-1.05,.65,.13);box('#f24b38',.29,-.88,.115,.21)}
      for(const side of [-1,1]){ellipse('#fff4d8',side*.17,-1.43,.16,.17);ellipse('#101c32',side*.165+Math.sin(t*2)*.017,-1.43,.063,.082);ellipse('#fff9e5',side*.165-.018,-1.46,.021,.024)}
      ellipse(id%2?'#eeba31':id===2?'#b87c67':'#271d25',0,-1.24,id%2?.13:.09,.065)
      ctx.strokeStyle='#402936';ctx.lineWidth=.029
      ctx.beginPath();ctx.moveTo(-.11,-1.16);ctx.quadraticCurveTo(0,-1.16+(rank===4?-.067:id===1?.005:.074),.11,-1.16);ctx.stroke()
      if(id===1){ellipse('#152944',0,-1.72,.38,.095);ellipse('#fff9e8',0,-1.83,.45,.11);ellipse('#f5cc4f',0,-1.75,.054,.044);for(let j=0;j<3;j++)ellipse('#f7d463',0,-.88+j*.12,.033,.033)}
      ctx.restore()
    }
    if(bay || boarding!==undefined){
      const portrait=w<=h
      const cx=w*(portrait?.5:.74),cy=h*(portrait?(boarding!==undefined?.43:.322):.69),scale=Math.min(w*(portrait?.24:.11),h*.205)
      ctx.save()
      ctx.translate(cx,cy)
      ctx.scale(scale,scale)
      box('#213653',0,1,26,14)
      for(let j=-6;j<=6;j++){
        box('#416681',j*1.5,-1.3,1.4,1.6)
        box('#98e1e3',j*1.5,-1.16,1.4,.05)
      }
      box('#334760',0,9,26,9.8)
      ctx.fillStyle='#0b1b30'
      ctx.beginPath();ctx.ellipse(0,0,1.81,.57,0,0,Math.PI*2);ctx.fill()
      if(presentation==='driver'){mascot(k.driver,0,-.01,w<h?1.14:1.6,reduce?0:clock/1000);ctx.restore();return}
      const angle=boarding!==undefined?(reduce?.55:.35+.4*ease(boarding)):game.angle??(reduce?.68:clock*.00036)
      const dx=Math.sin(angle),dz=Math.cos(angle)
      const color='#'+roster[k.body].color.toString(16).padStart(6,'0')
      for(const end of [-1,1])for(const side of [-1,1]){
        const x=.84*side*dz+end*.93*dx
        box('#0a1525',x,.09+.18*end*dz,.45+.25*Math.abs(dx),.71)
      }
      box(color,0,-.36,1.68+.86*Math.abs(dx),.7)
      box('#fff5db',0,-.72,1.68+.86*Math.abs(dx),.1)
      const rearX=.69*dx
      if(k.body===0){box('#168899',rearX,.19,.9,.39);box('#e47430',rearX,-.19,.74,.25)}
      if(k.body===1){box('#fff1d7',rearX,.14,1.01,.59);box('#ffbf37',rearX,.21,1.11,.14)}
      if(k.body===2){box('#e8ac37',-rearX,-.31,1.18,.26);box('#73638a',rearX,.15,.69,.23)}
      if(k.body===3){for(const side of [-1,1])box('#79eef2',rearX+side*.29,.2,.23,.54)}
      if(presentation!=='vehicle'){
        box(['#dc5b26','#7892b8','#ffdeaf','#12193a'][k.driver],0,-1.05,.82,.79)
        for(const side of [-1,1]){box(k.driver===1?'white':color,side*.32,-1.76,k.driver===1?.66:.23,.23);if(dz>0)box('white',dx*.21+side*.155,-1.41,.135,.17)}
      }else{
        box('#29394c',-.25,.0,.64,.72);box('#4e6077',.21,-.74,.14,.34)
        ctx.strokeStyle='#111f31';ctx.lineWidth=.055;ctx.beginPath();ctx.ellipse(.25,-1.04,.2,.13,dx*.4,0,Math.PI*2);ctx.stroke()
      }
      for(const side of [-1,1])box(dz>0?'ivory':'red',side*.57*dz-.8*dx,-.53,.22,.15)
      ctx.restore()
      return
    }
    if(podium){
      const unit=Math.min(w*(w<h?.22:.104),h*.22),base=h*(w<h?.39:.77),cx=w*(w<h?.5:.746)
      const t=reduce?0:elapsed
      const trim=finishScene.champion!==undefined?'#ffd353':finishScene.mode==='cup'?'#72edc8':finishScene.mode==='campaign'?'#ff9f6a':'#fff4d6'
      const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#08192f');grad.addColorStop(.64,'#244862');grad.addColorStop(1,'#0a1b30');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h)
      // Terminal glazing, warm ceiling lights and departures board distinguish the ceremony.
      for(let i=-8;i<=8;i++){
        box('#153b59',cx+i*unit*.66,h*.63,unit*.58,h*.44)
        box('#36627a',cx+i*unit*.66,h*.63,unit*.49,h*.39)
        for(let j=1;j<4;j++)box('#17364e',cx+i*unit*.66,h*.63-j*h*.1,unit*.58,unit*.027)
      }
      const signY=h*(w<h?.092:.18)
      box('#35dbd2',cx,h*.64,w,Math.max(2,unit*.025));box(trim,cx,signY,w,Math.max(2,unit*.024))
      box('#102741',cx,signY,unit*3.35,unit*.57);box(trim,cx,signY,unit*3.35,unit*.045)
      ctx.textAlign='center';ctx.fillStyle='#fff3d0';ctx.font='900 '+Math.round(unit*.235)+'px Barlow Condensed, sans-serif';ctx.fillText(finishScene.title.toUpperCase(),cx,signY-unit*.25,unit*3.2)
      ctx.fillStyle=trim;ctx.font='700 '+Math.round(unit*.092)+'px sans-serif';ctx.fillText(finishScene.subtitle.toUpperCase(),cx,signY-unit*.095,unit*3.2)
      box(trim,cx,base+.16*unit,unit*4.4,.16*unit)
      if(finishScene.mode==='arrival' || finishScene.mode==='prix')
        for(let i=-21;i<21;i++)box(finishScene.mode==='prix'?(i%2?'#fff3d0':'#0a182c'):'#42607b',cx+(i+(finishScene.mode==='arrival'?t*6%1:0))*unit*.1,base+.1*unit,.09*unit,.1*unit)
      ctx.save()
      for(const [slot,row] of order.entries()){
        const a=game.field[row.id],x=cx+unit*podiumSlot(order,slot),height=(1.18-row.place*.17)*unit*podiumRise(finishScene,elapsed,row.place,reduce)
        const y=base-height
        box('#0a182c',x,base,unit,height);box('#1e3d59',x,base-unit*.07,unit*.88,Math.max(0,height-unit*.14))
        box(podiumBands[row.place-1],x,y+unit*.1,unit,.085*unit)
        const enter=steppingOn(elapsed,row.place,reduce,arrive)
        mascot(a.driver,x+(1-enter)*unit*.12,y-unit*.04,unit*.64,t,row.place)
        if(row.id===finishScene.champion){
          const lift=reduce?1:ease(clamp((elapsed-arrive-.22)/.44,0,1))
          ctx.save();ctx.translate(x+.36*unit,y);ctx.scale(unit*lift,unit*lift)
          ctx.strokeStyle='#ffc94e';ctx.lineWidth=.027;ctx.beginPath();ctx.ellipse(0,-.37,.17,.069,0,0,Math.PI*2);ctx.stroke()
          box('#1a2840',0,0,.25,.065);box('#ffce51',0,-.065,.049,.19)
          ctx.fillStyle='#ffce51';ctx.beginPath();ctx.moveTo(-.12,-.44);ctx.lineTo(.12,-.44);ctx.quadraticCurveTo(.092,-.24,0,-.22);ctx.quadraticCurveTo(-.092,-.24,-.12,-.44);ctx.fill()
          ctx.restore()
        }
      }
      ctx.restore();return
    }
    function stripe(color:string,i:number,l:number,r:number,height=0,end=i+2){
      ctx.fillStyle=color
      ctx.beginPath()
      for(const p of [project(i,l,height),project(i,r,height),project(end,r,height),project(end,l,height)])ctx.lineTo(p.x,p.y)
      ctx.fill()
    }
    for(let j=158;j>=-8;j-=2){
      const i=Math.floor(s/2)*2+j*dir
      const pavement=i%4?'#46556f':'#4b5c76'
      // Run the paved shoulders under the props, at the same projected height.
      for(const side of [-1,1]){
        const left=Math.min(side*7.15,side*19),right=Math.max(side*7.15,side*19)
        stripe(game.road.name==='Frozen Freight'?'#7b9eaf':'#344c60',i,left,right,-.43)
        if(i%8===0)stripe('#b4a46d',i,Math.min(side*9.3,side*9.6),Math.max(side*9.3,side*9.6),-.40)
      }
      if(game.road.separated(i) || game.road.separated(i+2)){
        stripe(pavement,i,-7.2,divider[2]-.01)
        stripe(pavement,i,divider[2]+.01,7.2)
      }else stripe(pavement,i,-7.2,7.2)
      for(const side of [-1,1]) stripe(i%6?'#ffad3c':'#e3f2fc',i,6.88*side,7.29*side)
      for(const b of game.powers.strips)if(b.life && i+2>b.s && i<b.s+tune.stripLength)
        stripe(i%4?'#00c994':'#b7ffe1',Math.max(i,b.s),b.d-tune.stripWidth/2,b.d+tune.stripWidth/2,.02,Math.min(i+2,b.s+tune.stripLength))
      for(const [a,b,x,r] of belts) if(i>=a && i<b) stripe(i%4?'#32c695':'#9bfdd4',i,x-r,x+r)
      for(const [a,x,r,end] of jumps){
        if(i>=a-14 && i<a)stripe(i%4?'#ffa327':'#38324c',i,x-r,x+r)
        if(i>=end-12 && i<end)stripe('#83bfff',i,x-r,x+r)
      }
      if(game.road.separated(i))for(const x of [-1,1])stripe('#ffcc56',i,divider[2]+x*.01,divider[2]+x*.34)
      for(const [a,b,side] of slicks) if(i>=a && i<b) stripe('#9be3ff',i,side*2.8,side*5.65)
    }
    const finish=game.road.length
    if(dir>0 && opening>0 && s>finish-100 && s<finish+3){
      const tail=Math.max(finish-27,s-4)
      const mouthLeft=project(finish,-5),mouthRight=project(finish,5)
      const nearLeft=project(tail,-5.9),nearRight=project(tail,5.9)
      const glow=ctx.createLinearGradient(0,mouthLeft.y,0,nearLeft.y)
      glow.addColorStop(0,'rgba(255, 203, 120, '+(.46*opening)+')')
      glow.addColorStop(1,'rgba(255, 203, 120, 0)')
      ctx.fillStyle=glow
      ctx.beginPath()
      for(const corner of [mouthLeft,mouthRight,nearRight,nearLeft])ctx.lineTo(corner.x,corner.y)
      ctx.fill()
    }
    function at(pos:number,side:number,draw:()=>void,h=0){
      if((pos-s)*dir< -5 || (pos-s)*dir>151) return
      const a=project(pos,side,h)
      ctx.save()
      ctx.translate(a.x,a.y)
      ctx.scale(a.scale,a.scale)
      draw()
      ctx.restore()
    }
    // Bounded roadside set dressing in the Canvas fallback. Projected in
    // distance order; visual only, and deliberately outside the rails.
    for(let atS=(dir>0?Math.floor((s+145)/22):Math.ceil((s-145)/22))*22;(atS-s)*dir>-14;atS-=22*dir){
      if(atS<0 || atS>game.road.length-26)continue
      const side=Math.round(atS/22)%2?1:-1
      at(atS,side*13.2,()=>{
        const track=game.road.name
        if(track==='Gate Expectations'){
          box('#26394b',0,.42,5.3,.19);box('#f4c05c',0,-.23,4,.99);box('#fff1d4',-.9,-1.19,2.1,.92)
          box('#225272',-.9,-1.68,2.15,.43);box('#172436',-1.35,.39,.6,.72);box('#172436',1.35,.39,.6,.72)
          box('#ff7740',1.18,-1.2,1.18,.81);box('#ffdc80',-.94,-2.08,.43,.18)
        }else if(track==='Carousel 6'){
          box('#294052',0,.43,5.1,.41);box('#193e58',0,.02,5,.93);box('#29c8aa',0,-.85,5.18,.22)
          for(let i=-2;i<=2;i++)box('#b8f8e5',i*.91,-1.06,.65,.13)
          for(let i=-1;i<=1;i++)box(['#ff7046','#9568da','#44d7ad'][i+1],i*1.48,-1.17,1.18,1.04)
        }else if(track==='Last Connection'){
          ctx.fillStyle='#495e76';ctx.beginPath();ctx.moveTo(-6,1);ctx.lineTo(-1,-11);ctx.lineTo(3,0);ctx.closePath();ctx.fill()
          ctx.fillStyle='#daebf4';ctx.beginPath();ctx.moveTo(-2.8,-6.7);ctx.lineTo(-1,-11);ctx.lineTo(.7,-6.8);ctx.closePath();ctx.fill()
        }else if(track==='Terminal Rush'){
          box('#34465a',0,.43,4.1,.44);box('#195474',0,0,3.6,2.36);box('#5be5d0',0,-2.2,3.8,.26)
          for(let i=-1;i<=1;i++){box('#b8f8ed',i, -.45,.88,.46);box('#31677c',i,-.9,.88,.77)}
          box('#e9be50',0,-2.6,2.48,.42)
        }else if(track==='Frozen Freight'){
          box('#a8d5ec',0,.43,6,.43);for(let j=0;j<2+(atS%3===0?1:0);j++){
            box(j%2?'#31769f':'#719cba',0,-j*1.4,4.8,1.3);box('#e7f5ff',0,-j*1.4-1.3,5,.17)
            for(let i=-2;i<=2;i++)box('#b2d5e6',i*.8,-j*1.4-.12,.07,1.08)
          }
        }else{
          box('#463d52',0,.43,5.47,.44);box('#41395e',0,0,5.1,4.5);box('#ffd068',0,-4.5,5.3,.43)
          for(let j=-2;j<=2;j++){box(['#ff956e','#51d9cb','#c992ef','#ffcb64','#64b9fc'][j+2],j*.86,-.13,.72,2);box('#fff0ce',j*.86,-2.1,.38,.26)}
        }
      })
    }
    const lap=game.laps?game.road.length/2:game.road.length
    for(let start=0;start<game.road.length;start+=lap){
      if(game.road.name==='Carousel 6'){
        at(start+293,0,()=>{
          box('#173b53',0,-28,68,2)
          box('#ffbd31',0,-29.4,68,.28)
        })
      }
      if(game.road.name==='Last Connection')for(let j=708;j>=636;j-=12){
        at(start+j,0,()=>{
          for(const side of [-1,1])box('#152844',side*8.6,0,1.4,10)
          box('#243550',0,-9,19,2)
          box('#f8dd87',0,-8.8,10,.36)
        })
      }
    }
    if(game.laps)for(const end of [lap,game.road.length]){
      const returning=end===lap
      at(end-sorterLength,0,()=>{
        box('#10243b',0,-4.5,10,2)
        ctx.fillStyle=returning?'#6aeaca':'#ffce41'
        ctx.font='bold 1.3px Arial'
        ctx.textAlign='center'
        ctx.fillText(returning?'\u2190 LAP 2':'BOARD \u2192',0,-5)
      })
    }
    lines.forEach((line,i)=>at(line,0,()=>{
      if(i===2){
        box('#ffeedb',0,0,17,10)
        box('#f3f4ff',0,-6,53,2)
        box('#132238',0,0,14.4,7)
        if(opening>0){
          const warm=ctx.createRadialGradient(0,-3.45,.4,0,-3.45,7.3)
          warm.addColorStop(0,'rgba(255, 234, 173, '+(.95*opening)+')')
          warm.addColorStop(1,'rgba(255, 173, 64, 0)')
          ctx.fillStyle=warm
          ctx.fillRect(-7.16,-7,14.32,7.03)
        }
        const panel=3.56*(1-.85*opening)
        for(const side of [-1,1]) for(let j=0;j<2;j++){
          const x=side*(7.14-(j+.5)*panel)
          box(j?'#27374d':'#374e66',x,0,panel-.04,6.91)
          box('#82949b',x-side*(panel-.1)/2,0,.075,6.91)
          box('#ed783f',x,-2.42,panel-.06,.22)
        }
        box('#36ffb1',0,-7,14,.5)
      }else {
        for(const side of [-1,1]) box('#ff6b1d',side*7.6,0,.79,6)
        box('#10243b',0,-5,16,1.6)
        for(let j=0;j<3-i;j++)box(game.fullField || j<game.judge.tickets[i].length?'#24ef99':'#ffdb3e',(j-1+i*.5)*1.8,-5.3,1.4,.91)
      }
    }))
    for(const [s,d] of bags) at(s,d,()=>box('#f45622',0,0,1.15,.95))
    for(const [row,cluster] of clusters.entries()){
      for(let i=1;i<cluster.length;i++){
        const age=game.powers.pickupAge(row,i-1,visualTick)
        if(age<tune.pickupRespawn && (reduce || age<0 || age>=tune.pickupPop))continue
        at(cluster[0],cluster[i],()=>{
          if(age>=tune.pickupRespawn){
            box('#962ef2',0,-.36,1.16,.93)
            box('#34ffcc',.45,-.91,.28,.48)
            ctx.fillStyle='white';ctx.font='bold .82px Arial';ctx.fillText('?',-.22,-.53)
          }else{
            const u=age/tune.pickupPop,r=.28+1.05*u
            ctx.globalAlpha=1-u
            for(let j=0;j<6;j++){
              const angle=j*Math.PI/3+i*.21
              box(j%2?'#bffff6':'#ffcd56',Math.cos(angle)*r,-.9+Math.sin(angle)*r,.16,.15)
            }
          }
        })
      }
    }
    for(const b of game.powers.barriers)if(b.life)for(const side of [-1,1]){
      const edge=side*7.2,gap=b.d+side*2
      at(b.s,(edge+gap)/2,()=>box('#ff423a',0,0,Math.abs(edge-gap),.94))
    }
    for(const b of game.powers.shots) if(b.life) at(b.s,b.d,()=>box('#ff3553',0,-.41,1.32,.84))
    for(const b of game.powers.traps) if(b.life) at(b.s,b.d,()=>box('#24fddd',0,0,2.6,.18))
    if(parade)for(const side of [-1,1])at(game.road.length,side*6.1,()=>{
      ctx.rotate(side*(.14+.17*Math.sin(elapsed*8)))
      box('#dceefa',0,0,.1,3.35)
      for(let x=0;x<6;x++)for(let y=0;y<4;y++)box((x+y)%2?'#15243b':'#fff6df',-side*(.17+x*.25),-2.35-y*.25,.25,.25)
    })
    for(const a of game.field.slice().sort((a,b)=>dir*(b.s-a.s))){
      if(preview && !inspect && a.id)continue
      const paradeSlot=parade?game.standings.findIndex(row=>row.id===a.id):-1
      if(parade && paradeSlot<0)continue
      const color='#'+roster[a.body].color.toString(16).padStart(6,'0')
      const packing=game.result && !game.fullField && game.result.place!==1
      if(packing && a.id===0){
        const load=ease(clamp((elapsed-.65)/1.04,0,1))
        const zip=ease(clamp((elapsed-.16)/.72,0,1))
        at(s+2.8*load,d,()=>{
          box('#182a3f',0,.11,2.54,.21);box('#ecaf35',0,-.08,2.34,.14)
          for(let j=-3;j<=3;j++)box('#8198a7',j*.31,-.1,.16,.08)
          if(zip<.98){
            box(color,0,-.26,1.81*(1-zip),.76*(1-zip))
            box('#fff5df',0,-.26-.76*(1-zip),.79*(1-zip),.54*(1-zip))
          }
          const scale=.1+.9*zip
          ctx.translate(0,-.18-.23*Math.sin(Math.PI*load));ctx.scale(scale,scale)
          box('#'+roster[a.driver].color.toString(16).padStart(6,'0'),0,0,1.22,.86)
          for(const side of [-1,1])box('#243951',side*.35,0,.075,.86)
          box('#fff4de',.2,-.31,.31,.23)
        })
        continue
      }
      if(!a.active && !parade){
        const i=game.judge.packed.indexOf(a.id)
        if(!game.fullField && i>=0 && (game.result?.place===1 || game.judge.packed.at(-1)===a.id))at(s+(game.result?.place===1?i*1.8:0),d+(game.result?.place===1?2:0),()=>{
          box('#0b1732',0,-.95,.38,.16)
          box('#'+roster[a.driver].color.toString(16).padStart(6,'0'),0,0,1.23,.98)
          for(const side of [-1,1])box('#253550',.38*side,0,.085,.98)
        })
        continue
      }
      const boarding=game.result?.place===1 && a.active?2.8*ease(clamp(elapsed/arrive,0,1)):0
      let atS=mix(a.prev,a.s,alpha)-.87+boarding,atD=mix(a.lateral,a.d,alpha)
      if(parade) [atS,atD]=paradePosition(game.road.length,paradeSlot,game.standings.length,elapsed)
      at(atS,atD,()=>{
        if(preview && !inspect)ctx.scale(1.18+(reduce?0:.17*Math.cos(clock/760)),1.24)
        if(!reduce && a.power.wave)ctx.rotate((a.power.side*.024+a.power.push*.011)*shoveWeight(a.power.wave))
        box('#15243b',0,0,2,.23)
        for(const side of [-1,1]){
          box('#101729',side*.81,0,.46,.86)
          box('#cad9ec',side*.81,-.2,.29,.42)
        }
        box(color,0,-.34,1.66,.78)
        box('#fff5d6',0,-.68,1.66,.16)
        box(['#dc5b26','#7892b8','#ffdeaf','#12193a'][a.driver],0,-1.11,.78,.7)
        for(const side of [-1,1]){
          box('#ff3120',side*.525,-.52,.24,.14)
          box(a.driver===1?'white':color,side*.32,-1.72,a.driver===1?.66:.23,.24)
          if(!a.power.freeze && (a.effect===0 || a.flying || a.power.coffee || a.power.belt))box('#ff9a1f',side*.51,.34,.17,.7)
        }
        if(a.power.swap || game.field.some(o=>o.active && o.power.swap && o.power.swapTarget===a.id))
          box('#ffbd55',0,.09,2.4,.13)
        else if(a.power.pop || a.power.immunity)box('#7afcff',0,.06,2.4,.08)
        if(a.power.slip)for(const side of [-1,1])box('#ddffff',side*.71,.48,.1,.5)
        if(a.power.bubble || a.braced){
          ctx.strokeStyle=a.braced?'#cf91ff':'#7efcff';ctx.lineWidth=.084
          ctx.beginPath();ctx.arc(0,-.87,1.36,0,Math.PI*2);ctx.stroke()
        }
        if(a.power.pulse){
          const fraction=clamp((tune.pulse-a.power.pulse)/14,0,1)
          ctx.strokeStyle='rgba(255, 110, 171, '+Math.min(.92,a.power.pulse/11)+')';ctx.lineWidth=.28
          ctx.beginPath();ctx.arc(0,-.87,reduce?tune.radius:.95+(tune.radius-.75)*ease(fraction),0,Math.PI*2);ctx.stroke()
        }
        if(a.power.coffee)for(let j=0;j<6;j++)for(let row=0;row<2;row++)
          box((j+row)%2?'#ffdc63':'#2d2640',(j-2.5)*.255,-.73-.128*row,.25,.124)
        if(game.powers.shots[a.id].life){
          box('#352048',0,-1.49,.68,.43)
          box('#8b60b6',0,-1.64,.5,.28)
          box('#ffbf4f',0,-1.78,.32,.09)
        }
        const extension=gearExtension(a,visualTick,reduce)
        if(extension>0){
          ctx.save()
          ctx.scale(extension,extension)
          for(const side of [-1,1]){
            if(a.driver===0){
              box('#ff9a1e',side*1.1,-.29,.63,.17)
              box('#fff5d0',side*1.37,-.29,.1,.36)
              for(let i=0;i<3;i++)box(i%2?'#1e2f4a':'#fff5d0',side*(.88+i*.164),-.4,.16,.12)
            }else if(a.driver===1){
              box('#ffc14d',side*1.16,-.11,.47,.67)
              box('#ee5024',side*1.16,.04,.49,.28)
              box('#ffe7a5',side*1.16,.02,.26,.15)
            }else if(a.driver===2){
              box('#fdb443',side*1.02,-.34,.53,.42)
              box('#253346',side*1.02,-.55,.37,.15)
            }else{
              box('#2b5070',side*1.05,-.07,.39,.46)
              box('#82faff',side*1.1,.045,.48,.13)
              box('#d8fbff',side*1.21,-.1,.16,.32)
            }
          }
          if(a.driver===2)box('#ffe078',0,-.91,2.39,.24)
          ctx.restore()
        }
        if(a.power.wave){ctx.fillStyle='yellow';ctx.font='bold .65px Arial';ctx.fillText(Math.abs(a.power.side)>Math.abs(a.power.push)?(a.power.side>0?'→':'←'):a.power.assisted?'↑':'↓',-.2,-2.4)}
        if(a.power.drag) box('#a44213',0,-.47,1.54,1.22)
        if(a.power.freeze){
          box('#50c9ff77',0,.06,2.56,1.95)
          box('#bcf4ffbb',0,-1.8,2.38,.08)
          ctx.strokeStyle='#daffff';ctx.lineWidth=.036
          ctx.beginPath()
          ctx.moveTo(-.98,-1.67);ctx.lineTo(-.46,-1.11);ctx.lineTo(-.64,-.77);ctx.lineTo(-.25,-.46)
          ctx.moveTo(.88,-1.57);ctx.lineTo(.36,-.98);ctx.lineTo(.58,-.59)
          ctx.stroke()
        }
      },a.height+game.road.ramp(a.s,a.d))
    }
  }
  return {canvas,paint,resize(w:number,h:number){ canvas.width=w; canvas.height=h },dispose(){canvas.remove()}}
}
