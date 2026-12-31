import { Group } from 'three'
import type { Frame } from '../presentation.ts'
import { batch, edge, rubber, shadow, steel, type Point } from './kit.ts'
import { STEP } from './projection.ts'

const snow=0xdcefff, copper=0xad5630, red=0xd83c19, glass=0x28779c
const gold=0xffba45, blue=0x5fe9ff, white=0xfff5d6

// Shared pieces for the valley installations. The central flight envelope
// stays clear of the scenery, including the two elevated echo decks.
export function landmarks(){
  const solid=batch(400), light=batch(180,true), group=new Group()
  group.add(solid.mesh,light.mesh)
  const box=solid.box, beam=solid.beam, lamp=light.box
  function tower(x:number,z:number,h:number,color=steel,w=2) {
    box(shadow,x,h/2-13,z,w,h+26,w*1.35)
    box(color,x,h/2,z+w*.69,w*.77,h,.26)
    box(edge,x,h,z,w*1.25,.55,w*1.58)
    lamp(gold,x,h+.51,z,.37,.54,.37)
    for(let i=0;i<3;i++) box(rubber,x,h-i*1.1-1,z+w*.72,w*.86,.24,.3)
  }
  function arch(z:number,h:number,w=13,color=steel) {
    for(const s of [-1,1]){
      tower(w*s,z,h-3,color,1.45)
      beam(color,[w*s,h-3,z],[(w-4)*s,h,z],1.55,1.3)
      light.beam(blue,[w*s,h-3,z+.72],[(w-4)*s,h,z+.72],.14)
    }
    box(shadow,0,h,z,2*w-7,1.31,1.42)
    lamp(white,0,h-.47,z+.73,2*w-7,.15,.17)
  }
  function span(a:Point,b:Point,color=steel){
    beam(color,a,b,.55,.68)
    const raised=(p:Point):Point=>[p[0],p[1]+1.8,p[2]]
    beam(edge,raised(a),raised(b),.3)
    let prior=a
    for(let i=1;i<=12;i++){
      const p:Point=[a[0]+(b[0]-a[0])*i/12,a[1]+(b[1]-a[1])*i/12+(i%2)*1.8,a[2]+(b[2]-a[2])*i/12]
      beam(color,prior,p,.26)
      prior=p
    }
  }
  function cabin(x:number,y:number,z:number,color=red){
    box(rubber,x,y,z,4.7,3.1,3.8)
    box(color,x,y-.82,z,4.98,1.71,4)
    box(glass,x,y+.54,z+1.96,4.31,1,.15)
    for(const s of [-1,1])lamp(white,x+s*1.8,y-.78,z+2,.48,.36,.14)
    box(edge,x,y+1.62,z,5.1,.32,4.1)
    box(shadow,x,y+2.86,z,.3,2.35,.48)
  }
  function wheel(x:number,y:number,z:number,r:number,t:number,color=red){
    for(let i=0;i<12;i++){
      const angle=t+i*Math.PI/6
      box(color,x+r*Math.cos(angle),y+r*Math.sin(angle),z,.56,r*.55,1.5,angle)
      if(i%2===0) box(steel,x+r*.5*Math.cos(angle),y+r*.5*Math.sin(angle),z,r,.36,.66,angle)
    }
    lamp(gold,x,y,z+.5,1.1,1.1,.5)
  }
  function update({run,sample,reduce,home}:Frame){
    solid.begin()
    light.begin()
    const n=run.course.number
    const t=reduce?0:sample
    const travel=(run.duration-sample)*STEP
    const z=home?-25:-4-72*Math.tanh(travel/72)
    const tunnel=home?-56:(sample-run.duration+80)*STEP
    const sway=Math.sin(t*.017)
    const sides=[-1,1]
    for(const s of sides){
      const x=s*16
      switch(n){
        case 1:
          tower(x,z,7,snow,3)
          lamp(blue,x,5,z+2.2,1.3,2.1,.16)
          break
        case 2:
          beam(steel,[s*13,-8,z+24],[s*26,15,z-40],1.6,.65)
          cabin(s*(19+sway*4),4+7*sway,z-8-20*sway)
          break
        case 3:
          box(0x069999,x*2,-5,z,40,.35,110)
          box(snow,x,0,z,6,.7,65,1.15*s)
          break
        case 4:
          for(let j=0;j<4;j++){
            tower(x,z+j*16,5,0x968879,3)
            beam(edge,[x,3,z+j*16],[x+s*8,9,z+j*16],2)
          }
          break
        case 6:
          tower(x,z,12,steel,5)
          box(shadow,x,11,z,14,1.25,24,-s*.2)
          lamp(gold,x,10,z+12,12,.16,.25,-s*.2)
          break
        case 7:
          for(let j=0;j<5;j++)box(j%2?steel:snow,s*(17+j*4),3+j,z-4*j,6,18+j,8,s*.43)
          break
        case 8:
          for(let j=0;j<6;j++)beam(snow,[s*13,-2,z+j*7],[s*19,13,z+j*7],1.6)
          box(edge,s*21,12,z+16,18,1,46,s*.22)
          break
        case 9:
          span([s*30,s>0?15:9,z-21],[-s*30,s>0?10:14,z+8],red)
          break
        case 10:
          tower(x,z,17)
          span([x,4,z],[0,16,z-12])
          break
        case 11:
          tower(x,z,16,copper)
          wheel(x,15,z+2,2,t*.016)
          box(rubber,x,10,z+3,.2,10,.2)
          box(red,x,6+sway*4,z+3,3.6,4,3)
          break
        case 12:
          for(let j=0;j<3;j++){
            box(edge,x+s*j*5,2+j*3,z-8*j,9,1.6,17)
            box(glass,x+s*j*5,j*3,z-8*j+5,7,4,1)
            lamp(blue,x+s*j*5,3+j*3,z-8*j+6,7,.35,.3)
          }
          break
        case 13:
          box(0x6db9dc,x,2,z,10,17,11)
          if(s===1) arch(z-24,11,14,snow)
          break
        case 14:
          wheel(x,5,z,5,t*.04,copper)
          wheel(x,5,z+2,2.6,-t*.06,edge)
          break
        case 15:
          for(let j=0;j<3;j++){
            tower(x,z+j*18,12,red)
            span([x+s*6,12,z+j*18],[s*8,12,z+j*18],red)
            box(copper,x-s*3,6,z+j*18,2.7,4,3)
          }
          break
        case 16:
          box(snow,x,0,z,7,8,55)
          cabin(x+s*sway,5,z+10,0xff7826)
          box(edge,x+s*sway,4,z+13,6,2,.8,0,s*.32)
          break
        case 17:
          span([s*30,9,z],[s*4,9,z],copper)
          box(edge,x+sway*6,9,z,9,3.2,3)
          break
        case 18:
          tower(x,z,16,red)
          beam(rubber,[x,16,z],[-x,16,z-22],.19)
          cabin(sway*x,12,z-11+s*sway*11)
          break
        case 19:
          for(let j=0;j<5;j++)cabin(x,3,z-35+j*10+t*.095%10,j%2?steel:red)
          break
        case 20:
          box(glass,x,-6,z,8,9,82,s*.11)
          beam(steel,[x,17,z+12],[-x,17,z-35],.28)
          cabin(x*sway,13,z-11+s*sway*23,s>0?red:glass)
          break
        case 21:
          span([x,0,z],[s*19,14,z])
          for(let j=0;j<4;j++)box(copper,x,5+j*2,z,8,.6,4)
          break
        case 22:
          for(let j=0;j<3;j++) span([x,9,z+j*13],[-x,15,z-13+j*13],copper)
          break
        case 23:
          for(let j=-1;j<2;j++)span([x,8,z+20],[x+j*11,11,z-26],glass)
          break
        case 24:
          for(let j=0;j<3;j++)box(j===1?glass:snow,s*(2+j*5),10,z,4.4,.51,37)
          break
        case 25:
          span([s*30,9,z+24],[0,12,z-5])
          light.beam(blue,[s*30,8.7,z+24],[0,11.7,z-5],.48)
          break
        case 26:
          wheel(x,4,z,5.65,t*.026,edge)
          for(let j=0;j<4;j++)box(glass,x+s*j*2,1,z-6*j,2.1,11+j,6,s*.38)
          break
        case 27:
          tower(x,z,9,glass,6)
          wheel(x,6,z+5,4.5,s*t*.028)
          beam(copper,[x,9,z],[x,9,z+38],1.7)
          break
        case 28:
          for(let j=0;j<14;j++){
            const a=j*Math.PI/7
            box(steel,s*(13+10*Math.sin(a)),11+2*Math.cos(a),z+15*Math.sin(2*a),7,.62,3,0,-s*a)
          }
          break
        case 29:
          tower(x,z,19,rubber)
          for(let j=0;j<5;j++)light.beam(gold,[x,17,z],[x,1,z+j*9+10],.09)
          break
        case 30:
          for(let j=0;j<7;j++){
            const at=tunnel+j*6
            box(shadow,s*13,4,at,1.6,13,6)
            lamp(gold,s*12.1,6,at,.16,.3,5)
            lamp(white,s*9,.24,at-38,.32,.13,2.2)
          }
          break
      }
    }
    if(n===5 || n===24 || n===30){
      for(let j=0;j<3;j++)arch(n===30?tunnel+18*j:z+j*12,10+j,12.8+j*.42,n===5?red:steel)
    } else if([1,6,10,13,14,22,25].includes(n)) arch(z,n===25?12:10,13,n===1?snow:steel)
    if(n===29 || n===30){
      tower(20,-42+z,22,red)
      lamp(gold,20,23,-42+z,1.8,2,1.8)
    }
    solid.end()
    light.end()
  }
  return {group,update}
}
