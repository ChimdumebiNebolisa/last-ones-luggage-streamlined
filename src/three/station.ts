import * as T from 'three'
import { alloy, edge, light, rubber, shadow, Shell, steel, type Point } from './kit.ts'
import { STEP } from './projection.ts'

// A viaduct between maintenance platforms. The forward translation recycles
// these in a different period from the deck, keeping the five lanes clear.
export function works() {
  const kit=new Shell(), windows=new Shell()
  for(const side of [-1,1]) {
    const s=side, z=s===1?-92:-54
    kit.box(shadow,s*79,-8,z,117,.87,3.8)
    for(let i=0;i<9;i++) {
      const x=s*(21+i*13)
      kit.box(0x465570,x,-70,z,1.27,124,2.2)
      kit.box(steel,x,-8.9,z,3.18,1.86,2.83)
      kit.box(0x43556a,x,-7.5,z,13,.18,4.08)
      windows.box(0xffc286,x,-7.28,z+2,.49,.14,.13)
    }
    for(const [u,v,h] of (s<0 ? [[45,-22,5.4],[27,6,2.4]] : [[68,-22,6.7],[29,6,3.4]])) {
      const x=s*u,d=z+v
      // Tapered bedrock spurs under each service platform.
      let crest:Point[]=[]
      for (const [y,radius] of [[-3.8,5],[-6,7.9],[-13,10],[-21,18],[-46,24],[-94,25]]) {
        const skirt:Point[]=Array.from({length:19},(_,i)=>{
          const angle=i*2*Math.PI/19
          const r=radius*(1+.16*Math.sin(i*61+y*.15)+.12*Math.cos(i*37+d))
          return [x+r*Math.cos(angle),y+Math.sin(i*7)*.79,d+r*Math.sin(angle)]
        })
        if(crest.length) for(let i=0;i<19;i++) {
          const next=(i+1)%19
          kit.face(y< -20?0x627591:0x253853,crest[i],skirt[i],skirt[next])
          kit.face(y< -20?0x72839c:0x344865,crest[next],crest[i],skirt[next])
        }
        crest=skirt
      }
      kit.box(0x3e4957,x,-4,d,12,.74,12)
      kit.box(rubber,x,-3.42,d,12,.32,12)
      for(let i=0;i<5;i++) {
        const px=x+(i-2)*1.79
        const top=h*[.35,.6,1,.43,.59][u>40?4-i:i]
        kit.box(0x3d4b61,px,top/2-3,d,1.61,top,5.9)
        kit.box(0x4c5668,px,top-3,d,1.73,.24,6.15)
        for(const q of [-.56,0,.56]) {
          kit.box(0x243348,px+q,top/2-3,d+3,.188,top,.168)
          windows.box(0xffb862,px+q,-2.63,d+3.14,.28,.173,.04)
        }
        windows.box(0xffdda0,px,top-3.48,d+3,1.28,.178,.14)
        if(i===2 || i===1) {
          kit.box(shadow,px,top-1.14,d,.29,4,.29)
          windows.box(0xff7043,px,top+.9,d,.22,.22,.22)
        }
      }
    }
  }
  // Recessed launch bay. Seven nested profiles form the lintel and buttresses.
  const arch=(w:number,h:number,z:number):Point[]=>[[-23-w,-4,z],[-23-w,h-2,z],
    [-23-w+1.65,h,z],[-23+w-1.65,h,z],[-23+w,h-2,z],[-23+w,-4,z]]
  kit.face(rubber,...arch(6,3,-24))
  let previous=arch(6,3,-24)
  for(const [w,h,z,color] of [[6.3,3.3,-23.9,steel],[6.3,3.3,-23.3,shadow],
    [6.65,3.65,-23.3,steel],[6.65,3.65,-22.6,rubber],[7.45,4.45,-22.4,steel],[7.45,4.45,-38,shadow]]) {
    const next=arch(w,h,z)
    kit.join(color,previous,next)
    previous=next
  }
  kit.box(shadow,-23,-4,-26,16.5,1.29,29)
  kit.box(steel,-23,-3.3,-26,16.7,.29,29)
  for(let i=0;i<5;i++){
    kit.box(0x425064,-23,-2.65+i*.92,-23.9,10.7,.83,.072)
    windows.box(0xffca73,-23,-3,-11.44+i*-2,1.15,.08,.12)
  }
  for(let i=0;i<6;i++) {
    const z=-23.2-2.58*i
    kit.box(0x3e495d,-15.44,-.82,z,.24,5.6,1.97)
    kit.box(rubber,-15.29,.84,z,.11,1.13,1.85)
    kit.box(0xffc980,-15.21,1.58,z,.16,.071,1.52)
    for(const y of [-2.8,-1.7,-.7]) kit.box(shadow,-15.26,y,z,.16,.12,2.25)
    kit.box(0x48556a,-22.9,4.48,z,11,.18,2.32)
  }
  for(const s of [-1,1]) {
    kit.box(shadow,-23+s*6,-54,-20,2,100,4)
    windows.box(0xffd086,-23+s*5.68,-1.21,-23.34,.135,3.32,.14)
    windows.box(0xffdc9a,-23+s*2.2,3.86,-22.17,2.31,.2,.18)
    for(const z of [-15,-78]) {
      const x=s*12.4
      kit.box(shadow,x,-.59,z,.64,2.94,.67)
      kit.box(steel,x,2.43,z,.17,4.2,.17)
      kit.box(edge,x+s*.74,4.17,z,1.58,.094,.1)
      windows.box(0xffd694,x,4.59,z,.206,.177,.22)
      const flag=(a:number,b:number,c:number):Point=>[x+a*s,b,z+c]
      kit.face(0xc04321,flag(.22,4.09,0),flag(1.44,4.09,0),flag(1.49,1.23,.25),flag(.29,.69,.27))
      kit.face(0xffc37b,flag(.24,3.72,.09),flag(1.45,2.6,.217),flag(1.46,2.26,.267),flag(.24,3.37,.14))
    }
  }
  const group=new T.Group()
  for(const [geometry,material] of [[kit.geometry(),alloy()],[windows.geometry(),light()]] as const) {
    const mesh=new T.InstancedMesh(geometry,material,3)
    for(let i=0;i<3;i++) mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(0,0,-144*i))
    group.add(mesh)
  }
  return {group,update(tick:number){group.position.z=(tick*STEP)%144}}
}

