import * as T from 'three'
import { HULL, lift, receivers, type Frame, type Receiver } from '../presentation.ts'
import { batch, edge, hex, pool, rubber, shadow, Shell, steel, tau, type Point } from './kit.ts'
import { LANE, laneX, rowZ, STEP } from './projection.ts'

export function label(root:HTMLElement,kind:string) {
  const tag=document.createElement('span')
  tag.className=kind
  root.append(tag)
  return tag
}
const point=new T.Vector3()
export function project(tag:HTMLElement,camera:T.Camera,x:number,y:number,z:number,scale=false) {
  point.set(x,y,z).project(camera)
  tag.style.left=(50+50*point.x)+'%'
  tag.style.top=(50-50*point.y)+'%'
  if(scale) tag.style.fontSize=Math.max(16,Math.min(30,33*22/(22-z)))/12.8+'cqw'
}


export const CAPACITY=9
const ice=0x62e5ff,amber=0xffb243,mint=0x52ffb2,vermilion=0xff582c
export function gates(root:HTMLElement,spot:T.Texture) {
  const group=new T.Group(), body=batch(260), glow=batch(244,true)
  const glass=batch(100)
  Object.assign(glass.mesh.material,{transparent:true,opacity:.23,depthWrite:false})
  const tags=Array.from({length:CAPACITY},()=>label(root,'mark hardware'))
  group.add(body.mesh,glow.mesh,glass.mesh)
  const flash=confirmation(group,spot)
  const box=body.box, lamp=glow.box

  function update(view:Frame,camera:T.Camera,low:boolean) {
    const {run,sample}=view
    let count=0
    body.begin()
    glow.begin()
    glass.begin()
    for(let role=0;role<run.pass;role++){
      const y=lift(role,run.pass)
      const x=laneX(run.tracks[role].positions[sample]??2)
      // The echoes travel on raised, open service rails. Their original x and tick are unchanged.
      box(steel,x,y+.04,.1,4.05,.09,4.8)
      box(shadow,x,y+.1,0,3.8,.04,4.4)
      for(const sign of [-1,1]){
        lamp(role?0xafdfff:0x478aff,x+sign*1.99,y+.12,.1,.075,.07,4.8)
        glow.beam(ice,[x+sign*1.99,y+.08,2.45],[x+sign*1.99,y+.08,4.5],.03)
      }
    }

    function hardware(data:Receiver) {
      const {row,role,side,r,center,first,last,latched,held,opening}=data
      const tag=tags[count++]
      const gate=row.kind==='gate', active=role===run.pass
      const y=lift(role,run.pass)+.17
      const x=laneX(center), z=rowZ(Math.max(first,Math.min(last,sample)),sample)
      const zIn=rowZ(first,sample), zOut=rowZ(last,sample)
      const width=r*LANE, gap=width+HULL
      const powered=gate ? opening===1 : latched
      const hue=powered?mint:held?amber:gate?vermilion:row.kind==='sync'?0xeb8eff:ice
      const focus=active && (view.replay || view.home || row===run.target)
      tag.hidden=!focus || sample>last || z< -45 || (gate && z> -12) || (!gate && z> -4)
      if(!tag.hidden){
        const arrow=data.to===data.x?'':data.to>data.x?' →':' ←'
        const name=row.id+' '+(side??(gate?(powered?'OPEN':opening?'LIFT':'LOCK'):row.kind==='sync'?'SYNC':'HOLD'))+arrow
        if(tag.textContent!==name)tag.textContent=name
        tag.dataset.lit=String(powered || held)
        project(tag,camera,x,y+(gate?3.35:1.95),z)
      }
      const from=laneX(data.x), to=laneX(data.to)
      const stripe=(color:number,offset:number,w:number,dy:number)=>{
        glow.beam(color,[from+offset,y+dy,zIn],[to+offset,y+dy,zOut],w,.045)
      }
      if(!gate){
        const length=zIn-zOut+.22
        // A solid raised plate would obscure the live ship passing underneath.
        if(active) {
          box(rubber,x,y-.025,(zIn+zOut)/2,width*2+.38,.16,length)
          box(0x154795,x,y+.06,(zIn+zOut)/2,width*2,.04,length)
        } else glass.box(0x143574,x,y+.06,(zIn+zOut)/2,width*2,.05,length)
        for(const s of [-1,1]){
          stripe(hue,s*width,.115,.104)
          box(steel,x+s*(width+.18),y+.16,zIn,.26,.44,.48)
          lamp(hue,x+s*(width+.18),y+.41,zIn,.22,.08,.42)
          lamp(hue,x,y+.115,s>0?zIn:zOut,width*2,.04,.105)
        }
        const bars=row.kind==='sync'?8:3
        for(let j=0;j<bars;j++){
          const at=zIn-(j+.5)*length/bars
          lamp(held||latched?amber:ice,x,y+.103,at,width*(row.kind==='sync'?1.48:.73),.04,.115)
        }
        stripe(0xffffff,0,.12,.12)
        if(latched){
          const outputs=run.course.targets.filter(t=>t.requires?.includes(row.id)).length
          for(let j=0;j<outputs;j++) lamp(mint,x+(j-(outputs-1)/2)*.55,y+.68,z,.35,.3,.35)
        }
        return
      }

      // The side rails span the complete swept volume. The carriage follows its
      // current cross section, including both endpoints of a long traversal.
      const extent=gap*opening
      const height=active ? 2.32 : 1.94
      if(active) box(rubber,0,y-.10,z,22.2,.22,.6)
      lamp(steel,0,y+.035,z,21,.045,.14)
      stripe(0xffffff,0,.16,.09)
      for(const s of [-1,1]){
        stripe(hue,s*gap,.155,.095)
        stripe(ice,s*width,.052,.075)
        const lip=x+s*(extent+.155)
        const edgeX=s*11.3
        const length=Math.max(.07,Math.abs(edgeX-lip))
        const high=height*(sample>last ? Math.max(.1,1-(sample-last)/10) : 1)
        if(active){
          if(length>1.55 && high>1 && (row===run.target || powered)){
            for(const step of [.45,.87]){
              const tip=lip+s*step
              for(const direction of [-1,1]) {
                glow.beam(hue,[tip,y+high*.5,z+.42],[tip+s*.32,y+high*.5+direction*.49,z+.42],.13)
              }
            }
          }
          box(shadow,(edgeX+lip)/2,y+high*.5,z,length,high,.43)
          box(steel,(edgeX+lip)/2,y+high*.52,z+.23,length,high*.62,.09)
          for(let j=0;j<3;j++){
            const at=lip+(edgeX-lip)*(j+.5)/3
            box(edge,at,y+high*.51,z+.3,Math.min(length/7,.15),high*.87,.12)
          }
        }
        box(rubber,lip,y+high*.5,z,.31,high+.15,.68)
        lamp(hue,lip,y+high*.5,z+.36,.205,high+.11,.075)
        lamp(hue,(edgeX+lip)/2,y+high,z,length,.105,.51)
        if(row.span!>6){
          body.beam(steel,[from+s*(gap+.08),y+.2,zIn],[to+s*(gap+.08),y+.2,zOut],.22,.35)
          for(let j=0;j<5;j++){
            const f=j/4
            const sx=from+(to-from)*f+s*(gap+.13)
            const sz=zIn+(zOut-zIn)*f
            box(shadow,sx,y+1.01,sz,.28,2.02,.32)
            lamp(hue,sx,y+2.06,sz,.32,.16,.35)
          }
        }
      }
      if(row.toX!==undefined){
        const s=Math.sign(to-from)
        for(const sign of [-1,1]) lamp(amber,x+s*.25,y+.12,z+sign*.36,.16,.06,1,0,sign*s*.69)
        lamp(amber,to,y+.15,zOut,.65,.09,.25)
      }
      // A separate cable for each input. An early latch stays charged while
      // waiting for the other key. Forked feeds share the true source event.
      for(const [i,id] of row.requires!.entries()){
        const source=run.event(id,sample)
        const srcRole='AOP'.indexOf(id[0])
        const side=(i+role)%2 ? 1 : -1
        const rail=side*(10.3-i*.46)
        const sy=lift(srcRole,run.pass)+.28
        const sz=source ? Math.min(4,rowZ(source.tick,sample)) : z+9
        const feed:Point=[rail,sy,sz], dest:Point=[rail,y+height,z]
        body.beam(rubber,feed,dest,.17)
        if(!source) continue
        const t=Math.min(1,(sample-source.tick)/24)
        const pulse:Point=[rail,sy+(dest[1]-sy)*t,sz+(z-sz)*t]
        glow.beam(amber,feed,pulse,.115)
        lamp(opening===1?mint:amber,...pulse,.37,.4,.37)
        if(sample-source.tick<24) glow.beam(amber,[laneX(source.x),sy,sz],feed,.09)
      }
    }
    receivers(view,hardware)
    for(let i=count;i<tags.length;i++) tags[i].hidden=true
    body.end()
    glow.end()
    glass.end()
    flash(view,low)
    return count
  }
  return {group,update}
}

