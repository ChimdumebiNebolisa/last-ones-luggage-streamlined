import * as T from 'three'
import { Shell, alloy, light, rubber, shadow, steel, edge, disc, pool, type Point } from './kit.ts'
import { laneX, STEP } from './projection.ts'
import { lift, pilotRole, type Frame } from '../presentation.ts'

// Nose, waist, engine cowl and wing-root intakes are separate tapered lofts.
// The engine bell is concentric with the wake, not with the canopy.
function fuselage(hull:Shell,gloss:Shell,lit:Shell,id:number) {
  const paint=[0xff5319,0x1c58ed,0x89b9e7][id], trim=[0xff9e42,0x79baff,0xd7efff][id]
  const beam=[0xff8a29,0x42aaff,0x8eeaff][id]
  function loft(part:Shell,color:number,x:number,rows:number[][]) {
    let last:Point[]|undefined
    for(const [z,w,floor,top] of rows) {
      const h=top-floor
      const section:Point[]=[[x-w,floor+h*.32,z],[x-w*.82,floor+h*.72,z],
        [x-w*.44,top-h*.04,z],[x,top,z],[x+w*.44,top-h*.04,z],
        [x+w*.82,floor+h*.72,z],[x+w,floor+h*.32,z],[x+w*.67,floor,z],[x-w*.67,floor,z]]
      if(last) part.join(color,last,section)
      else part.face(color,...section)
      last=section
    }
    part.face(color,...last!)
  }
  loft(hull,shadow,0,[[-2.56,.04,.05,.16],[-.75,.48,-.2,.42],[.88,.61,-.26,.52],[1.45,.42,-.22,.38]])
  loft(hull,paint,0,[[-2.64,.025,.1,.15],[-1.8,.25,.08,.45],[-.48,.49,.03,.67],[.46,.53,.04,.63],[1.29,.39,.05,.455]])
  loft(hull,rubber,0,[[-1.94,.04,.34,.436],[-1.26,.265,.42,.72],[-.48,.345,.52,.817],[.29,.25,.56,.698]])
  loft(gloss,0x194772,0,[[-1.87,.045,.412,.47],[-1.26,.238,.5,.747],[-.5,.309,.61,.841],[.19,.225,.59,.723]])
  gloss.face(0x85b8d6,[-.023,.754,-1.24],[-.119,.828,-.68],[-.081,.842,-.64],[.009,.774,-1.13])
  loft(hull,steel,0,[[-.62,.324,.63,.844],[-.568,.326,.63,.852]])
  loft(hull,trim,0,[[.24,.13,.61,.705],[.45,.14,.59,.68],[1.22,.1,.44,.49]])
  for (const s of [-1,1]) {
    const p=(x:number,y:number,z:number):Point=>[x*s,y,z]
    const wing=(color:number,points:Point[],d=.018,rim=shadow)=>hull.plate(color,points,d,rim)
    wing(shadow,[p(.29,.15,-1.41),p(1.58,.054,.14),p(1.78,.02,1.16),p(.48,.12,.83)],.165,rubber)
    wing(steel,[p(.4,.18,-1.25),p(1.58,.08,.165),p(1.77,.055,1.138),p(.48,.15,.74)],.05)
    wing(paint,[p(.42,.225,-1.12),p(1.53,.104,.177),p(1.676,.097,.91),p(.5,.193,.62)],.08)
    wing(trim,[p(.47,.237,-1.063),p(1.527,.114,.19),p(1.55,.114,.298),p(.58,.233,-.74)])
    wing(id?0xb3e5ff:0xffe9d5,[p(.98,.194,-.336),p(1.12,.182,-.16),p(1.28,.153,.80),p(1.13,.165,.765)])
    wing(shadow,[p(.95,.19,.53),p(1.578,.113,.715),p(1.63,.111,.81),p(.93,.192,.63)])
    wing(rubber,[p(.56,.21,.68),p(1.56,.112,.96),p(1.63,.096,1.07),p(.64,.157,.845)],.098)
    lit.face(beam,p(1.23,.076,.997),p(1.54,.055,1.085),p(1.48,.049,1.031),p(1.20,.073,.954))
    loft(hull,rubber,s*.686,[[-.91,.03,.113,.225],[-.38,.175,.056,.356],[.77,.229,-.119,.304],[1.56,.106,-.175,.139]])
    loft(hull,paint,s*.708,[[-.74,.02,.18,.28],[-.25,.128,.181,.399],[.644,.182,.12,.376],[1.49,.048,.053,.19]])
    loft(hull,steel,s*.523,[[.038,.056,.21,.395],[.54,.096,.154,.41],[1.47,.059,-.089,.24]])
    for(let i=0;i<5;i++) hull.box(rubber,s*.70,.398-i*.005,.006+i*.109,.173,.018,.051)
    // Canted stabilisers with a bare leading edge and a cut-away trailing edge.
    const fin=[p(.786,.26,.43),p(1.038,.856,1.09),p(1.056,.895,1.36),p(.818,.18,1.19)]
    const inside:Point[]=fin.map(([x,y,z])=>[x-s*.06,y,z])
    hull.join(edge,fin,inside)
    hull.face(paint,...fin)
    hull.face(paint,...inside)
    lit.face(beam,p(.968,.827,1.128),p(.997,.899,1.36),p(.989,.825,1.346))
    for(let j=0;j<=id;j++) hull.box(edge,s*1.398,.15,.442+j*.092,.173,.018,.037)
    if (id) lit.face(trim,p(.916,.2,-.536),p(1.565,.143,.201),p(1.672,.119,.891),p(1.59,.145,.206))
  }
  for (const [z0,z1,r0,r1,col] of [
    [.91,1.34,.47,.41,shadow],[1.34,1.414,.41,.394,edge],[1.414,1.57,.394,.342,rubber],
    [1.57,1.62,.342,.342,steel],[1.62,1.625,.342,.265,edge],[1.625,1.56,.265,.237,rubber]
  ]) hull.join(col,disc(0,.078,z0,r0,r0),disc(0,.078,z1,r1,r1))
  for (let j=-2;j<=2;j++) hull.box(steel,j*.095,.501-.03*Math.abs(j),1.27,.033,.03,.18)
  lit.face(beam,...disc(0,.078,1.578,.247,.247))
  lit.face(0xfff6db,...disc(0,.078,1.585,.155,.155))
}

