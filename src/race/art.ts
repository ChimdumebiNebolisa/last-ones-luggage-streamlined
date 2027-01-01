import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { alloy, rubber, shadow, steel, edge, pool, tau, light } from '../three/kit.ts'
import { podiumSlot } from './score.ts'
import { roster } from './sim.ts'
import { arrivalScene,ease,podiumAt,podiumBands,podiumRise,type FinishScene } from './staging.ts'
import { clamp } from './course.ts'

const white=0xfff3d6,red=0xff3618,gold=0xffba29,blue=0x117dfb

// Bake fixed parts into a single vertex-coloured mesh per moving component.
export class Parts {
  parts:T.BufferGeometry[]=[]
  part(g:T.BufferGeometry,c:number,x:number,y:number,z:number,rx=0,ry=0,rz=0){
    const geom=g.index?g.toNonIndexed():g
    if(g!==geom) g.dispose()
    geom.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    const color=new T.Color(c),data=new Float32Array(geom.attributes.position.count*3)
    for(let i=0;i<data.length;i+=3) color.toArray(data,i)
    geom.setAttribute('color',new T.BufferAttribute(data,3))
    geom.deleteAttribute('uv')
    this.parts.push(geom)
  }
  box(c:number,x:number,y:number,z:number,w:number,h:number,l:number,r=0,rz=0,rx=0){
    this.part(r?new RoundedBoxGeometry(w,h,l,1,r):new T.BoxGeometry(w,h,l),c,x,y,z,rx,0,rz)
  }
  ball(c:number,x:number,y:number,z:number,w:number,h=w,l=w){
    this.part(new T.SphereGeometry(1,12,8).scale(w,h,l),c,x,y,z)
  }
  rod(c:number,x:number,y:number,z:number,r:number,h:number,rz=0,rx=0){
    this.part(new T.CylinderGeometry(r,r,h,12),c,x,y,z,rx,0,rz)
  }
  ring(c:number,x:number,y:number,z:number,r:number,t:number,rx=0,ry=0,arc=tau){
    this.part(new T.TorusGeometry(r,t,7,16,arc),c,x,y,z,rx,ry)
  }
  mesh(mat:T.Material=alloy(.43,.14)){
    const geo=mergeGeometries(this.parts)
    for(const g of this.parts) g.dispose()
    this.parts=[]
    return new T.Mesh(geo,mat)
  }
}
export function suitcase(p:Parts,c:number,x=0,y=0,z=0){
  p.box(c,x,y,z,1.13,.86,.56,.13)
  p.box(shadow,x,y+.5,z,.38,.15,.12,.03)
  for(const side of [-1,1]){
    p.box(0x172436,x+side*.36,y,z,.08,.88,.575)
    p.box(gold,x+side*.36,y+.11,z+.29,.13,.14,.04)
    p.box(white,x+side*.2,y-.2*side,z+.29,.22,.14,.016,0,side*.34)
    p.rod(rubber,x+side*.41,y-.44,z,.08,.1,0,Math.PI/2)
  }
}
export function serviceBay(){
  const p=new Parts()
  p.box(0x334760,0,-.27,0,26,.2,26)
  p.rod(0x15263b,0,-.105,0,2.62,.2)
  p.ring(gold,0,-.04,0,2.5,.05,Math.PI/2)
  for(const side of [-1,1]){
    p.box(0x162740,side*8,3.5,0,.4,8,17)
    p.box(0x1b304a,0,3.5,side*8,16,8,.4)
    for(let i=-3;i<=3;i++){
      p.box(steel,7.7*side,3.5,2*i,.23,8,.17)
      p.box(steel,2*i,3.5,side*7.7,.17,8,.23)
      p.box(0x58879d,side*7.73,3,i*2+1,.08,1.5,1.8)
      p.box(0x58879d,i*2+1,3,side*7.73,1.8,1.5,.08)
    }
    for(const x of [-1,1]){
      p.box(0xff842b,side*4,1.9,x*3.7,.42,4,.51)
      for(let j=0;j<5;j++)p.box(shadow,side*4,.19+j*.28,x*3.7,.44,.15,.53)
      p.box(0x148492,side*2.5,.54,x*5.7,1.8,1.4,.84)
      for(let j=0;j<4;j++)p.box(edge,side*2.5,.28+j*.24,x*5.27,1.65,.047,.04)
    }
    p.box(gold,side*2.9,-.16,0,.076,.015,15)
    p.box(white,side*3.3,-.16,0,.075,.015,15)
  }
  const room=p.mesh(alloy(.7,.12))
  for(const side of [-1,1]){
    p.box(0x73ffec,0,1.7,side*7.53,15.8,.072,.1)
    p.box(0x73ffec,side*7.53,1.7,0,.1,.072,15.8)
    for(const x of [-1,1])p.box(white,side*4,3,x*3.7,.46,1.35,.54)
  }
  room.add(p.mesh(light()))
  room.position.y=400
  return room
}
export function tractor(){
  const p=new Parts()
  p.box(gold,0,.59,0,1.56,.63,2.82,.14)
  p.box(white,0,1.06,.31,1.52,.44,1.49,.08)
  p.box(0x214265,0,1.57,.31,1.39,.72,1.33,.08)
  p.box(white,0,1.98,.31,1.61,.14,1.53,.06)
  p.rod(0xff5815,0,2.12,.31,.113,.17)
  p.box(shadow,0,.49,1.9,.17,.17,1.3)
  p.box(steel,0,.45,3.51,1.6,.22,2.55)
  suitcase(p,blue,0,.99,2.99)
  suitcase(p,red,0,.99,3.89)
  for(const side of [-1,1]){
    p.box(white,side*.48,.78,1.413,.29,.16,.06)
    for(const z of [-.89,.89,2.82,4.2]){
      p.rod(rubber,side*.72,.34,z,.34,.24,Math.PI/2)
      p.rod(steel,side*.72,.34,z,.16,.25,Math.PI/2)
    }
  }
  return p.mesh()
}
function driver(id:number){
  const p=new Parts(),fur=[0xdc5423,0x829ab4,0xf6ddbb,0x14283f][id]
  const [w,h,z]=[[.46,.42,.415],[.405,.415,.391],[.485,.395,.41],[.402,.452,.395]][id]
  p.ball(fur,0,0,0,w,h,z)
  if(id===3)p.ball(0xf2e4d0,0,-.08,-.307,.345,.276,.122)
  for(const side of [-1,1]){
    const x=side*.165,eyeZ=id===3?-.357:-.322
    p.ball(white,x,-.062,eyeZ,.145,.145,.062)
    p.ball(rubber,x,-.051,eyeZ-.059,.042,.058,.016)
    p.ball(white,x-.010,-.034,eyeZ-.071,.010)
    if(!id){
      p.part(new T.ConeGeometry(.218,.46,5),0x7b271a,side*.325,.34,0,0,0,-side*.35)
      p.part(new T.ConeGeometry(.145,.3,5),white,side*.326,.35,-.085,0,0,-side*.35)
      p.box(white,x,.123,-.341,.121,.048,.043,.017,-side*.28)
      p.ball(white,side*.38,-.11,-.13,.115,.128,.14)
    }
    if(id===2) {
      p.ring(gold,side*.455,.24,0,.226,.086,0,.28*side,5.6)
      p.ball(fur,side*.423,-.04,0,.174,.085,.1)
    }
  }
  const smiles=[.145,.093,.177,.115]
  p.box(0x341e26,0,-.211,-.373,smiles[id],id===2?.046:.022,.045,.010)
  if(id!==1){
    for(const side of [-1,1])p.box(0x341e26,side*smiles[id]*.46,-.205,-.369,.039,.020,.039,.008,side*.38)
  }
  p.ball([rubber,gold,0xcb866b,gold][id],0,-.106,-.415,id===1?.11:.074,.051,id%2?.133:.053)
  if(id===1){
    p.rod(shadow,0,.335,0,.41,.14)
    p.rod(white,0,.443,0,.46,.145)
    p.box(rubber,0,.268,-.388,.57,.04,.24,.02)
    p.ball(gold,0,.35,-.408,.077)
  }
  if(id===3)p.ring(red,0,-.292,0,.357,.092,Math.PI/2)
  return p.mesh(alloy(.78,.03))
}
function pilot(id:number){
  const p=new Parts(),head=driver(id)
  const height=[.89,.87,.94,.9][id],width=[.306,.268,.35,.288][id]
  const coat=[0xe8652b,0x163462,0x8764c7,0x122342][id]
  p.ball(coat,0,.445,.067,width,.29,.245)
  for(const side of [-1,1]){
    p.box(0x20314b,side*.15,.3,-.14,.18,.15,.36,.07)
    p.box(white,side*.154,.52,-.125,.062,.277,.058,.028,side*.19)
  }
  if(id===0){
    // Curl around the seat rather than running through the cargo rack.
    for(let i=0;i<12;i++){
      const t=i/11
      p.ball(i===11?white:i%2?0x82351a:0xff7628,.28+.49*Math.sin(t*2.24),.45+.73*Math.sin(t*2.08),.17+t*1.31,.119,.13,.134)
    }
  }
  if(id===3){
    for(let i=0;i<11;i++){
      const t=i/10
      p.box(i%3?red:white,.28+.33*Math.sin(t*2.75),.634+.59*Math.sin(t*2.22),.18+i*.14,.205,.065,.204,.018,.18,-.71*Math.cos(t*2.22))
    }
  }
  const rider=p.mesh(alloy(.84,.02))
  head.position.set(0,height,.025)
  rider.add(head)
  p.ring(rubber,0,0,0,.236,.034)
  p.rod(steel,0,0,0,.03,.449,Math.PI/2)
  p.ball(gold,0,0,0,.06)
  const steering=p.mesh(alloy(.67,.05))
  for(const side of [-1,1]){
    p.ball(coat,side*width,.015,.26,id===1?.121:.095,.109,.204)
    p.ball(id===3?0x162337:coat,side*.268,0,.119,.094,.088,.145)
    p.ball(id===2?shadow:white,side*.236,0,0,.091,.086,.084)
  }
  const grip=p.mesh(alloy(.78,.03))
  steering.add(grip)
  steering.position.set(0,.443,-.383)
  steering.rotation.order='XYZ'
  steering.rotation.x=-.38
  return {head,rider,steering,grip}
}
// The same face designs become complete freestanding mascots in the garage
// and awards ceremony; this is independent of any vehicle or driving animation.
export function standingPilot(id:number){
  const group=new T.Group(),p=new Parts(),head=driver(id)
  const coat=[0xe8652b,0x163462,0x8764c7,0x122342][id]
  const fur=[0xdc5423,0x829ab4,0xf6ddbb,0x14283f][id]
  const pants=[0x263c58,0x162b51,0x493b72,0x18273e][id]
  const width=[.39,.35,.43,.37][id]
  p.ball(coat,0,.93,.03,width,[.38,.45,.38,.43][id],.31)
  for(const side of [-1,1]){
    p.box([0xaa3523,0x274d77,0xa688d6,0x2b4662][id],side*width*.67,1.061,-.18,.132,.37,.095,.029,side*.21)
    p.box(id===2?gold:white,side*.194,.123,-.255,.24,.075,.115,.024)
  }
  p.ball(id===3?white:id===0?white:id===2?0xd5b9ff:0x496381,0,.93,-.223,.225,.29,.075)
  p.box(pants,0,.595,0,.61,.18,.42,.07)
  for(const side of [-1,1]){
    p.ball(pants,side*.19,.38,.03,.14,.27,.15)
    p.ball(id===3?gold:shadow,side*.198,.12,-.075,.172,.12,.235)
  }
  p.box(gold,0,.63,-.242,.13,.08,.052,.018)
  if(id===1){
    for(const x of [-.31,.31])p.box(gold,x,1.195,-.15,.17,.07,.19,.02)
    for(let y=.83;y<1.13;y+=.13)p.ball(gold,0,y,-.305,.035)
  }
  if(id===0)for(let j=0;j<11;j++){
    const t=j/10
    p.ball(j===10?white:j%2?0x82351a:0xff7628,.15+.35*Math.sin(t*1.8),.62+.39*t,.28+.61*t,.115,.12,.14)
  }
  if(id===2){
    p.box(0x402960,0,.89,-.297,.27,.33,.064,.028)
    p.box(gold,-.092,1.015,-.34,.117,.12,.025,.009)
  }
  if(id===3){
    p.box(red,.22,1.21,-.27,.21,.135,.09,.015,-.15)
    p.box(red,.37,1.095,-.27,.115,.36,.075,.02,.42)
  }
  const torso=p.mesh(alloy(.84,.04));group.add(torso)
  head.position.set(0,[1.57,1.61,1.55,1.59][id],-.035);group.add(head)
  const arms=[-1,1].map(side=>{
    p.ball(coat,side*.045,-.16,0,.135,.237,.15)
    p.ball(id===3?fur:id===2?shadow:white,side*.09,-.405,-.018,.12,.128,.135)
    p.box([0xf2843e,0x2c5084,0xbc99e8,red][id],side*.079,-.292,-.065,.19,.065,.166,.015)
    if(id===1){for(const y of [-.21,-.27])p.box(gold,side*.055,y,-.12,.19,.05,.07,.012)}
    const arm=p.mesh(alloy(.77,.03));arm.position.set(side*(width-.035),1.145,0);group.add(arm)
    return arm
  })
  return {group,head,arms}
}

