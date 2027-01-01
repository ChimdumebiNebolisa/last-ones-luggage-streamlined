import * as T from 'three'
import { Parts,buggy } from './art.ts'
import { roster,type Race } from './sim.ts'
import { pool } from '../three/kit.ts'
const pi=Math.PI,navy=0x11233f,black=0x071327,silver=0x9ab8cc,gold=0xffb91c,cream=0xfff4d9,red=0xff4127,blue=0x1254bf,ice=0x4cddff
const unit=(t:number)=>Math.min(1,Math.max(0,t))
function ramp(t:number,a:number,b:number){const u=unit((t-a)/(b-a));return u*u*(3-2*u)}
function sign(label:string,w:number,h:number,bg:string,fg:string){
  const c=document.createElement('canvas')
  c.width=1024;c.height=Math.round(1024*h/w)
  const g=c.getContext('2d')!
  g.fillStyle=bg;g.fillRect(0,0,1024,c.height)
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle'
  g.font='900 '+Math.round(c.height*.84)+'px Barlow, Arial Black, Arial'
  g.fillText(label,512,c.height*.57,928)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const labelMesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}))
  labelMesh.rotation.y=pi
  return labelMesh
}
function makeCase(id:number){
  const tote=new T.Group(),lid=new T.Group(),eyes=new T.Group(),p=new Parts(),color=roster[id].color
  p.box(color,0,-.21,0,2.55,.52,2.92,.16)
  p.box(navy,0,0,0,2.58,.14,2.96,.05)
  for(const side of [-1,1]){
    p.rod(black,side*.86,0,-1.51,.19,.26,pi/2)
    p.box(navy,side*.88,-.21,0,.18,.55,2.96,.07)
    p.box(silver,side*.47,0,1.59,.14,.2,.36,.05)
  }
  p.box(navy,0,0,1.77,1.15,.24,.18,.07)
  tote.add(p.mesh(),lid)
  lid.position.z=1.47
  p.box(color,0,.26,-1.47,2.55,.49,2.92,.15)
  for(const side of [-1,1]){
    p.box(navy,side*.88,.27,-1.47,.18,.54,2.95,.055)
    p.box(gold,side*.88,.57,-1.92,.32,.07,.37,.03)
    p.box(navy,side*.88,.608,-1.92,.18,.025,.21)
    p.box(cream,side*1.07,.51,-.22,.23,.05,.22,.04)
    if(id===0){
      p.ball(0x882c16,side*.72,.09,-.03,.36,.22,.34)
      p.ball(cream,side*.72,.28,-.02,.22,.09,.23)
    }else if(id===2)p.ball(0x8575ae,side*1.15,.19,-.27,.36,.23,.42)
  }
  p.box(navy,0,.53,-1.14,1.52,.16,1.04,.1)
  p.box(cream,0,.54,-2.27,.96,.07,.38,.04,0)
  p.box(red,0,.59,-2.23,.64,.035,.075)
  if(id===1 || id===3)p.box(id===1?red:gold,0,.72,-1.69,.51,.35,.25,.1)
  else p.ball(navy,0,.64,-1.68,id===0?.13:.23,.14,.17)
  lid.add(p.mesh(),eyes)
  for(const side of [-1,1]){
    p.ball(cream,side*.32,0,0,.27,.16,.385)
    p.ball(black,side*.28,.135,.005,.164,.12,.25)
    p.ball(0xffffff,side*.28+.04,.233,.12,.062)
  }
  eyes.position.set(0,.66,-1.14);eyes.add(p.mesh())
  return {tote,lid,eyes}
}
export function departures(sky:T.Texture,spot:T.Texture){
  const apron=new T.Scene(),air=new T.Scene(),camera=new T.PerspectiveCamera(44,16/9,.08,265)
  const skyCopy=sky.clone()
  skyCopy.repeat.set(.91,.67);skyCopy.offset.set(.04,.33);skyCopy.needsUpdate=true
  for(const stage of [apron,air]){
    stage.background=skyCopy
    const key=new T.DirectionalLight(0xffdfaa,2.45),rim=new T.DirectionalLight(0x9fcaff,1.5)
    key.position.set(6,9,-7);rim.position.set(-3,4,6)
    stage.add(key,rim,new T.HemisphereLight(0xfff6e7,0x84a2d7,1.84))
  }
  const deck=new T.Group(),p=new Parts(),slats=new T.Group()
  apron.add(deck,slats)
  const cases=roster.map((_,i)=>makeCase(i)),cars=roster.map((_,i)=>buggy(i,spot))
  for(const c of cars){
    c.marker.visible=c.reaction.visible=c.shield.visible=c.film.visible=c.trunk.visible=c.pulse.visible=c.flames.visible=false
    c.body.position.y=.861;c.steering.position.y=.443
    apron.add(c.group)
  }
  const patches=cases.map(c=>{
    const shadow=pool(spot,0x01081d,4.6,4,.91,false);apron.add(c.tote,shadow);return shadow
  })
  // Airside baggage line. Its shutter, sign and conveyor all share the same set.
  for(let i=-7;i<=8;i++){
    p.box(0x6c879e,i*4,-.98,0,3.98,.24,26)
    p.box(navy,i*4,1.62,7,3.98,5,.21)
    p.box(0x30629a,i*4,2.52,6.81,3.81,2.67,.1)
    p.box(0x588ab6,i*4,3.5,6.76,3.81,.53,.06)
    p.box(gold,i*4,.63,6.8,3.98,.11,.11)
    p.box(cream,i*4,4.16,7,3.98,.23,.5)
    p.box(0x1868ab,i*4,5.2,7,.18,2,.23)
    p.box(silver,i*4,5.95,7,3.99,.17,.23)
    p.box(0x447598,i*4,4.8,7,3.99,.09,.13)
  }
  for(const z of [-1,1]){
    p.box(navy,0,-.46,z*2.04,36,.74,.28)
    p.box(gold,0,-.13,z*2.04,36,.19,.27)
    for(let i=-17;i<=17;i++)p.box(black,i,-.45,z*2.19,.36,.46,.03,0,-.48)
  }
  deck.add(p.mesh())
  for(let i=-27;i<=27;i++){
    p.box(0x354d67,i*.6,-.097,0,.58,.19,3.99,.04)
    for(const s of [-1,1])p.box(ice,i*.6,.004,1.79*s,.27,.015,.085)
  }
  slats.add(p.mesh())
  const shutter=new T.Group(),entry=new T.Group()
  entry.position.x=-4.2
  for(const s of [-1,1]){
    p.box(cream,0,2.12,s*2.27,3.3,4.65,.5,.15)
    p.box(blue,1.68,2.1,s*2.27,.19,4.32,.45,.08)
    p.box(gold,1.8,2.12,s*2.27,.05,3.92,.13)
    p.ball(red,.7,4.91,s*1.85,.17,.26,.17)
  }
  p.box(cream,0,4.21,0,3.4,1.3,4.98,.17)
  p.box(black,-1.65,1.74,0,.1,3.64,4.25)
  p.box(navy,1.72,4.22,0,.15,1.11,4.38,.07)
  entry.add(p.mesh(),shutter);apron.add(entry)
  for(let i=0;i<10;i++)p.box(i===0?gold:0x47739d,1.45,i*.37+.175,0,.21,.36,4.1,.04)
  shutter.add(p.mesh())
  const boards=['PACKED','ON BOARD','BAG DROP'].map((s,i)=>{
    const a=sign(s,4.13,.93,i===0?'#cd281e':'#102345',i===0?'#fff8dd':'#ffd341')
    a.rotation.y=pi/2;a.position.set(1.81,4.21,0);entry.add(a)
    return a
  })
  const marquee=sign('009    DEPARTURES     \u279c',7.6,.86,'#0c203f','#ffce39')
  marquee.position.set(2,2.46,6.64);apron.add(marquee)
  const belt=sign('BAGGAGE   \u279c',4.46,.72,'#0c203f','#ffce39')
  belt.position.set(-.01,4.2,-2.51);belt.scale.x=.69;entry.add(belt)
  // Runway and airport skyline.
  const jet=new T.Group(),gear=new T.Group(),surface=new T.Group(),terminal=new T.Group()
  const jetShadow=pool(spot,navy,17,12,.88,false)
  air.add(jet,jetShadow,surface,terminal)
  air.fog=new T.FogExp2(0x9ac9df,.0097)
  p.box(0x425774,0,-.37,0,320,.72,155)
  for(let i=-15;i<16;i++){
    p.box(cream,7*i,.013,0,3.42,.024,.22)
    for(const s of [-1,1]){
      p.box(cream,7*i,.01,s*7.9,6.98,.03,.15)
      p.box(gold,7*i,.02,s*9,6.98,.04,.17)
      p.rod(navy,i*7,.18,s*10,.1,.35)
      p.ball(ice,i*7,.4,s*10,.17)
      if(i%5===0)for(let j=0;j<5;j++)p.box(cream,i*7,.02,s*(2+.74*j),3,.025,.44)
    }
  }
  surface.add(p.mesh())
  for(let i=-30;i<=30;i++){
    const h=2*Math.sin(i*.93)+5
    p.box(0x627ca4,i*8,h*.5,-36,7.98,h,9)
    for(let j=0;j<5;j++)p.box(0x183e66,i*8+j*1.55-3,h-.94,-31.4,1.43,1.29,.3)
    p.box(0xd2e7ef,i*8,h+.05,-36,8.12,.32,10)
    p.box(0x315aa3,i*8,h-2,-31.45,8,.22,.17)
    if(i%7===0){
      p.rod(cream,i*8,5,-24,1.27,10)
      p.rod(blue,i*8,10,-24,2.72,.57)
      p.rod(navy,i*8,11,-24,2.47,1.4)
      p.rod(cream,i*8,11.84,-24,2.8,.39)
      p.rod(red,i*8,12.9,-24,.094,2)
      p.ball(gold,i*8,14,-24,.21)
    }
    if(i%4===0)for(let q=0;q<3;q++)p.ball(0xfbf6ec,i*9+q*2.7,11+8*Math.sin(i*1.47)+q,-64-(i%4)*5,7-q,3+.8*q,5)
  }
  terminal.add(p.mesh())
  // Rounded fuselage with a wraparound windscreen and swept wing planforms.
  function hull(c:number,x:number,y:number,z:number,rx:number,ry:number,rz:number){
    p.part(new T.SphereGeometry(1,36,24).scale(rx,ry,rz),c,x,y,z)
  }
  hull(cream,0,2.32,0,6.15,1.54,1.56)
  hull(blue,-.02,1.95,0,5.96,1.28,1.54)
  hull(navy,4.73,2.86,0,1.03,.43,.93)
  hull(cream,4.53,3.17,0,.92,.36,.84)
  p.box(cream,5.72,2.92,0,.11,.66,.084,.025,.28)
  p.box(red,-4.68,3.65,0,1.74,3.47,.29,.14,.38)
  p.box(gold,-5.16,4.89,0,1.77,.33,.32,.07,.01)
  p.box(navy,-5.31,5.24,0,1.72,.35,.35,.09)
  function foil(x:number,y:number,z:number,width:number,length:number,angle:number,color:number){
    p.part(new T.BoxGeometry(width,.17,length),color,x,y,z,0,angle)
  }
  const rotors:T.Group[]=[]
  for(const s of [-1,1]){
    p.ball(cream,-4.7,3.97,s*.16,.5,.51,.05)
    p.box(red,-4.7,3.97,s*.23,.63,.14,.03,.009,.32)
    for(let j=-4;j<=4;j++){
      const x=.79*j+.31,z=1.56*Math.sqrt(1-(x/6.15)**2-.096)
      if(s===1 && j===3)continue
      p.ball(navy,x,2.83,z*s,.21,.275,.087)
      p.ball(0x409ac3,x+.04,2.88,(z+.041)*s,.142,.163,.065)
    }
    foil(-.61,2,s*3.66,2.48,6.1,-s*.34,cream)
    foil(-.62,1.91,s*3.67,2.15,6,-s*.34,blue)
    foil(-4.92,2.75,s*1.55,1.48,2.94,-s*.29,blue)
    p.box(red,-1.6,2.39,6.5*s,1.68,.86,.14,.06,.17,.28*s)
    p.ball(s>0?red:ice,-.61,2.16,6.43*s,.14)
    p.box(navy,.53,1.78,3.25*s,.68,.84,.18,.08)
    p.rod(red,.73,1.36,s*3.25,.768,1.96,pi/2)
    p.rod(navy,-.36,1.36,s*3.25,.57,.29,pi/2)
    p.ring(cream,1.77,1.36,s*3.25,.685,.11,0,pi/2)
    p.rod(black,1.75,1.36,s*3.25,.625,.15,pi/2)
    jet.add(p.mesh())
    const rotor=new T.Group()
    rotor.position.set(1.852,1.36,s*3.25);rotors.push(rotor)
    for(let a=0;a<pi-.01;a+=pi/9)p.box(silver,0,0,0,.035,.053,1.14,0,0,a)
    p.ball(navy,.04,0,0,.175)
    rotor.add(p.mesh());jet.add(rotor)
    const id=sign('009',1.52,.48,'#114ab6','#ffdf53')
    id.rotation.y=s===1?0:pi;id.position.set(.36,2.06,s*1.586);jet.add(id)
  }
  for(const [x,z] of [[3.46,0],[-1,1.22],[-1,-1.22]]){
    p.rod(silver,x,.99,z,.102,1.22)
    for(const d of [-1,1]){
      p.rod(black,x,.373,z+.16*d,.375,.27,0,pi/2)
      p.rod(silver,x,.37,z+.302*d,.21,.022,0,pi/2)
    }
  }
  gear.add(p.mesh());jet.add(gear)
  const windowSeat=new T.Group()
  windowSeat.position.set(2.68,2.8,1.325);windowSeat.rotation.y=.123
  p.box(cream,0,0,0,1.21,1.5,.14,.07)
  p.box(0x304668,0,0,.076,1.07,1.39,.112,.054)
  p.box(black,0,0,.134,.943,1.24,.08,.038)
  p.box(blue,0,-.58,.376,1.08,.15,.36,.07)
  windowSeat.add(p.mesh());jet.add(windowSeat)
  const guests=cars.map((c,i)=>{
    const head=c.head.clone()
    head.position.set(-.035,.051,.315);head.scale.setScalar(.71)
    const torso=new T.Group(),wave=new T.Group()
    p.ball(roster[i].color,-.04,-.422,.283,.31,.275,.15)
    p.box(cream,-.04,-.338,.411,.39,.055,.037,.016)
    p.ball(cream,-.28,-.447,.46,.11,.092,.11)
    torso.add(p.mesh(),wave)
    p.rod(roster[i].color,0,.117,0,.067,.229)
    p.ball(cream,0,.24,0,.109,.136,.089)
    p.ball(cream,-.095,.18,0,.051,.076,.052)
    wave.add(p.mesh());wave.position.set(.312,-.45,.46)
    windowSeat.add(head,torso);return {head,torso,wave}
  })
  function aim(x:number,y:number,z:number,a:number,b:number,c:number,fov=42){
    camera.position.set(x,y,z);camera.lookAt(a,b,c)
    camera.fov=Math.max(fov,360/pi*Math.atan(Math.tan(fov*pi/360)*1.45/camera.aspect))
    camera.updateProjectionMatrix()
  }
  function render(renderer:T.WebGLRenderer,game:Race,t:number,aspect:number){
    camera.aspect=aspect
    const win=game.result!.place===1
    // Boarding, baggage, window and runway are consecutive parts of the same flight.
    if(win){
      const f=t*30
      t=f<30?f*1.07/30:f<76?1.07+(f-30)*1.38/46:f<107?2.45+(f-76)/31:3.45+(f-107)*3.5/106
    }
    if(win && t>=2.45){
      const u=unit((t-3.45)/3.5),lift=unit((u-.22)/.78)
      const distance=u*59+u*u*32,h=lift*lift*11.2
      jet.position.set(0,h,0)
      jet.rotation.z=.23*ramp(u,.19,.53)-.046*ramp(u,.78,1)
      jet.rotation.x=.092*ramp(u,.72,1)
      const retract=ramp(u,.52,.86)
      gear.position.y=1.7*retract;gear.scale.y=1-.77*retract;gear.visible=retract<.985
      jetShadow.position.set(-h*.45,.061,0);jetShadow.scale.setScalar(1+.055*h)
      ;(jetShadow.material as T.MeshBasicMaterial).opacity=.85/(1+h)
      surface.position.x=-(distance%35)
      terminal.position.x=-distance
      for(const rotor of rotors)rotor.rotation.x=-t*25
      const greet=unit(t-2.45)
      guests.forEach(({head,torso,wave},i)=>{
        head.visible=torso.visible=i===game.player.driver
        wave.rotation.z=.44*Math.sin(16*greet)-.13
        head.rotation.set(-.13+.16*Math.sin(2*pi*greet),pi+.51*(1-ramp(greet,0,.49)),.16*Math.sin(pi*greet))
      })
      if(t<3.45)aim(3.17+greet*.6,2.72,3.86+greet*1.09,2.6,2.81,1.6,41)
      else aim(10-u*16,h*.89+3.8,14.6+u*3,1,h+2.52,0,41)
      renderer.render(air,camera)
      return
    }
    const hero=game.player
    for(const c of cars)c.group.visible=false
    for(const c of cases)c.tote.visible=false
    for(const s of patches)s.visible=false
    const ride=cars[hero.body],pilot=cars[hero.driver]
    if(pilot.rider.parent!==ride.body){
      for(const c of cars){c.rider.removeFromParent();c.steering.removeFromParent()}
      ride.body.add(pilot.rider,pilot.steering)
    }
    ride.group.visible=!win || t<1.07
    ride.group.scale.setScalar(1)
    const loading=win && t>=1.07
    boards.forEach((a,i)=>a.visible=i===(loading?2:win?1:0))
    const shift=win?loading?(t-1.07)*8.43:t*6.7:5.78*ramp(t,1.32,2.72)
    slats.position.x=-shift%.6
    shutter.position.y=3.76*(1-ramp(t,win?2.21:2.45,win?2.43:2.67))
    function bag(id:number,x:number,scale:number,tip:number,open:number,bounce:number){
      const {eyes,tote,lid}=cases[id],s=patches[id]
      tote.visible=s.visible=true;tote.scale.setScalar(scale)
      const rad=tip*pi/2
      tote.position.set(x,scale*(.5*Math.cos(rad)+1.71*Math.sin(rad))+bounce,0)
      tote.rotation.set(-rad,tip*.18*Math.sin(8*t+id),.04*Math.sin(10*t)*tip)
      lid.rotation.x=open*1.69
      eyes.scale.z=1-.96*Math.exp(-Math.pow((t-1.42-id*.035)/.052,2))
      s.position.set(x,.03,0);s.scale.setScalar(scale)
    }
    if(!win){
      const fold=ramp(t,.31,.952),tip=ramp(t,.92,1.26),pop=Math.max(0,Math.sin(pi*unit((t-.88)/.43)))*.56
      const x=-shift+1.24
      bag(hero.driver,x,1-.33*tip,tip,1-ramp(t,.66,.974),pop+.13*Math.sin(unit((t-1.31)/.24)*pi))
      ride.group.position.set(x,.54+.38*Math.sin(fold*pi)-fold*.065,0)
      ride.group.scale.setScalar(1-.97*fold);ride.group.visible=fold<.995
      ride.group.rotation.set(0,-.19+.19*fold,0)
      ride.shade.visible=false
      for(const w of ride.wheels){w.rotation.z=fold*1.41;w.position.y=.398+.37*fold}
      pilot.head.rotation.set(.18*Math.sin(t*8),-.22-.51*Math.sin(t*7),-.18*fold)
      const push=.45*(1-ramp(t,-.24,.79))
      const look=1.24-shift*.74,wide=ramp(t,1.29,2.43)
      aim(look+3.38+wide*3.11,3.03+.52*wide,-6.16-push-wide*.71,look-.71,1.91+.06*wide,0,45)
    }else{
      if(!loading){
        ride.shade.visible=true;ride.shade.position.y=.03
        ride.group.position.set(2.53-shift,.013,0)
        ride.group.rotation.set(0,pi/2,0)
        for(const w of ride.wheels){w.rotation.set(-shift/.39,0,0);w.position.y=.399}
        pilot.head.rotation.set(.06*Math.sin(11*t),-1.22*ramp(t,.78,.31),-.13*Math.sin(t*7))
        aim(3.93-2.2*t,2.64,-6.72,1.58-4.61*t,1.74,0,46)
      }else{
        const q=t-1.07
        game.judge.packed.forEach((idx,i)=>{
          const x=1.16+i*2.07-shift
          if(x> -4.56)bag(game.field[idx].driver,x,.595,1,0,.09*Math.abs(Math.sin(q*10+i)))
        })
        aim(4.6-q*2.06,2.24+.84*q,-7.12,1.68-3.49*q,1.97,0,45)
      }
    }
    renderer.render(apron,camera)
  }
  return {render,scenes:[apron,air],skyCopy}
}