function confirmation(group:T.Group,spot:T.Texture) {
  const fx=new T.Group(),lit=new T.MeshBasicMaterial({side:T.DoubleSide})
  lit.transparent=true
  lit.depthWrite=false
  group.add(fx)
  const border=new Shell()
  border.join(0xffffff,hex(1.831,1.828,0),hex(1.693,1.659,0))
  const shape=border.geometry()

  const ring=new T.Mesh(shape,lit)
  const hot=new T.Sprite(new T.SpriteMaterial({map:spot,blending:T.AdditiveBlending,depthWrite:false}))
  hot.position.set(0,.17,1.97)
  hot.scale.set(4.9,1.45,1)
  ring.add(hot)
  const wash=pool(spot,0xffad3c,5.7,5.7,.81)
  wash.position.y=.016
  ring.add(wash)
  fx.add(ring)
  const sparks=new T.InstancedMesh(new T.BoxGeometry(.043,.14,.043),lit,24)
  const matrix=new T.Matrix4()
  sparks.frustumCulled=false
  fx.add(sparks)
  return ({hit,age,reduce}:Frame,low:boolean)=>{
    fx.visible=!!hit
    if(!hit) return
    const color=hit.tier===3?0xffad1a:hit.tier===2?0x64dcff:0xff8039
    fx.position.set(0,.193,age*STEP)
    lit.color.setHex(color)
    lit.opacity=Math.min(1,(34-age)/16)
    ring.position.x=laneX(hit.x)
    wash.material.color.setHex(color)
    wash.material.opacity=.91*lit.opacity
    hot.material.color.setHex(color)
    hot.material.opacity=.92*lit.opacity
    sparks.visible=hit.tier===3 && !reduce && !low
    if(!sparks.visible) return
    const t=age/34
    for(let i=0;i<24;i++) {
      const a=tau*i/8+.35
      matrix.makeTranslation(laneX(hit.x)+Math.cos(a)*(1.7+t),(.5+i%5*.31)*4*t*(1-t),Math.sin(a)*(1.2+t))
      sparks.setMatrixAt(i,matrix)
    }
    sparks.instanceMatrix.needsUpdate=true
  }
}