export function aircraft(id:number,map:T.Texture) {
  const hull=new Shell(),glass=new Shell(),lit=new Shell()
  fuselage(hull,glass,lit,id)
  const body=new T.Group(), group=new T.Group()
  const enamel=alloy(.31,.34)
  if(id) {
    enamel.emissive.setHex(id===1?0x0e2870:0x173558)
    enamel.emissiveIntensity=.56
  }
  body.scale.set(1.025,1.16,1.17).multiplyScalar(id ? .94 : 1)
  body.add(new T.Mesh(hull.geometry(),enamel),new T.Mesh(glass.geometry(),alloy(.14,.52)),new T.Mesh(lit.geometry(),light()))
  const tint=[0xff6a15,0x117aff,0x42dfff][id]
  const shade=pool(map,0x05091c,5.2,7,1,false), shine=pool(map,tint,1.8,4.8,.7)
  const flare=new T.Sprite(new T.SpriteMaterial({map,color:tint,blending:T.AdditiveBlending,depthWrite:false}))
  shade.position.set(-.21,.177,.64)
  shine.position.set(0,.18,2.29)
  flare.position.set(0,.078,1.72)
  flare.scale.setScalar(1.24)
  body.add(flare)
  const plume=new T.ConeGeometry(.145,1.3,12)
  plume.rotateX(Math.PI/2)
  const jet=new T.Mesh(plume,new T.MeshBasicMaterial({color:id?0xb8f8ff:0xffedc2}))
  jet.position.set(0,.078,2.24)
  body.add(jet)
  const wake=new T.BufferGeometry()
  const vertices=new T.BufferAttribute(new Float32Array(28*2*3),3).setUsage(T.DynamicDrawUsage)
  const colors:number[]=[], indices:number[]=[]
  const glow=new T.Color(tint)
  for(let j=0;j<28;j++) {
    const k=j*2
    for(let i=0;i<2;i++) colors.push(glow.r,glow.g,glow.b,.82*(1-j/27)**2)
    if(j) indices.push(k-2,k-1,k,k,k-1,k+1)
  }
  wake.setIndex(indices)
  wake.setAttribute('position',vertices)
  wake.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const trail=new T.Mesh(wake,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  trail.frustumCulled=false
  group.add(trail,shade,shine,body)
  return {group, update({paths,sample,reduce,run}:Frame) {
    const path=paths[id]
    group.visible=!!path
    if(!path) return
    group.position.y=lift(pilotRole(id,run.pass),run.pass)
    const x=laneX(path[sample]??2)
    const lean=reduce || sample<1 ? 0 : (path[sample]-path[sample-1])*28
    body.position.set(x,.65+(reduce?0:.029*Math.sin(sample*.103+id)),0)
    body.rotation.z=-lean*.19
    shade.position.x=x-.21
    shine.position.x=x
    const n=Math.min(reduce?5:27,sample)
    trail.visible=n>0
    for(let j=0;j<=n;j++) {
      const center=laneX(path[sample-j]),w=.19-j*.005
      vertices.setXYZ(j*2,center-w,.72,(id?1.78:1.9)+j*STEP)
      vertices.setXYZ(j*2+1,center+w,.72,(id?1.78:1.9)+j*STEP)
    }
    vertices.needsUpdate=true
    wake.setDrawRange(0,Math.max(0,n*6))
  }}
}