export function gadget(id:number){
  const p=new Parts()
  if(id===0) for(const s of [-1,1]){
      p.part(new T.BoxGeometry(1.93,.139,.78),0xf8521b,s*1.62,.57,.82,0,-.43*s,.17*s)
      p.part(new T.BoxGeometry(1.88,.074,.13),white,s*1.62,.661,.82,0,-.43*s,.17*s)
      p.box(0x123854,s*2.39,1.05,1.16,.107,.62,.81,.035,-.2*s)
      p.box(0x27edff,s*2.43,1.4,1.16,.137,.133,.42)
      p.rod(0x243950,s*1.69,.42,1.03,.28,.98,0,Math.PI/2)
      p.rod(0x75f9ff,s*1.69,.42,1.54,.213,.075,0,Math.PI/2)
    p.box(0xff8e1e,s*.87,.34,.73,1.03,.15,.79,.07,-s*.13)
    p.box(white,s*1.31,.53,.73,.09,.36,.74,.035,-s*.13)
    p.box(0x123454,s*1.14,.33,1.15,.52,.15,.1,.02)
    for(let j=0;j<3;j++) for(let row=0;row<2;row++)
      p.box((j+row)%2?shadow:white,s*(.78+row*.175),.435,.5+j*.22,.163,.044,.209)
  }
  if(id===1) for(const s of [-1,1]){
      p.box(0xb85b23,s*1.67,.37,.28,1.39,.39,1.23,.17,s*.23)
      p.box(0xffc569,s*1.67,.547,.28,1.29,.25,1.12,.12,s*.23)
      p.box(0xfff3b0,s*1.74,.694,.28,.49,.106,.41,.044,s*.23)
      p.box(0xffe39b,s*1.69,.54,.89,1.22,.156,.13,.04,s*.23)
    const x=s*1.04
    p.box(shadow,x,.05,.76,.51,.27,1.02,.07)
    p.rod(0xff9f30,x,.32,.83,.283,1.32,0,Math.PI/2)
    for(const z of [.42,1.27])p.rod(steel,x,.32,z,.307,.17,0,Math.PI/2)
    p.rod(red,x,.32,1.57,.264,.24,0,Math.PI/2)
    p.ring(0x16253e,x,.32,1.7,.186,.06)
    p.rod(0xffe7a5,x,.32,1.69,.136,.06,0,Math.PI/2)
    for(let j=0;j<3;j++)p.box(white,x,.613,.62+j*.2,.19,.027,.062)
  }
  if(id===2){
    p.box(0xffc321,0,-.36,-1.73,2.53,.67,.4,.1,0,.3)
    for(const end of [-1,1]){
      for(let i=0;i<7;i++){
        const x=(i-3)*.442,z=end*(1.58-.083*Math.abs(i-3))
        p.box(0x392359,x,.17,z,.427,.82,.247,.045)
        p.box(0xffb329,x,.56,z,.431,.147,.297,.04)
        p.box(0xe27bff,x,.27,z+end*.135,.303,.085,.046)
      }
      for(let j=0;j<4;j++){
        p.box(0x702ba0,end*1.39,.29,-.92+.61*j,.31,.92,.575,.052)
        p.box(0xffb738,end*1.39,.74,-.92+.61*j,.35,.14,.6,.034)
      }
      for(let z of [-1,1])p.part(new T.ConeGeometry(.258,.72,7),0xffebba,end*1.29,.91,z*1.41,0,0,-end*.29)
    }
    p.box(0xc87623,0,-.69,-1.76,2.63,.15,.51,.065)
    for(const s of [-1,1]){
      p.box(steel,s*.88,-.26,-.93,.25,.25,1.53,.065)
      p.box(gold,s*1.19,-.21,-.86,.35,.32,1.58,.08)
      p.box(shadow,s*1.19,-.16,-.22,.33,.28,.11,.04)
    }
    for(let j=-3;j<=3;j++)p.box(j%2?shadow:0xffdf58,j*.31,-.02,-1.77,.19,.11,.25,.02)
  }
  if(id===3) for(const s of [-1,1]){
    p.box(0x214b6d,s*1.02,-.22,.04,.26,.43,2.03,.055)
    p.box(0x48efff,s*1.08,-.43,0,.31,.13,2.5,.06)
    for(const z of [-1.17,1.18])p.box(0xd4fbff,s*1.08,-.33,z,.28,.11,.48,.052,0,z<0?.43:-.43)
    for(let j=-2;j<=2;j++)p.box(0xd4fbff,s*1.235,-.28,j*.35,.071,.15,.16,.02,s*.24)
    p.box(0xa9f8ff,s*1.02,.12,.78,.17,.45,.56,.032,0,.29)
  }
  return p.mesh()
}
// A single rigid shell with oversized webbing, hardware and a double weight mark.
function heavyCase(p:Parts){
  const ink=0x152336,amber=0xff9b12,lime=0xffd943
  p.box(amber,0,0,0,2.57,1.56,1.1,.18)
  p.box(ink,0,0,0,2.59,1.57,.13,.06)
  for(const side of [-1,1]){
    p.box(ink,side*.85,0,0,.25,1.62,1.15,.045)
    p.box(lime,side*.85,.02,.605,.34,.34,.09,.035)
    p.box(ink,side*.85,.02,.665,.21,.19,.035)
    p.box(lime,side*.85,.04,.692,.07,.14,.04)
    p.box(ink,side*.34,.9,0,.12,.27,.19,.03)
    p.box(ink,side*1.297,0,0,.09,.43,.24,.04)
    for(const y of [-.59,.59]){
      p.box(0xad391d,side*1.14,y,.44,.28,.32,.27,.085)
      p.box(0xffecbd,side*1.14,y,.59,.082,.082,.034,.016)
    }
    for(const x of [.34,.53])p.box(0xffca38,x*side,0,.557,.083,1.24,.07,.03)
  }
  p.box(ink,0,1.05,0,.85,.155,.2,.05)
  p.box(0xd72e1e,0,.03,.595,1.16,.95,.13,.065)
  for(const y of [.25,-.085])for(const side of [-1,1]){
    p.box(white,.194*side,y,.68,.516,.15,.055,.01,.52*side)
  }
  return p.mesh()
}