export function cloudSea(sky:T.Texture) {
  // Reuse just the lower cloud bank, with feathered edges, in front of
  // distant rock spurs. UVs here are independent of the sky projection.
  const map=sky.clone()
  map.repeat.set(1,.45)
  map.offset.set(0,.015)
  map.needsUpdate=true
  const geometry=new T.PlaneGeometry(190,36,16,5)
  const colors:number[]=[]
  const positions=geometry.attributes.position
  for(let j=0;j<positions.count;j++) {
    const x=positions.getX(j)
    const row=Math.floor(j/17)
    positions.setY(j,positions.getY(j)+Math.sin(x*.22)*1.5+Math.sin(x*.41)*.86)
    colors.push(1,1,1,[0,.49,.91,1,1,0][row])
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const mist=new T.MeshBasicMaterial({map,vertexColors:true,transparent:true,depthWrite:false,fog:false})
  const group=new T.Group()
  for(let i=0;i<3;i++){
    const bank=new T.Mesh(geometry,mist)
    bank.position.set(0,-18,-i*42)
    bank.renderOrder=-5-i
    group.add(bank)
  }
  return {group,update(tick:number,tint:number) {
    group.position.z=-17+tick*STEP%42
    mist.color.setHex(tint)
  }}
}

// Distinct silhouettes share the same steel and lighting buffers. Only one
// array of outboard structures is visible on any course.
export function installations() {
  const truss=new Shell(), signal=new Shell(), dish=new Shell(), beacons=new Shell()
  for(const side of [-1,1]) {
    for(const z of [-31,-101]) {
      const x=side*(z===-31?22:36)
      for(const sign of [-1,1]){
        truss.box(shadow,x+sign*4,-61,z,1.16,140,1.75)
        truss.box(steel,x+sign*4,8.6,z,1.5,1.62,2.32)
        signal.box(0x9efaff,x+sign*4,9.48,z,1.49,.21,2.28)
      }
      truss.box(steel,x,7.44,z,16,.6,1.5)
      truss.box(shadow,x,5.93,z,16,.5,1.5)
      for(let i=-8;i<8;i+=2) {
        const a=i%4?7.34:6.04,b=i%4?6.04:7.34
        truss.face(edge,[x+i,a,z+.45],[x+i+.27,a,z+.45],[x+i+2.27,b,z+.45],[x+i+2,b,z+.45])
      }
      truss.box(shadow,x,1,z,2,9,2)
      signal.box(0x8cdeff,x,4.72,z+1.05,1.88,.39,.14)
      dish.box(shadow,x,-59,z,2.7,119,3.5)
      dish.box(steel,x,.52,z,3.6,1.2,4.1)
      const arc=(radius:number,k:number):Point[]=>Array.from({length:24},(_,i)=>{
        const a=i*Math.PI/12
        return [x+Math.cos(a)*radius,4.48+Math.sin(a)*radius*.66+k,z+Math.sin(a)*radius*.75-k]
      })
      dish.join(steel,arc(.4,-1.4),arc(4.5,0))
      dish.join(edge,arc(4.5,0),arc(4.35,.16))
      dish.box(rubber,x,4.1,z-.41,.28,5.54,.29)
      beacons.box(0xff9048,x,6.97,z-.41,.36,.46,.36)
      for(const offset of [-3,3]){
        dish.box(shadow,x+offset,-54,z,.25,121,.25)
        beacons.box(0xffaf55,x+offset,6.63,z,.27,.24,.29)
      }
    }
  }
  const group=new T.Group(),steelMat=alloy(),signalMat=light()
  const assemblies=[truss,signal,dish,beacons].map((kit,index)=>{
    const mesh=new T.InstancedMesh(kit.geometry(),index%2?signalMat:steelMat,2)
    mesh.setMatrixAt(0,new T.Matrix4())
    mesh.setMatrixAt(1,new T.Matrix4().makeTranslation(0,0,-144))
    group.add(mesh)
    return mesh
  })
  return {group,update(tick:number,chapter:number) {
    group.position.z=tick*STEP%144
    assemblies[0].visible=assemblies[1].visible=chapter===3
    assemblies[2].visible=assemblies[3].visible=chapter===5
  }}
}
