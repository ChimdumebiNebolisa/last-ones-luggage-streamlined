import * as T from 'three'
import { panels } from '../three/deck.ts'
import { alloy, edge, light, pool, rubber, shadow, Shell, steel, type Point } from '../three/kit.ts'
import { sorterLength,type Road } from './course.ts'
import { Parts,suitcase } from './art.ts'

export function position(road:Road,obj:T.Object3D,s:number,d=0,h=0){
  const p=road.point(s,d,h)
  obj.position.set(p.x,p.y,p.z)
  obj.rotation.set(p.pitch,-p.yaw,p.roll,'YXZ')
}
export function airfield(scene:T.Group,road:Road,spot:T.Texture){
const {point,bags,cones,lines,slicks,belts,jumps,divider}=road
const indoor=road.indoor,dusk=road.dusk,goldColor=0xffd15b
const place=position.bind(null,road)
const moving:T.Group[]=[]
function xyz(s:number,d:number,h:number):Point{
  const p=point(s,d,h)
  return [p.x,p.y,p.z]
}
function strip(shell:Shell,c:number,s:number,end:number,l:number,r:number,h:number){
  for(let i=s;i<end;i++){
    shell.face(c,xyz(i,l,h),xyz(i,r,h),xyz(i+1,r,h),xyz(i+1,l,h))
  }
}

  const lap=road.length>2000?road.length/2:road.length
  const carousel=road.name==='Carousel 6',mountain=road.name==='Last Connection'
  const map=panels()
  map.repeat.y=1
  const palette=road.name==='Frozen Freight'?0xb7d8ff:road.name==='Duty Free-for-All'?0xffe1cc:road.name==='Carousel 6'?0xa5e8ee:road.name==='Terminal Rush'?0xc4dbff:mountain?0xffd5b2:0xffffff
  const asphalt=new T.MeshStandardMaterial({map,color:palette,roughness:.61,metalness:.18})
  const metal=alloy(),lit=light()
  for(let start=-40;start<road.length+40;start+=40){
    const verts:number[]=[],uv:number[]=[],index:number[]=[]
    const rails=new Shell(),lamps=new Shell()
    const gap=divider[2],fork=!!divider[1] && Array.from({length:41},(_,i)=>road.separated(start+i)).some(Boolean)
    for(let i=0;i<=40;i++){
      const s=start+i,n=verts.length/3,stride=fork?4:2
      for(const x of fork?[-7.2,gap-.001,gap+.001,7.2]:[-7.2,7.2]){
        verts.push(...xyz(s,x,0))
        uv.push(.5+x/14.4,s/13)
      }
      if(i===40) break
      for(let j=n;j<n+stride;j+=2)index.push(j,j+1,j+stride,j+1,j+stride+1,j+stride)
      for(const side of [-1,1]){
        const x=side*7.45
        const ring=(a:number)=>[xyz(a,x-.25,-.77),xyz(a,x+.25,-.77),xyz(a,x+.25,.46),xyz(a,x-.25,.46)]
        rails.join(s%8<4?steel:shadow,ring(s),ring(s+1))
        strip(rails,s%6<3?edge:0xf75421,s,s+1,side*6.91,side*7.18,.022)
        strip(rails,shadow,s,s+1,x+side*.25,x+side*1.71,.19)
        if(s%2===0)strip(rails,steel,s,s+1,x+side*.42,x+side*1.55,.21)
        if(s%4===0) strip(lamps,s%8?0xffb720:0xbbfaff,s,s+1,x-.22,x+.22,.485)
        if(s%10===0){
          const [a,b,c]=xyz(s,x,.47)
          rails.box(rubber,a,b+.26,c,.23,.58,.23)
          lamps.box(0xffae31,a,b+.58,c,.24,.23,.24)
        }
      }
      const at=s%lap
      const sorting=road.lapLength && s>=0 && s<road.length && at>=lap-sorterLength
      if(sorting){
        const returning=s<lap,color=returning?0x6aeaca:0xffce41
        for(const side of [-1,1])strip(lamps,color,s,s+1,side*5.84,side*6.17,.04)
        if(s%6===0)for(const side of [-1,1]){
          lamps.face(color,xyz(s,side*1.45,.05),xyz(s+1.4,0,.05),xyz(s+2,0,.05),xyz(s+.6,side*1.45,.05))
        }
      }
      const crossing=carousel && (at>191 && at<363 || at>709 && at<902)
      const bridge=mountain && at>461 && at<579
      const tunnel=mountain && at>=631 && at<714
      if(bridge || carousel && at>709 && at<902){
        strip(rails,0x182740,s,s+1,8,-8,-.71)
        for(const side of [-1,1]){
          const edge=side*7.75
          rails.face(0x135c71,xyz(s,edge,-1.8),xyz(s,edge,.06),xyz(s+1,edge,.06),xyz(s+1,edge,-1.8))
          strip(lamps,0xffb929,s,s+1,edge,edge+side*.3,-1.37)
          if(s%6===0){
            const [x,y,z]=xyz(s,edge,0)
            rails.box(0x203956,x,y-.55,z,.42,3.21,.42)
            lamps.box(0x77ffed,x,y+1.15,z,.42,.23,.42)
          }
        }
      }
      if(!sorting && (indoor && !crossing || tunnel) && s<road.length-30){
        strip(rails,0x233653,s,s+1,-21,21,12)
        for(const side of [-1,1]){
          const x=side*20
          rails.face(0x4c6078,xyz(s,x,-3),xyz(s+1,x,-3),xyz(s+1,x,12),xyz(s,x,12))
          strip(rails,0x2b3a51,s,s+1,7.4*side,x,-1)
          if(s%12===0){
            const [a,b,c]=xyz(s,x*.7,0)
            rails.box(0x475773,a,b+5,c,1.2,14,1.2)
            lamps.box(0xffac35,a,b+3,c,1.35,1.23,1.35)
          }
          if(s%12<7)strip(lamps,0xe4fff6,s,s+1,side*3,side*3.56,11.7)
        }
      }
      if(!sorting && road.name==='Duty Free-for-All' && s%12===6){
        for(const side of [-1,1]){
          const [x,y,z]=xyz(s,side*12,0)
          rails.box(0x334155,x,y-.53,z,4.4,1.08,6.2)
          for(let shelf=0;shelf<4;shelf++){
            rails.box(0x203351,x,y+1.55*shelf,z,4,.16,6)
            for(let j=-2;j<=2;j++)rails.box([0xff6362,0xffcf43,0x11c5b6][(s/6+j+shelf+3)%3],x,y+.69+1.55*shelf,z+j,3.8,1.22,.91)
          }
          lamps.box(0xff66a4,x,y+6,z,4,.31,6)
        }
      }
      if(!sorting && road.name==='Terminal Rush' && s%24===0){
        for(const side of [-1,1]){
          const [x,y,z]=xyz(s,side*12,0)
          rails.box(0x40576a,x,y-.56,z,4.6,1.12,6.9)
          rails.box(0x064888,x,y+1.4,z,4,2.8,6)
          lamps.box(0x45fcf7,x,y+3,z,4.2,.28,6.2)
          rails.box(0xffb620,x,y+4,z,3,1.45,5)
        }
      }
      if(!sorting && road.name==='Frozen Freight' && s%20===0){
        const [x,y,z]=xyz(s,s%40?13:-13,0)
        rails.box(0x54758b,x,y-.2,z,5.8,.55,10.8)
        for(let j=0;j<1+s%3;j++){
          rails.box(j%2?0x3575a6:0x9ec3d8,x,y+1.6+j*3.3,z,5,3.1,10)
          rails.box(0xf8ffff,x,y+3.16+j*3.3,z,5.3,.26,10.2)
        }
      }
      if(dusk && !bridge && !tunnel){
        if(!mountain || !road.separated(s))strip(rails,0x344258,s,s+1,-36,36,-.45)
        else{
          strip(rails,0x344258,s,s+1,-21,divider[2]-.01,-.45)
          strip(rails,0x344258,s,s+1,divider[2]+.01,21,-.45)
        }
        if(s%14<9)strip(lamps,0xffd750,s,s+1,-.095,.095,.03)
        if(s%8===0)for(const side of [-1,1]){
          const [x,y,z]=xyz(s,side*9,0)
          lamps.box(0x58d9ff,x,y+.12,z,.35,.37,.35)
        }
      }
      // Track scenery is baked into the existing per-chunk rail/lamp buffers.
      // Everything sits off the 7.2 m driving deck: decoration cannot alter the simulation.
      if(s>=0 && s<road.length-32 && !sorting){
        // Guide the eye around the raised conveyor with a lower return belt.
        if(carousel && at>709 && at<902){
          for(const side of [-1,1]){
            strip(rails,0x253d56,s,s+1,side*9.2,side*17,-3.1)
            strip(rails,0x102337,s,s+1,side*11,side*15,-3)
            strip(lamps,0x47c9cc,s,s+1,side*15,side*15.25,-2.94)
            if(s%5===0)strip(rails,steel,s,s+1,side*11,side*15,-2.94)
            if(s%10===0){
              const [x,y,z]=xyz(s,side*13,-2.3)
              rails.box([0xed8247,0x46aab1,0xffca45,0x7465a4][s/10%4],x,y,z,1.9,1.35,1.35)
              rails.box(0x182a43,x,y+.77,z,.73,.19,.25)
            }
          }
        }
        // Light the edge of the apron beyond the service lane.
        if(road.name==='Gate Expectations' && (at<223 || at>411 && at<563)
          || dusk && !bridge && !tunnel && !road.separated(s)){
          for(const side of [-1,1]){
            const x=side*(dusk?19:21)
            strip(rails,0x253951,s,s+1,x,x+side*4,-.24)
            strip(lamps,0xd8ac59,s,s+1,x,x+side*.13,-.19)
            if(s%6<3)strip(rails,edge,s,s+1,x+side*2,x+side*2.16,-.18)
            if(s%24===6){
              const [a,b,c]=xyz(s,x+side*4.45,0)
              rails.box(shadow,a,b+1.86,c,.21,5,.21)
              rails.box(steel,a,b+4.38,c,2.3,.72,.42)
              lamps.box(0xffebae,a,b+4.4,c,2,.45,.47)
              lamps.box(0xff6044,a,b+4.97,c,.24,.36,.24)
            }
          }
        }
        if(road.name==='Gate Expectations' && (at<223 || at>411 && at<563)){
          for(const side of [-1,1]){
            strip(rails,0x30485c,s,s+1,Math.min(side*8.8,side*20),Math.max(side*8.8,side*20),-.3)
            if(s%9<5)strip(lamps,0xffc550,s,s+1,Math.min(side*10.2,side*10.4),Math.max(side*10.2,side*10.4),-.27)
          }
          if(s%38===5){
            const side=s%76===5?-1:1,[x,y,z]=xyz(s,side*15,0)
            rails.box(0x405769,x,y-.482,z+.6,5,.8,9)
            rails.box(0x223849,x,y-.079,z+.42,3.15,.018,6.9)
            for(const support of [-1,1])rails.box(0x293d4e,x,y-1.16,z+.62+support*2.75,3.8,.66,.76)
            rails.box(0xe9a930,x,y+.35,z,2.9,.72,5.1)
            rails.box(0xfff1d7,x,y+1.36,z-.9,2.7,1.3,2.1)
            rails.box(0x285d76,x,y+1.62,z-.9,2.79,.66,1.92)
            for(const flank of [-1,1]){
              rails.box(0x93cbd5,x+flank*1.4,y+1.68,z-.88,.031,.37,1.33)
              rails.box(0x173b54,x+flank*1.412,y+1.66,z-.38,.047,.52,.064)
            }
            for(const dx of [-1,1])for(const dz of [-1,1])rails.box(rubber,x+dx*1.32,y+.27,z+dz*1.66,.47,.71,.63)
            for(const dz of [2.3,3.2]){rails.box(0xea5027,x,y+.76,z+dz,2.4,.9,.7);rails.box(goldColor,x,y+1.24,z+dz,1.4,.12,.7)}
            lamps.box(0xffdf82,x,y+2.08,z-.8,.49,.2,.42)
          }
          if(s%31===7){
            const [x,y,z]=xyz(s,-14,0)
            rails.box(0x405769,x,y-.38,z,5.2,.78,6.4)
            for(const foot of [-1,1])rails.box(0x30485a,x,y-.99,z+foot*2.1,4.15,.63,.81)
            rails.box(0x243c4d,x,y+.12,z,4,.22,5)
            for(let i=0;i<3;i++)rails.box([0x267b9f,0xff7142,0xeabf5a][i],x+(i-1)*1.22,y+.7,z,1.1,.95,2.6)
          }
        }
        if(carousel && !crossing && s%26===8){
          const side=s%52===8?-1:1,[x,y,z]=xyz(s,side*12.4,0)
          rails.box(0x31465d,x,y-.5,z,4.6,1,8.6)
          for(const j of [-2.9,2.9])rails.box(0x18374c,x,y+.24,z+j,2.4,.52,.46)
          rails.box(0x102b42,x,y+.85,z,3.4,.76,8)
          for(let j=-4;j<=4;j++)rails.box(0x839db1,x,y+1.28,z+j*.76,3.1,.13,.59)
          rails.box(0x26b8ac,x,y+1.22,z,3.91,.23,8.15)
          lamps.box(0x5af5d7,x,y+1.35,z,4.01,.08,8.22)
          for(let i=0;i<3;i++){
            rails.box([0xff7949,0x8b65da,0x31c4a7][i],x,y+2,z+(i-1)*2.13,1.25,1.2,.88)
            rails.box(0xffd66c,x,y+2.62,z+(i-1)*2.13,.47,.15,.5)
          }
        }
        if(mountain && !bridge && !tunnel && !road.separated(s) && s%48===16){
          const side=s%96===16?1:-1,[x,y,z]=xyz(s,side*27,-.7)
          const top:Point=[x+side*6,y+11+(s%3)*2,z-1],a:Point=[x-6,y,z-10],b:Point=[x+10,y,z-10],c:Point=[x+10,y,z+11],d:Point=[x-6,y,z+11]
          rails.face(0x43536a,a,b,top);rails.face(0x52647a,b,c,top);rails.face(0x344b62,c,d,top);rails.face(0x647786,d,a,top)
          const snow=(pt:Point):Point=>[top[0]+(pt[0]-top[0])*.36,top[1]+(pt[1]-top[1])*.36,top[2]+(pt[2]-top[2])*.36]
          rails.face(0xe1f1f1,snow(a),snow(b),top);rails.face(0xbcd3de,snow(b),snow(c),top);rails.face(0xd3e5e9,snow(c),snow(d),top);rails.face(0xf3f8f6,snow(d),snow(a),top)
        }
        if(road.name==='Terminal Rush' && s%22===7){
          const side=s%44===7?-1:1,[x,y,z]=xyz(s,side*11.8,0)
          rails.box(0x344d64,x+side*.8,y-.55,z+1,6.7,1.12,9)
          rails.box(0x243a57,x,y+.44,z,3.1,.18,5.8)
          for(let j=-2;j<=2;j++){
            rails.box(0x4ecdc2,x,y+.68,z+j*1.04,2.7,.26,.89)
            rails.box(0x164a60,x+side*1.17,y+1,z+j*1.04,.24,.82,.89)
          }
          for(let i=-1;i<=1;i++)rails.box(steel,x,y+.19,z+i*1.72,.21,.49,.3)
          rails.box(0x155e87,x+side*3,y+1.4,z+4,2.2,2.8,2.1)
          lamps.box(0x8dfff6,x+side*2.9,y+2.5,z+4,2.32,.6,2.12)
        }
        if(road.name==='Frozen Freight'){
          for(const side of [-1,1]){
            strip(rails,0xb5d7e9,s,s+1,side*9.3,side*15.1,-.39)
            if(s%12<4)strip(lamps,0xade7ff,s,s+1,side*10.7,side*11.12,-.37)
          }
          if(s%32===11){
            const [x,y,z]=xyz(s,s%64===11?15:-15,0)
            rails.box(0x54829b,x,y-.225,z,5.4,.65,7.9)
            rails.box(0x19405d,x,y+1.6,z,4.4,3,6.8)
            rails.box(0x58a4c8,x,y+1.6,z,4.6,.49,6.9)
            rails.box(0xe6f6ff,x,y+3.25,z,4.8,.28,7.18)
            for(let j=-2;j<=2;j++)rails.box(0xb8d8eb,x,y+.8+j*.38,z+.01,4.48,.09,6.96)
            lamps.box(0xffcf6e,x,y+3.43,z,1.8,.17,.8)
          }
        }
        if(road.name==='Duty Free-for-All' && s%20===8){
          const side=s%40===8?-1:1,[x,y,z]=xyz(s,side*12.6,0)
          rails.box(0x4c4a61,x,y-.52,z,5.4,1.08,7.1)
          rails.box(0x453d63,x,y+2,z,4.4,4,6.6)
          rails.box(0x282c4f,x,y+2.3,z,4.52,.35,6.82)
          for(let j=-2;j<=2;j++){
            const color=[0xff8c6b,0x8be7da,0xed91d6,0xffd26c,0x92aefb][j+2]
            rails.box(color,x,y+.83,z+j*1.09,4.6,1.03,.76)
            rails.box(0xfff1d9,x,y+1.46,z+j*1.09,4.62,.24,.38)
          }
          lamps.box(s%40===8?0xff8bb0:0xffcb5b,x,y+4.22,z,4.7,.38,6.95)
          rails.box(0xffefd1,x,y+4.7,z,4.7,.55,6.95)
        }
      }
      if(road.separated(s)){
        for(const side of [-1,1]){
          const x=divider[2]+side*.22
          const wall=(at:number)=>[xyz(at,x-.2,0),xyz(at,x+.2,0),xyz(at,x+.2,.91),xyz(at,x-.2,.91)]
          rails.join(s%6<3?0xffb841:shadow,wall(s),wall(s+1))
        }
      }
      if(road.name==='Gate Expectations' && (at<223 || at>411 && at<563)){
        strip(rails,0x5b6674,s,s+1,-42,42,-.52)
      }else if(!indoor && !tunnel && !bridge && s%40===0) {
        const side=s%80?1:-1
        const [a,b,c]=xyz(s,side*(s%120?17:32),0)
        rails.box(steel,a,b-26,c,3.6,52,3.6)
        rails.box(shadow,a,b,c,8,3,7)
        rails.box(edge,a,b+1.63,c,9,.34,8)
        rails.box(steel,a,b+5,c,.28,8,.28)
        lamps.box(0xff481f,a,b+9,c,.44,.52,.44)
        for(let j=-3;j<=3;j++) lamps.box(0xffe1a1,a+j,b+.5,c+.1,.7,.69,7.1)
        for(let j=-2;j<=2;j++) lamps.box(0xb4faff,a,b+.5,c+j,8.1,.62,.72)
        rails.box(steel,a,b-3.1,c,7,.71,7)
      }
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(index)
    g.computeVertexNormals()
    scene.add(new T.Mesh(g,asphalt),new T.Mesh(rails.geometry(),metal),new T.Mesh(lamps.geometry(),lit))
  }
  const paint=new Shell()
  function sign(at:number,d:number,height:number,title:string){
    const image=document.createElement('canvas')
    image.width=384;image.height=88
    const ctx=image.getContext('2d')!
    ctx.fillStyle='#10203b';ctx.fillRect(0,0,384,88)
    ctx.fillStyle='#ffcd51';ctx.fillRect(0,78,384,10)
    ctx.font='800 56px "Barlow Condensed", sans-serif'
    ctx.textAlign='center'
    ctx.fillStyle='#ffe9af'
    ctx.fillText(title,192,59,360)
    const texture=new T.CanvasTexture(image)
    texture.colorSpace=T.SRGBColorSpace
    const board=new T.Mesh(new T.PlaneGeometry(5.4,1.24),new T.MeshBasicMaterial({map:texture}))
    place(board,at,d,height)
    scene.add(board)
    if(Math.abs(d)>7.2){
      const along=Math.sin(road.segment(at).heading),across=Math.cos(road.segment(at).heading)
      const [x,y,z]=xyz(at,d,0)
      for(const side of [-1,1]){
        paint.box(0x243b50,x+side*across*1.83,y+(height-1.48)/2,z+side*along*1.83,.19,height+1.48,.19)
      }
    }
  }
  for(const [a,b,side] of slicks){
    strip(paint,0x7dcfef,a,b,side*2.8,side*5.65,.023)
    for(let j=a;j<b-2;j+=3) strip(paint,0xe4f8ff,j,j+2,side*3.26,side*3.42,.036)
  }
  for(const [a,b,d,r] of belts){
    sign(a-28,Math.sign(d)*9.9,3.4,road.name==='Carousel 6'?'BELT '+(d<0?'06 A':'06 B'):road.name==='Terminal Rush'?'WALKWAY':'FAST BELT')
    strip(paint,0x137976,a,b,d-r,d+r,.026)
    for(let s=a;s<b;s+=2) strip(paint,0x7cffbf,s,s+1,d-r+.1,d+r-.1,.033)
    for(let s=a-36;s<a;s+=6)for(const side of [-1,1])
      paint.face(0x7cffbf,xyz(s,d+side,.032),xyz(s+2,d,.032),xyz(s+2,d+.32*side,.032),xyz(s,d+1.32*side,.032))
  }
  for(const s of road.lapLength?[0,lap,road.length]:[0,...lines]){
    for(let j=0;j<24;j++) strip(paint,j%2?0xfefbf1:rubber,s,s+1,j*.6-7.2,j*.6-6.6,.035)
  }
  for(const [a,d,r,end] of jumps){
    for(let s=a-12;s<a;s+=3)strip(paint,0xffae23,s,s+1,d-r,d+r,.03)
    if(dusk || road.name==='Terminal Rush'){
      for(let s=a-9;s<a;s++)paint.face(0xf68027,xyz(s,d-r,road.ramp(s,d)),xyz(s,d+r,road.ramp(s,d)),
        xyz(s+1,d+r,road.ramp(s+1,d)),xyz(s+1,d-r,road.ramp(s+1,d)))
      for(const side of [-1,1])strip(paint,0x79fff1,end-14,end+6,d+side*2.5,d+side*2.84,.04)
    }
  }
  const p=new Parts()
  for(const [s,d] of bags){
    suitcase(p,0xe95432)
    const b=p.mesh(metal)
    place(b,s,d,.51)
    scene.add(b)
  }
  for(const [s,d] of cones){
    p.part(new T.ConeGeometry(.29,.88,10),0xff5c13,0,.44,0)
    p.rod(edge,0,.44,0,.165,.111)
    p.box(rubber,0,.052,0,.59,.104,.59)
    const cone=p.mesh(metal)
    place(cone,s,d)
    scene.add(cone)
  }
  if(road.lapLength){
    for(const end of [lap,road.length]){
      const returning=end===lap,side=returning?1:-1
      const start=end-sorterLength
      sign(start,0,5,returning?'\u2190 RETURN':'BOARD \u2192')
      sign(end-8,0,5,returning?'LAP 2':'BOARDING')
      // The closed arm stays straight behind a striped barricade.
      const closed=new T.Group()
      place(closed,start)
      p.box(0x344258,side*8,-.52,-27,14,.66,54)
      for(let i=0;i<12;i++)p.box(i%2?shadow:0xff6317,side*(7.7+i*.59),.53,-21,.59,1.42,.76)
      p.box(shadow,side*11,2.6,-21,4.8,1.98,.4)
      for(const dir of [-1,1])p.box(0xff4930,side*11,2.6,-20.75,2.5,.35,.14,0,dir*.61)
      closed.add(p.mesh(metal))
      scene.add(closed)
    }
  }
  const gates=lines.slice(0,2).map((s,i)=>{
    const arch=new T.Group()
    place(arch,s)
    sign(s-.12,0,7.56,road.length===280?'SPRINT':road.length>2000?'LAP 1':(3-i)+' THROUGH')
    for(const side of [-1,1]){
      const x=7.66*side
      p.box(shadow,x,3,0,.83,6,1.34)
      p.box(0xff6822,x,4,0,1.1,3.6,1.5)
      for(let j=0;j<5;j++) p.box(0xffefd1,x,.57+j*.95,.7,1.04,.21,.17,0,side*.25)
      p.box(steel,side*6.94,5.86,0,1.44,2.8,1.48,0,side*.65)
    }
    p.box(shadow,0,6.04,0,16.9,1.38,1.47,.22)
    p.box(0xff7a16,0,6.83,0,17,.24,1.56)
    for(const x of [-5.6,5.6]) p.box(0xffc126,x,6.06,.767,3,.15,.06)
    arch.add(p.mesh(metal))
    scene.add(arch)
    return Array.from({length:3-i},(_,j)=>{
      const lamp=new T.Mesh(new T.BoxGeometry(1.43,.883,.12),new T.MeshBasicMaterial())
      lamp.position.set((j-1+i*.5)*1.8,6.03,.79)
      arch.add(lamp)
      return lamp
    })
  })
  // Hollow tail, raised clamshell, two wings and four turbine nacelles.
  const plane=new T.Group()
  place(plane,road.length)
  const cream=0xfff5df,orange=0xff6217
  p.box(0x36495a,0,4.6,-23,16,10,1)
  p.box(0x84959b,0,.3,-18.5,13.4,.45,8)
  p.box(cream,0,9,-8,17,1.6,19)
  p.box(orange,0,10.9,5,17,.72,10,.32,-0,.32)
  p.box(cream,0,15,-3,1.16,13,6,.44,0,.42)
  p.box(orange,0,21,-.3,1.23,2,6)
  p.box(cream,0,13,-4,31,.73,5)
  p.ball(cream,0,4.56,-29,8.74,6.41,12.8)
  for(const side of [-1,1])p.box(shadow,side*6.88,4.53,-15.36,1.14,8.8,.8)
  for(const side of [-1,1]){
    p.box(cream,side*8.36,4.44,-8,1.93,10,18,.75)
    p.box(orange,side*8.43,4.26,-8,2,2.19,18.12)
    p.box(cream,side*21,7,-14,26,.91,9,.34,side*.065)
    p.box(orange,side*33,8.42,-14,1.35,3,9)
    for(const i of [14,25]){
      p.rod(steel,side*i,4,-12,2.21,8,0,Math.PI/2)
      p.rod(rubber,side*i,4,-7.96,1.77,.11,0,Math.PI/2)
      p.rod(orange,side*i,4,-7.87,.65,.17,0,Math.PI/2)
    }
    for(let j=0;j<6;j++) p.box(steel,side*7.38,4,-2*j,.21,8,.31)
  }
  plane.add(p.mesh(metal))
  const doors=[-1,1].map(side=>{
    const outer=new T.Group(),inner=new T.Group()
    outer.position.set(side*6.25,0,-15.32)
    inner.position.x=-side*3.125
    for(const hinge of [outer,inner]){
      const x=-side*1.5625
      p.box(steel,x,4.56,0,3.1,8.82,.24,.05)
      p.box(0x182941,x,4.57,.14,2.74,8.27,.09)
      p.box(orange,x,3,.21,2.72,.27,.1)
      p.rod(0x738fa1,0,4.62,.16,.085,8.55)
      hinge.add(p.mesh(metal))
    }
    outer.add(inner)
    plane.add(outer)
    return {outer,inner,side}
  })
  for(const side of [-1,1]) for(let j=0;j<6;j++) p.box(0xffd37a,side*6.7,7.85,-2*j,.71,.15,1.34)
  p.box(0x51ffbb,0,8.53,1.565,12,.34,.16)
  plane.add(p.mesh(lit))
  for(const side of [-1,1])for(let j=0;j<3;j++)p.box(0xffe5aa,side*4.7,7.68,-16.4-j*2.3,1.2,.16,1.54,.04)
  p.box(0xffc478,0,7.1,-22.43,11,.74,.19,.08)
  const lamp=p.mesh(lit)
  plane.add(lamp)
  const halo=pool(spot,0xffbc6c,15,11,0)
  halo.position.set(0,4.35,-21.96)
  halo.rotation.x=0
  plane.add(halo)
  const spill=pool(spot,0xffbc6c,13,33,0)
  place(spill,road.length-1,0,.16)
  spill.rotateX(-Math.PI/2)
  scene.add(spill)
  function boarding(open:number){
    for(const {outer,inner,side} of doors){
      outer.rotation.y=-side*1.48*open
      inner.rotation.y=side*2.75*open
    }
    halo.visible=spill.visible=lamp.visible=open>0
    halo.material.opacity=.74*open
    spill.material.opacity=.57*open
  }
  boarding(0)
  scene.add(plane)
  for(const at of road.landmarks){
    const bend=road.segment(at+30).heading-road.segment(at-6).heading
    if(Math.abs(bend)<.04)continue
    const marker=new T.Group()
    const side=bend>0?-1:1
    place(marker,at,side*9.7)
    p.box(0x31485c,0,-.53,0,1.05,1.08,1.05)
    p.box(shadow,0,2,0,.19,4,.19)
    p.box(0x092035,0,3,0,3,1.7,.15)
    for(const x of [-.62,.62])for(const sign of [-1,1])p.box(0xffc933,x,3+.26*sign,.12,.83,.2,.1,0,side*sign*.76)
    if(dusk)for(let j=0;j<5;j++)p.box(j%2?edge:0xff5721,j*.51,4.1-j*.08,0,.55,.58-.06*j,.58-.06*j)
    if(indoor){
        p.box(0x364c5f,side*3,1.55,1.9,.38,5.2,.42)
    p.box(0x728097,side*3,4,0,3.4,1,6,0,side*.78)
      for(let j=0;j<5;j++)p.box(0xffa425,side*3,4.6,-2+j,3.4,.1,.16,0,side*.78)
    }
    marker.add(p.mesh(metal))
    scene.add(marker)
  }
  if(road.name==='Gate Expectations' && road.length>=1120)for(let start=0;start<road.length;start+=lap){
    const terminal=new T.Group(),hangar=new T.Group(),jet=new T.Group()
    place(terminal,start+54,23)
    place(hangar,start+181,-26)
    place(jet,start+495,-26)
    p.box(0x445d6e,0,-1.95,0,31,.9,68)
    p.box(steel,0,3,0,17,9,63)
    for(let floor=0;floor<2;floor++)for(let i=-7;i<=7;i++)
      p.box(floor?0x246589:0x123651,-8.51,2.2+floor*3.3,4*i,.24,2.42,3.73)
    for(const y of [3.87,7.7])p.box(cream,0,y,0,20,.54,65)
    for(let i=-1;i<=1;i++){
      p.box(0xf6ab39,-11,3,17*i,5.4,2.6,2.8)
      p.box(0x1c2a46,-13.7,3,17*i,.3,2.68,2.93)
    }
    terminal.add(p.mesh(metal))
    p.box(0x3c5367,0,-1.95,0,33,.9,44)
    p.box(0x324965,0,5,0,27,13,38)
    p.box(cream,0,11.6,0,29,.8,40)
    p.box(orange,14,9.9,0,.95,1.44,38)
    p.box(0x17273c,13.6,3.6,0,.62,9,30)
    for(let i=-5;i<=5;i++)p.box(steel,14,3.7,i*2.6,.34,8,.22)
    hangar.add(p.mesh(metal))
    p.box(0x3a5368,0,-.7,0,29,.9,38)
    for(const [x,z] of [[0,-8],[-2.1,2],[2.1,2]]){
      p.box(steel,x,.63,z,.21,1.7,.24)
      for(const side of [-1,1])p.rod(rubber,x+side*.18,.015,z,.24,.22,Math.PI/2)
    }
    p.ball(cream,0,3,0,2.6,2.56,16)
    p.box(orange,0,6,12,.75,7,4,.27,0,.31)
    p.box(cream,0,6,12,11,.56,3)
    p.box(cream,0,3,1,26,.62,5)
    for(const side of [-1,1]){
      p.box(orange,side*12.8,3.6,1,.52,1.75,5)
      p.rod(steel,side*7,1.68,-1.1,1.2,4,0,Math.PI/2)
      p.rod(rubber,side*7,1.68,.96,.92,.14,0,Math.PI/2)
      for(let i=-4;i<=4;i++)p.box(0x183151,side*2.47,3.58,i*1.21,.38,.63,.72,.09)
    }
    jet.add(p.mesh(metal))
    scene.add(terminal,hangar,jet)
    sign(start+145,-10,4,'HANGAR 09')
  }
  if(road.name==='Gate Expectations' && road.length>=1120){sign(18,-10,4.3,'DEPARTURES');sign(67,10,4.4,'APRON 09');sign(432,-10,3.9,'BAGGAGE RAMP')}
  if(road.name==='Frozen Freight'){sign(36,-10,4,'COLD STORAGE');sign(468,10,4.2,'DE-ICING ZONE');sign(802,-10,4,'FREIGHT 09')}
  if(road.name==='Duty Free-for-All'){sign(29,-10,4,'DUTY FREE');sign(304,10,4,'THE GIFT SHOP');sign(650,-10,4,'CHECKOUT')}
  if(road.name==='Terminal Rush'){
    sign(28,-10,4.2,'TERMINAL 09');sign(208,10,4.2,'CHECK-IN');sign(810,-10,4,'LOUNGE')
    sign(414,-9,4,'STAIRS')
    sign(414,9,4,'WALKWAY')
  }
  for(let start=0;start<road.length;start+=lap){
    if(mountain){
      sign(start+447,9.8,4,'BRIDGE')
      sign(start+614,-9.8,4,'TUNNEL')
      sign(start+896,-9.8,3.6,'SERVICE')
      sign(start+1028,-9.8,3.6,'MERGE')
    }
    if(carousel){
      sign(start+219,-9.4,3.6,'LOWER BELT')
      sign(start+745,9.4,3.6,'UPPER BELT')
      sign(start+939,9.4,3.6,'HAIRPIN')
      const sorter=new T.Group()
      place(sorter,start+512,divider[2]-.02)
      const right=point(start+512,divider[2]+.02)
      sorter.position.lerp(new T.Vector3(right.x,right.y,right.z),.5)
      for(const side of [-1,1]){
        p.box(shadow,side*2.6,3,0,.45,6,4)
        for(let i=0;i<4;i++)p.box(0xffae31,side*2.6,1+i,.01,.5,.36,4.1)
      }
      p.box(steel,0,6,0,6.4,1.9,4)
      p.box(0x1e324b,0,6,2,5.9,1.56,.28)
      for(const side of [-1,1])for(const sign of [-1,1])p.box(0x54efae,side*1.3,6+.25*sign,2.17,1,.25,.09,0,-side*sign*.6)
      sorter.add(p.mesh(metal))
      scene.add(sorter)
    }
  }
  if(road.name==='Carousel 6')for(const [a,b,x] of belts){
    sign((a+b)/2-6,Math.sign(x)*12,5,'CAROUSEL 6')
    const base=new T.Group(),rotor=new T.Group()
    place(base,(a+b)/2,Math.sign(x)*13,0)
    p.rod(shadow,0,-.15,0,5.1,1.8)
    p.rod(steel,0,.78,0,4.95,.21)
    p.rod(0xf6a832,0,1,0,3,.59)
    p.rod(0x243550,0,4,0,1.2,8)
    base.add(p.mesh(metal))
    for(let j=0;j<16;j++)suitcase(p,[0xff602e,0x21b999,0x435bd4,0xf7c537][j%4],Math.cos(j*Math.PI/8)*4,1.48,Math.sin(j*Math.PI/8)*4)
    rotor.add(p.mesh(metal))
    base.add(rotor)
    moving.push(rotor)
    scene.add(base)
  }
  scene.add(new T.Mesh(paint.geometry(),lit))
  return {gates,moving,boarding}
}