// A thin soap film. Keep the centre clear so the driver stays readable.
function bubbleFilm(){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{age:{value:0},burst:{value:0},fade:{value:1}},
    vertexShader:`
      varying vec3 n,eye;
      void main(){
        n=normalMatrix*normal;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        eye=-mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 n,eye;
      uniform float age,burst,fade;
      void main(){
        vec3 v=normalize(n);
        float edge=1.-abs(dot(normalize(eye),v));
        float tilt=v.x*.8-v.y*.6;
        float gloss=smoothstep(.35,.86,edge);
        float band=sin(6.*tilt+4.*v.z+age*2.);
        vec3 hue=mix(vec3(.01,.42,.99),vec3(.06,1.,.78),.5+.5*band);
        hue=mix(hue,vec3(1.,.34,.91),smoothstep(.46,1.,-v.y)*.85);
        float arc=smoothstep(.96,.977,dot(v,normalize(vec3(-.53,.61,.54))));
        float shine=arc*(1.-smoothstep(.04,.115,abs(v.z-.54)));
        shine+=smoothstep(.994,.999,dot(v,normalize(vec3(-.28,.74,.60))));
        shine+=smoothstep(.971,.982,dot(v,normalize(vec3(.57,-.62,.54))))*(1.-smoothstep(.01,.055,abs(v.z-.54)));
        float glint=clamp(shine+smoothstep(.69,.85,edge),0.,1.);
        float a=clamp(.09+.78*edge*edge+.54*gloss+shine,0.,1.);
        float breakup=smoothstep(.1,.9,burst);
        a*=1.-breakup;
        vec3 c=mix(hue,vec3(1.),max(glint,smoothstep(.02,.24,burst)*.84));
        gl_FragColor=vec4(c,a*fade);
        #include <colorspace_fragment>
      }`
  })
}
export function iceBlock(p:Parts){
  const shell=new RoundedBoxGeometry(2.8,2.96,3.72,1,.47)
  const pos=shell.attributes.position
  const tint=new T.Color(),colors=[]
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i)
    tint.setHex(y>1.04?0xbcffff:y<-.93?0x0077fe:0x32d7ff)
    tint.multiplyScalar(.8+.2*Math.cos(Math.floor(i/3)*7))
    colors.push(tint.r,tint.g,tint.b)
  }
  shell.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  shell.translate(0,1.51,0)
  const block=new T.Mesh(shell,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.58,depthWrite:false}))
  // A single flake stays legible through the transparent ice.
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const h=[1.46,2.37,1.32,2.1,1.02][i],z=i*.77-1.54
      p.part(new T.OctahedronGeometry(1).scale(.32,h*.63,.42),[0x3ac4ff,0x97ffff,0x14a9ff][i%3],1.36*side,h*.45,z,0,.4,-.31*side)
    }
    if(side>0)for(let i=0;i<6;i++){
      const a=i*tau/6,c=Math.cos(a),s=Math.sin(a)
      p.box(0xffffff,.37*c,1.58+.37*s,side*1.89,.8,.093,.048,0,a)
      for(const dir of [-1,1]){
        p.box(0xffffff,.51*c-.081*dir*s,1.58+.51*s+.081*dir*c,side*1.89,.3,.082,.05,0,a+dir*.77)
      }
    }
    for(const x of [-1,1]){
      p.box(0xb5ffff,.9*x,1.47,1.846*side,.049,1.98,.052)
      p.box(0xf4ffff,.73*x,2.29,1.89*side,.075,.38,.03,0,-.57)
    }
  }
  block.add(p.mesh(light()))
  return block
}
// One shared mesh per moving effect. Clone the finished meshes for each racer.
export function raceEffects(){
  const p=new Parts(),cream=0xfff6dd,ink=0x17213d
  // Espresso cup with a corrugated sleeve and a bean split down the middle.
  p.part(new T.CylinderGeometry(.47,.33,1.05,24),cream,0,0,0)
  p.part(new T.CylinderGeometry(.46,.39,.58,24),0xef6026,0,.01,0)
  p.rod(ink,0,.56,0,.525,.115)
  p.rod(0x7a3926,0,.64,0,.456,.076)
  p.rod(cream,0,.68,0,.39,.035)
  for(const sign of [-1,1]){
    p.ball(ink,0,0,sign*.432,.23,.23,.044)
    p.box(gold,0,0,sign*.485,.071,.29,.019,.009,-.49)
  }
  const cup=p.mesh()
  // The incoming case and its streamer are separate, so the case can roll freely.
  p.box(0xf51c32,0,0,0,1.44,1.07,.86,.15)
  p.box(ink,0,.642,0,.55,.205,.185,.039)
  for(const side of [-1,1]){
    p.box(ink,side*.504,0,0,.129,1.099,.89,.03)
    p.box(0xffdd27,side*.504,0,0,.06,1.119,.917,.021)
    p.box(0x650c22,0,0,side*.438,.65,.88,.049,.018)
    p.box(cream,0,.117,side*.473,.147,.413,.032)
    p.box(cream,0,-.237,side*.473,.151,.141,.031)
  }
  const missile=p.mesh()
  for(const side of [-1,1]){
    p.part(new T.ConeGeometry(.166,3.75,8),0xff541b,side*.37,0,2.12,Math.PI/2)
    p.part(new T.ConeGeometry(.11,3.12,8),0xffec72,side*.37,.11,1.8,Math.PI/2)
  }
  const trail=p.mesh(light())
  // A dark backing keeps the warning readable against both sunset and white clouds.
  for(const sign of [-1,1]){
    for(const z of [-.03,.03]){
      p.box(ink,sign*.42,0,0,1.05,.29,.04,0,.46*sign)
      p.box(0xffdc26,sign*.42,0,z,.98,.15,.024,0,.46*sign)
    }
  }
  const pointer=p.mesh(light())
  // Reusable tape, tread, and independently pulsing directional markings.
  p.box(ink,0,.067,0,2.9,.11,1.99)
  for(let i=0;i<7;i++)p.box(0x16746d,0,.127,-.84+i*.28,2.58,.04,.226)
  for(const side of [-1,1]){
    p.box(0x16ffaf,side*1.367,.18,0,.122,.096,1.995)
    p.part(new T.BoxGeometry(1.48,.065,.28),0x46ff9e,side*.59,.18,0,0,-side*.58)
  }
  const belt=p.mesh(light())
  // Striped safety gates span only the blocked part of the lane.
  p.box(ink,0,.58,0,1,1.16,.34)
  for(const y of [.22,1.01])p.box(0xff4035,0,y,0,1,.24,.38)
  for(let j=0;j<9;j++){
    p.box(j%2===0?0xffbd2c:0x202236,-.444+j*.111,.61,0,.094,.39,.398,0,-.12)
    if(j%2===0)p.box(0xfff3ad,-.444+j*.111,1.235,0,.058,.175,.24)
  }
  const gate=p.mesh(light())
  p.ball(0x005b84,0,.037,0,1.52,.066,1.72)
  p.ball(0x17fde6,0,.075,0,1.42,.057,1.63)
  p.ball(0x0079bd,0,.11,0,1.12,.055,1.35)
  for(let i=0;i<11;i++){
    const a=i*2.4
    p.ball(i%2?0xa9f733:0xc7ffff,1.26*Math.cos(a),.144,1.46*Math.sin(a),.14+.026*(i%4),.114,.193)
  }
  const slick=p.mesh(light())
  // A portal's two rings rotate around a common vertical axis.
  for(let j=0;j<8;j++){
    const a=j*tau/8
    p.part(new T.TorusGeometry(1.88,.072,6,10,.62),0xffffff,0,0,0,Math.PI/2,a)
    p.part(new T.TorusGeometry(1.71,.036,6,10,.62),0xffffff,0,.26,0,Math.PI/2,a+.22)
    p.box(0xffffff,1.85*Math.sin(a),.56,1.85*Math.cos(a),.062,.97,.062)
  }
  const gateLight=p.mesh(new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
  for(let i=0;i<3;i++)for(const sign of [-1,1]){
    p.box(0x03eafa,i*.72,.48,.32*sign,.22,.075,1.04,0,0,0)
    p.part(new T.BoxGeometry(.94,.092,.25),0xe4ffff,i*.72,.59,sign*.37,0,sign*.88)
  }
  const dash=p.mesh(light())
  for(const s of [-1,1]){
    p.part(new T.ConeGeometry(.232,4.1,10),0x02ccff,s*1.69,.42,2.05,Math.PI/2)
    p.part(new T.ConeGeometry(.147,3.26,10),0xfffbd6,s*1.69,.452,1.63,Math.PI/2)
  }
  const exhaust=p.mesh(light())
  for(const s of [-1,1]){
    p.part(new T.ConeGeometry(.255,1.37,9),0xff7b1a,s*1.58,-.42,.3,Math.PI)
    p.part(new T.ConeGeometry(.17,1.04,9),0xfff488,s*1.58,-.29,.3,Math.PI)
  }
  const jump=p.mesh(light())
  return {cup,missile,trail,pointer,belt,gate,slick,gateLight,dash,exhaust,jump}
}

export function buggy(id:number,map:T.Texture){
  const group=new T.Group(),body=new T.Group(),p=new Parts()
  const c=roster[id].color,trim=[white,red,0xffd95a,white][id]
  const {head,rider,steering,grip}=pilot(id)
  const shade=pool(map,0x010817,3.45,4.9,.9,false)
  group.add(shade,body)
  body.add(rider,steering)
  p.box(rubber,0,.411,.372,.86,.55,.16,.07,-.13)
  p.box(trim,0,.631,.412,.72,.086,.116,.029)
  p.box(rubber,0,-.36,0,1.47,.27,2.58,.11)
  p.box(c,0,-.106,0,1.61,.58,2.5,.19)
  p.box(trim,0,.14,-.84,1.41,.12,.66,.055)
  // The airline's winged suitcase. Flat painted pieces share the body draw.
  function emblem(top:boolean){
    const scale=top?.012:.007
    function paint(x:number,y:number,w:number,h:number){
      p.part(new T.PlaneGeometry(w*scale,h*scale),top?0x12233a:white,x*scale,
        top?.204:-.081+y*scale,top?-.84-y*scale:1.257,top?-Math.PI/2:0)
    }
    paint(0,0,26,16)
    paint(0,10,12,4)
    for(const side of [-1,1]){
      paint(side*26,5,20,5)
      paint(side*22,-2,12,4)
    }
  }
  emblem(false)
  if(id===0 || id===3)emblem(true)
  p.box(shadow,0,.158,0,1.16,.18,1.05,.08)
  p.box(steel,0,-.31,-1.29,id===2?1.91:1.61,id===2?.29:.144,.17,.055)
  if(id===1)p.box(red,0,.145,-1.17,1.57,.104,.39,.05,0,-.13)
  if(id===3)for(const side of [-1,1])p.rod(blue,side*.62,.21,-1.09,.14,.18)
  p.rod(steel,0,.31,-.436,.04,.286,0,.38)
  p.box(rubber,0,-.07,-1.24,.76,.21,.042)
  for(let i=-2;i<=2;i++) p.box(edge,i*.125,-.07,-1.267,.032,.17,.03)
  for(const side of [-1,1]){
    p.rod(shadow,side*.58,.49,.42,.048,.87)
    p.rod(steel,side*.58,.48,-.031,.041,1.22,0,.85)
    p.box(white,side*.579,-.042,-1.23,id===3?.43:.295,id===1?.10:.184,.09,.04)
    p.box(red,side*.56,-.015,1.231,.36,.165,.084,.04)
    p.rod(steel,side*.545,-.342,1.255,.115,.36,0,Math.PI/2)
    p.rod(rubber,side*.545,-.342,1.443,.079,.014,0,Math.PI/2)
    p.box(trim,side*.804,-.05,0,.04,.128,1.95)
    p.rod(steel,0,-.432,side*.87,.08,1.71,Math.PI/2)
    for(const end of [-1,1]) p.box(c,side*.803,.017,end*.87,.5,.16,.93,.07)
  }
  p.rod(steel,0,.915,.42,.048,1.19,Math.PI/2)
  if(!id) {
    p.box(0x00a6be,0,.302,.91,1.27,.32,.69,.067)
    p.box(0xcb5823,0,.55,.888,1.04,.219,.59,.048)
    for(const s of [-1,1]) p.box(shadow,s*.34,.41,.92,.076,.54,.715)

  } else if(id===1){
    p.box(c,0,.411,.862,1.44,.72,.78,.144)
    p.box(white,0,.412,1.25,.94,.42,.038,.018)
    for(let i=-1;i<=1;i++) p.ball(0xc37c25,i*.22,.422,1.28,.083,.154,.042)
    p.box(white,0,.797,.873,1.55,.13,.84,.06)
  } else if(id===2){
    p.box(c,0,.273,-.914,1.24,.42,.72,.14)
    for(const s of [-1,1]) p.rod(steel,s*.611,.426,-.95,.065,.61)
    p.box(shadow,0,.24,.886,1.33,.24,.6)
    p.box(gold,0,.382,.95,.8,.062,.35)
  } else {
    p.box(c,0,.34,.96,1.58,.52,.62,.107)
    p.box(white,0,.625,.96,1.65,.12,.71,.05)
    p.box(blue,0,.42,1.269,.31,.23,.065)
    for(const s of [-1,1]){
      p.rod(steel,s*.55,.4,1.19,.105,.41,0,Math.PI/2)
      p.ring(0x91fcff,s*.55,.4,1.4,.094,.029)
      p.rod(0xc3fdff,s*.54,.73,.98,.095,.162)
    }
  }
  for(const side of [-1,1]){
    p.box([0x9e3224,0x9c4d27,0x604093,0x127b80][id],side*.814,-.156,0,.036,.24,1.36)
    p.box(trim,side*.846,-.166,id===2?-.36:.27,.023,.095,id===2?.6:.32)
    p.box([white,0xff9327,0xfee886,0xb7fff2][id],side*1.04,.026,id===0?.66:-.82,.038,.09,.26,.012)
  }
  body.add(p.mesh(alloy(.34,.21)))
  const wheels=[]
  for(const side of [-1,1]){
    p.rod(rubber,0,0,0,.392,.4,Math.PI/2)
    p.ring(0x243146,side*.148,0,0,.313,.08,0,Math.PI/2)
    p.rod(trim,side*.2,0,0,[.227,.186,.268,.245][id],.065,Math.PI/2)
    p.rod(shadow,side*.24,0,0,.14,.039,Math.PI/2)
    for(let i=0;i<6;i++) p.rod(edge,side*.265,.109*Math.sin(i*tau/6),.109*Math.cos(i*tau/6),.023,.017,Math.PI/2)
    const tire=p.mesh(alloy(.81,.11))
    for(const end of [-1,1]){
      const wheel=end===1?tire:tire.clone()
      wheel.position.set(side*.811,.393,end*.87)
      wheels.push(wheel)
      group.add(wheel)
    }
  }
  const shield=new T.Mesh(new T.SphereGeometry(1.93,24,16),new T.MeshBasicMaterial({
    transparent:true,opacity:.22,color:0x42eaff,depthWrite:false}))
  shield.position.y=.83
  group.add(shield)
  const film=new T.Mesh(new T.SphereGeometry(2.08,48,28),bubbleFilm())
  group.add(film)
  const trunk=heavyCase(p)
  trunk.position.set(0,1.56,1.29)
  body.add(trunk)
  // Two stacked, segmented pink compression waves.
  for(const side of [-1,1]){
    p.ring(0xff136c,0,.16*side,0,1,.046,Math.PI/2)
    p.ring(0xfff1f7,0,.2*side,0,1.006,.018,Math.PI/2)
  }
  for(let j=0;j<16;j++){
    const a=j*tau/16
    p.part(new T.ConeGeometry(.055,.33,4),0xff9adf,1.09*Math.sin(a),0,1.09*Math.cos(a),Math.PI/2,a)
  }
  const pulse=p.mesh(new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
  group.add(pulse)
  for(const side of [-1,1]){
    p.part(new T.ConeGeometry(.121,1.5,9),0xffac21,side*.55,-.34,2.14,-Math.PI/2)
    p.part(new T.ConeGeometry(.084,.96,9),0xffffce,side*.55,-.34,1.92,-Math.PI/2)
  }
  const flames=p.mesh(new T.MeshBasicMaterial({vertexColors:true}))
  body.add(flames)
  p.ring(0xfff4c9,0,.057,0,1.34,.032,Math.PI/2)
  const marker=p.mesh(light())
  group.add(marker)
  const reaction=new T.Group()
  for(const side of [-1,1])p.box(0xffdf49,side*.17,0,0,.46,.09,.06,0,side*.63)
  reaction.add(p.mesh(light()))
  group.add(reaction)
  return {group,body,marker,reaction,wheels,head,rider,steering,shade,shield,film,trunk,pulse,flames,grip}
}

// Tied drivers share the same step height and medal color.
export function arrivals(){
  const hall=new T.Group(),p=new Parts(),metal=alloy(),lit=light()
  hall.position.y=600
  p.box(0x172b46,0,-.36,1,72,.65,66)
  p.box(0x0c243e,0,11,5,72,24,1)
  for(let x=-32;x<=32;x+=2){
    p.box(0x254662,x,3.6,4.33,1.88,7.2,.17)
    for(const y of [1,4.8,6.2])p.box(0x152e46,x,y,4.22,2,.08,.12)
  }
  // Layered airport arrivals hall: columns, terminal bench, flight boards and gold riser.
  for(const side of [-1,1]){
    p.box(0x193e63,side*8.4,2,3,1.12,4.8,.95,.05)
    p.box(0x5d8ca0,side*8.9,.55,2,3.3,.24,1.06,.096)
    p.box(0x1d435b,side*8.9,.86,2.46,3.3,.76,.19,.06)
    for(const x of [-1.24,1.24])p.box(0x0d223a,side*8.9+x,.24,2,.26,.56,.81)
    p.box(0x052439,side*4.8,5,3.7,3.74,1.24,.22,.08)
    for(let i=0;i<4;i++)p.box(0xffd359,side*4.8,4.63+i*.18,3.55,3.21,.092,.04)
  }
  p.box(0x214363,0,7.08,2.76,20,.64,5.1,.04)
  for(const side of [-1,1]){
    p.box(0x192f4a,side*6.85,1.53,2.73,1.4,3.06,1.1,.08)
    p.box(0x567588,side*6.85,1.63,2.16,1.24,2.6,.12)
    p.box(0x172f47,side*6.85,1.66,2.07,1.07,2.28,.095)
    p.box(0x46838a,side*6.85,2.39,2.006,.98,.65,.075)
  }
  p.box(0x0f172c,0,.11,-.2,13,.22,3.94,.1)
  for(const z of [-2.12,1.74])p.box(gold,0,.27,z,13,.14,.15)
  hall.add(p.mesh(metal))
  for(const y of [1,5.8])p.box(0x41e7cf,0,y,4,34,.09,.12)
  for(let x=-14;x<=14;x+=2)p.box(0xffd162,x,5.3,3.98,1.4,.15,.12)
  for(const side of [-1,1]){
    p.box(0x91ffe7,side*6.85,3.25,2.13,1.5,.1,.15)
    p.box(0xffdd87,side*5.3,6.73,1,7.3,.09,.25)
  }
  p.box(0x20ffe0,0,5.98,4,12,.16,.17)
  for(const side of [-1,1])p.box(0xffd04e,side*6,3.8,4,.1,4.4,.18)
  hall.add(p.mesh(lit))
  // Self-contained in-game signage, no external art fetch.
  const sign=document.createElement('canvas');sign.width=512;sign.height=128
  const ctx=sign.getContext('2d')!
  const texture=new T.CanvasTexture(sign);texture.colorSpace=T.SRGBColorSpace
  let lastSign=''
  function signFor({mode,title,subtitle,champion}:FinishScene){
    const key=mode+'|'+title+'|'+subtitle
    if(key===lastSign)return
    lastSign=key
    const trim=champion!==undefined?'#ffcc41':mode==='cup'?'#72edc8':mode==='campaign'?'#ff9f6a':'#fff4d6'
    ctx.fillStyle=mode==='cup'?'#0b302e':mode==='campaign'?'#482130':'#0d203a';ctx.fillRect(0,0,512,128)
    ctx.fillStyle=trim;ctx.fillRect(0,0,512,10);ctx.fillRect(0,118,512,10)
    if(mode==='prix'){
      ctx.fillStyle='#0d203a'
      for(let i=0;i<32;i++){ctx.fillRect(i*16,0,8,10);ctx.fillRect(i*16+8,118,8,10)}
    }
    ctx.textAlign='center';ctx.font='900 56px Barlow Condensed, sans-serif';ctx.fillStyle='#fff3d4';ctx.fillText(title.toUpperCase(),256,63,474)
    ctx.font='700 24px Barlow, sans-serif';ctx.fillStyle=trim;ctx.fillText(subtitle.toUpperCase(),256,99,474)
    texture.needsUpdate=true
  }
  signFor(arrivalScene)
  const board=new T.Mesh(new T.PlaneGeometry(7.5,1.88),new T.MeshBasicMaterial({map:texture}));board.position.set(0,4.7,3.87);board.rotation.y=Math.PI;hall.add(board)
  for(let x=-6;x<=6;x+=.375)p.box(0x65788b,x,.23,-.2,.32,.09,3.7)
  const belt=p.mesh(metal)
  hall.add(belt)
  p.box(0x16263d,0,.08,0,.62,.16,.5,.04)
  p.rod(gold,0,.27,0,.11,.27)
  p.part(new T.CylinderGeometry(.34,.145,.43,20,1,true),0xffcd58,0,.57,0)
  p.ring(0xffdf7c,0,.785,0,.34,.026,Math.PI/2)
  for(const side of [-1,1])p.ring(gold,side*.33,.6,0,.14,.033)
  const trophy=p.mesh(metal)
  trophy.visible=false
  hall.add(trophy)
  const bandGeometry=new RoundedBoxGeometry(2.29,.18,2.79,1,.036)
  const steps=roster.map(()=>{
    p.box(0x124a61,0,-.5,0,2.26,1,2.75,.1)
    for(const x of [-.79,.79])p.box(0x09243c,x,-.5,0,.19,1.02,2.78)
    const block=p.mesh(metal)
    const band=new T.Mesh(bandGeometry,new T.MeshBasicMaterial())
    hall.add(block,band)
    return {block,band}
  })
  function show(order:readonly {id:number,place:number}[],t:number,finish:FinishScene,reduce:boolean){
    signFor(finish)
    belt.visible=finish.mode==='arrival'
    belt.position.x=reduce?0:(t*.58)%.375
    trophy.visible=finish.champion!==undefined
    for(const [id,{block,band}] of steps.entries()){
      const slot=order.findIndex(row=>row.id===id)
      block.visible=band.visible=slot>=0
      if(slot<0)continue
      const rank=order[slot].place
      const x=podiumSlot(order,slot)*2.42
      band.scale.x=block.scale.x=order.some((o,i)=>i!==slot && o.place===rank)?2.42/2.29:1
      const h=(1.1+(4-rank)*.36)*podiumRise(finish,t,rank,reduce)
      block.position.set(x,h+.3,0)
      block.scale.y=h
      band.material.color.set(podiumBands[rank-1])
      band.position.set(x,.3+h-.15,0)
      if(id===finish.champion){
        trophy.position.set(x+.82,.3+h,-.86)
        trophy.scale.setScalar(reduce?1:ease(clamp((t-podiumAt(finish)-.22)/.44,.001,1)))
      }
    }
  }
  return {hall,steps,show}
}
