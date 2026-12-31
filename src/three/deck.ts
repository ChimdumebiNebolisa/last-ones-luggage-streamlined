import * as T from 'three'
import { alloy, edge, light, rubber, shadow, Shell, steel, texture } from './kit.ts'
import { STEP } from './projection.ts'

// One repeat covers five lane panels and both shoulders. The hairline/tool
// marks are seeded so they stay attached to the deck even on a replay.
export function panels() {
  const map=texture(1024,c=>{
    let seed=2071
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const rect=(color:string,x:number,y:number,w:number,h:number)=>{
      c.fillStyle=color
      c.fillRect(x,y,w,h)
    }
    const seam=(x:number,y:number,w:number,h:number)=>{
      rect('#303a48',x,y,w,h)
      rect('#d3d8d770',x+2,y+2,w,h)
    }
    rect('#3d485d',0,0,1024,1024)
    for(let j=0;j<5;j++) {
      const left=62+180*j
      for(let k=0;k<2;k++) {
        const top=k*512
        rect('rgba(228,235,242,'+(.04+.09*rand())+')',left,top,180,512)
        seam(left,top,180,2)
        for(const s of [0,1]) {
          const x=left+12+s*141
          seam(x,top+4,1,29)
          seam(x+14,top+4,1,29)
          seam(x,top+33,14,1)
          rect('#202c3c',x+4,top+11,7,14)
          rect('#828b94',x+5,top+14,5,9)
          for(const y of [52,450]) rect('#434d60',x+6,top+y,3,4)
        }
      }
      seam(left,0,2,1024)
      for(const y of [318,830]) {
        seam(left,y,180,1)
        for(const s of [0,1]) rect('#c4c9cd',left+6+s*161,y-3,7,3)
      }
    }
    for(let i=0;i<=5;i++){
      const x=62+180*i
      rect('#343e55',x-4,0,9,1024)
      for(let y=0;y<1024;y+=128) rect('#dadee0',x-3,y,6,i===0 || i===5?128:74)
      for(let k=0;k<4;k++)rect('#697181',x-4,k*256,9,5)
    }
    for(const s of [0,1]) {
      c.save()
      if(s) {c.translate(1024,0);c.scale(-1,1)}
      rect('#475368',0,0,46,1024)
      const ao=c.createLinearGradient(0,0,56,0)
      ao.addColorStop(0,'#08162edd');ao.addColorStop(1,'#08162e00')
      c.fillStyle=ao
      c.fillRect(0,0,56,1024)
      for(let k=0;k<2;k++){
        const y=k*512
        for(let i=0;i<8;i++) {
          c.setTransform(s?-1:1,s?-.82:.82,0,1,s?1024:0,y+45+i*34)
          rect('#d0d6dd',28,0,18,17)
        }
        c.setTransform(s?-1:1,0,0,1,s?1024:0,0)
        rect('#1d2d42',25,y+398,10,46)
        rect('#fea83e',27,y+403,6,34)
        rect('#fff5cb',29,y+404,2,33)
      }
      c.restore()
    }
    for(let i=0;i<22000;i++){
      rect(rand()>.5?'#b8d3eb0e':'#1114200c',rand()*1024,rand()*1024,rand()*2,rand()*36)
    }
    const pixels=c.getImageData(0,0,1024,1024)
    for(let i=0;i<pixels.data.length;i+=4) {
      const shade=rand()*16-8
      for(let j=0;j<3;j++) pixels.data[i+j]+=shade
    }
    c.putImageData(pixels,0,0)
  })
  map.wrapT=T.RepeatWrapping
  map.repeat.y=12
  map.anisotropy=4
  return map
}

export function runway() {
  const group=new T.Group(),map=panels()
  const surface=new T.Mesh(new T.PlaneGeometry(1024/45,192),
    new T.MeshStandardMaterial({map,roughness:.44,metalness:.43}))
  surface.rotation.x=-Math.PI/2
  surface.position.z=-80
  group.add(surface)
  const rails=new Shell(), lamps=new Shell(), accents=new Shell()
  for(const s of [-1,1]) {
    rails.box(shadow,s*11.62,-.53,0,1.17,1.28,16)
    rails.box(rubber,s*11.53,.1,0,.77,.29,16)
    rails.box(steel,s*11.94,.27,0,.32,.52,16)
    for(const z of [-6,-2,2,6]){
      rails.box(edge,s*11.18,.125,z,.185,.25,3.91)
      rails.box(steel,s*11.52,.29,z+1.14,.71,.26,1.49)
      rails.box(0x3e485b,s*11.56,.48,z+1.14,.6,.126,1.29)
      rails.box(shadow,s*11.64,.38,z+.2,.9,.28,.234)
      accents.box(0xffffff,s*11.52,.26,z-.73,.37,.036,1.69)
      lamps.box(0xb4efff,s*11.48,.283,z-.73,.111,.017,1.49)
      lamps.box(0xffbf5e,s*11.18,.28,z+1.08,.116,.075,.55)
    }
  }
  const blue=light()
  const parts=[new T.InstancedMesh(rails.geometry(),alloy(),13),
    new T.InstancedMesh(lamps.geometry(),light(),13),new T.InstancedMesh(accents.geometry(),blue,13)]
  for(const mesh of parts) {
    for(let i=0;i<13;i++) mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(0,0,-16*i))
    group.add(mesh)
  }
  return {group,update(tick:number,color:number){
    const offset=tick*STEP%16
    map.offset.y=offset/16
    blue.color.setHex(color)
    for(const mesh of parts) mesh.position.z=offset
  }}
}
