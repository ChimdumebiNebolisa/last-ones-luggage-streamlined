import { departures } from './cinema.ts'
import * as T from 'three'
import { softSpot,pool,light } from '../three/kit.ts'
import { cloudSea } from '../three/station.ts'
import { shoveWeight,tune } from './items.ts'
import { roster,type Race } from './sim.ts'
import { freezeTicks } from './drivers.ts'
import { arrivals,buggy,gadget,Parts,suitcase,tractor,serviceBay,standingPilot,iceBlock,raceEffects } from './art.ts'
import { clamp,mix,standard,type Road } from './course.ts'
import { position,airfield } from './world.ts'
import { arrivalScene,departureDuration,ease,gateOpening,gearExtension,gesture,medallists,paradePosition,podiumAt,steppingOn } from './staging.ts'
import type { View } from './graphics.ts'

const suspension=[1.14,1.34,.78,1]
export async function scene3d(image:HTMLImageElement,quality:string,signal:AbortSignal,loss:()=>void,report:(gpu:string)=>void){
  const canvas=document.createElement('canvas')
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:quality!=='low'})
  if(!gl) throw Error('WebGL 2 unavailable')
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'Unknown GPU'
  report(gpu)
  if(/SwiftShader|llvmpipe|software rasterizer|Microsoft Basic Render/i.test(gpu)){
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    throw Error('Software WebGL')
  }
  const renderer=new T.WebGLRenderer({canvas,context:gl})
  renderer.outputColorSpace=T.SRGBColorSpace
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,16/9,.12,325)
  const spot=softSpot(),sky=new T.Texture(image)
  sky.colorSpace=T.SRGBColorSpace
  sky.needsUpdate=true
  scene.background=sky
  scene.fog=new T.FogExp2(0x738ba8,.006)
  const mist=cloudSea(sky)
  const sun=new T.DirectionalLight(0xffce98,2.65),bounce=new T.DirectionalLight(0xbbd5ff,1.32)
  sun.position.set(6,6,-9)
  bounce.position.set(-3,2,4)
  scene.add(sun,bounce,new T.HemisphereLight(0xfff9ee,0x829ed2,1.95),mist.group)
  const scenes=[scene]
  const resources=new Set<{dispose():void}>([spot,sky])
  let disposed=false,failed=false
  const lost=(e:Event)=>{e.preventDefault();loss()}
  function dispose(){
    if(disposed) return
    disposed=true
    canvas.removeEventListener('webglcontextlost',lost)
    signal.removeEventListener('abort',dispose)
    for(const root of scenes)root.traverse(o=>{
      if(o instanceof T.Mesh){
        if(o instanceof T.InstancedMesh) resources.add(o)
        resources.add(o.geometry)
        resources.add(o.material)
        if(o.material.map) resources.add(o.material.map)
      }
    })
    for(const r of resources) r.dispose()
    renderer.dispose()
    if(!gl!.isContextLost()) renderer.forceContextLoss()
    canvas.remove()
  }
  renderer.debug.onShaderError=()=>{failed=true}
  canvas.addEventListener('webglcontextlost',lost)
  signal.addEventListener('abort',dispose,{once:true})
  try {
    let road=standard,place=position.bind(null,road)
    const world=new T.Group()
    scene.add(world)
    let station=airfield(world,road,spot)
    let bayModel:ReturnType<typeof serviceBay>|undefined,selection:Race|undefined,selectedAt=0
    const tug=tractor()
    scene.add(tug)
    let parkedAt=-1
    const claim=arrivals()
    claim.hall.visible=false
    scene.add(claim.hall)
    const part=new Parts()
    const standees=roster.map((_,id)=>{
      const mascot=standingPilot(id),shadow=pool(spot,0x030913,1.65,1.45,.9,false)
      mascot.group.visible=shadow.visible=false
      scene.add(mascot.group,shadow)
      return {...mascot,shadow}
    })
    const parkedPilots=new T.Group()
    parkedPilots.visible=false
    scene.add(parkedPilots)
    const attachments=roster.map((_,id)=>gadget(id))
    part.box(0x351b57,0,.24,-1.24,.81,.26,.69,.06)
    part.box(0x713f9c,0,.49,-1.34,.73,.47,.67,.08,0,.36)
    part.box(0x352048,0,.78,-1.39,.57,.13,.52,.035,0,.36)
    for(const side of [-1,1]){
      part.box(0xfcb450,side*.27,.56,-1.52,.087,.23,.095,.02)
      part.rod(0xa67ec9,side*.29,.42,-1.01,.052,.42,0,Math.PI/2)
    }
    const launcherModel=part.mesh()
    for(const side of [-1,1]) for(let col=0;col<6;col++)for(let row=0;row<2;row++)
      part.box((col+row)%2?0xffc454:0x33253b,side*.85,-.155+row*.1,-.65+col*.27,.047,.096,.263)
    const checksModel=part.mesh(light())
    const frostModel=iceBlock(part)
    const karts=roster.map(({color},id)=>{
      const kart=buggy(id,spot)
      const gear=attachments.map(model=>model.clone()),launcher=launcherModel.clone(),checks=checksModel.clone(),frost=frostModel.clone()
      kart.body.add(...gear,launcher,checks)
      kart.group.add(frost)
      suitcase(part,color)
      if(id===0)for(let i=0;i<5;i++)part.ball(i%2?0x70341b:0xff7623,.57+.053*i,.04-.083*i,.22,.091)
      if(id===1){
        part.rod(0xfffeed,0,.58,0,.35,.14)
        part.box(0x0e2542,0,.52,.29,.45,.051,.21)
      }
      if(id===2)for(const side of [-1,1])part.ring(0xffbf31,side*.51,.31,0,.133,.055)
      if(id===3){
        part.box(0xf73a25,0,-.17,0,1.19,.102,.61)
        part.box(0xf73a25,.24,-.27,.317,.16,.29,.035,0,.4)
      }
      const bag=part.mesh()
      part.box(0xfffbe1,0,0,0,.48,.23,.03)
      for(const x of [-.13,.13]) part.box(0x192640,x,0,.02,.06,.14,.03)
      const eyes=part.mesh()
      eyes.position.set(0,.126,.298)
      bag.add(eyes)
      scene.add(kart.group,bag)
      return {...kart,bag,eyes,gear,launcher,checks,frost}
    })
    part.box(0x15263a,0,-.01,0,1.54,.18,4.65)
    for(const side of [-1,1])part.box(0xffb329,side*.76,.08,0,.065,.19,4.76)
    for(let i=-10;i<=10;i++)part.rod(0x758a96,0,.061,i*.21,.087,1.44,Math.PI/2)
    const conveyor=part.mesh()
    scene.add(conveyor)
    part.rod(0xdceefa,0,1.65,0,.047,3.3)
    for(let x=0;x<6;x++)for(let y=0;y<4;y++)part.box((x+y)%2?0x15243b:0xfff6df,.17+x*.25,2.375+y*.25,0,.252,.252,.058)
    const flag=part.mesh(light())
    const flags=[flag,flag.clone()]
    for(const flag of flags){flag.visible=false;scene.add(flag)}
    suitcase(part,0x8839de)
    part.box(0xffffdc,0,0,.31,.46,.56,.042)
    for(const [x,y,w,h] of [[0,.17,.26,.07],[.095,.09,.07,.16],[.045,.024,.14,.065],[0,-.042,.06,.13],[0,-.178,.069,.069]])
      part.box(0x251065,x,y,.345,w,h,.02)
    const mystery=part.mesh()
    part.box(0x37ffe0,0,0,0,.32,.45,.076,.037)
    part.box(0xffff73,0,.115,.04,.28,.07,.02)
    const tag=part.mesh(light())
    const pickups=standard.rows.map(([s,...ds])=>{
      const group=new T.Group()
      for(const d of ds){
        const pack=mystery.clone(),label=tag.clone()
        label.position.set(.53,.39,.22)
        pack.add(label)
        place(pack,s,d,.92)
        const shade=pool(spot,0x101129,2.16,1.47,.8,false)
        const base=new T.Group()
        place(base,s,d,.056)
        base.add(shade)
        group.add(pack,base)
      }
      scene.add(group)
      return {s,group}
    })
    // Compile visits materials, but culled meshes otherwise upload on their first visible frame.
    // Only prepare on renderer creation or a course swap, never inside a live race.
    function prepare(root:T.Object3D){
      const hidden:T.Object3D[]=[],culled:T.Object3D[]=[]
      root.traverse(o=>{
        if(!o.visible){hidden.push(o);o.visible=true}
        if(o.frustumCulled){culled.push(o);o.frustumCulled=false}
      })
      renderer.setScissor(0,0,1,1)
      renderer.setScissorTest(true)
      try{renderer.render(scene,camera)}
      finally{
        renderer.setScissorTest(false)
        for(const o of hidden)o.visible=false
        for(const o of culled)o.frustumCulled=true
      }
    }
    function select(next:Road){
      if(road===next)return
      const stale=new Set<{dispose():void}>()
      world.traverse(o=>{
        if(o instanceof T.Mesh){
          stale.add(o.geometry)
          stale.add(o.material)
          if(o.material.map && o.material.map!==spot)stale.add(o.material.map)
        }
      })
      world.clear()
      for(const r of stale)r.dispose()
      road=next
      place=position.bind(null,road)
      station=airfield(world,road,spot)
      prepare(world)
      while(pickups.length<road.rows.length){
        const group=pickups[0].group.clone()
        scene.add(group)
        pickups.push({s:0,group})
      }
      for(const [i,obj] of pickups.entries()){
        const row=road.rows[i]
        obj.group.visible=!!row
        if(!row){obj.s=Infinity;continue}
        obj.s=row[0]
        for(let j=1;j<row.length;j++){
          place(obj.group.children[2*j-2],row[0],row[j],.92)
          place(obj.group.children[2*j-1],row[0],row[j],.056)
        }
      }
      const indoor=road.indoor,dusk=road.dusk
      mist.group.visible=!indoor
      scene.background=indoor?new T.Color(0x183453):sky
      scene.fog=new T.FogExp2(indoor?0x273957:dusk?0x574774:0x738ba8,indoor?.009:.006)
      sun.color.setHex(indoor?0xcff6ff:dusk?0xff9861:0xffce98)
      sun.intensity=indoor?1.85:dusk?1.6:2.65
      bounce.color.setHex(dusk?0x98aaff:0xbbd5ff)
    }
    if(!pickups.length){
      mystery.geometry.dispose();mystery.material.dispose()
      tag.geometry.dispose();tag.material.dispose()
    }
    const fx=raceEffects()
    const effects=karts.map((kart,i)=>{
      const bag=fx.missile.clone(),patch=fx.slick.clone(),trail=fx.trail.clone(),pointer=fx.pointer.clone()
      const tiles=Array.from({length:tune.stripLength/2},()=>fx.belt.clone()),walls=[fx.gate.clone(),fx.gate.clone()]
      const portal=fx.gateLight.clone(),dash=fx.dash.clone(),jump=fx.jump.clone(),jets=fx.exhaust.clone()
      if(i)portal.material=portal.material.clone()
      jets.position.z=1.53
      kart.body.add(jump,jets)
      kart.group.add(portal,dash)
      scene.add(bag,patch,trail,pointer,...tiles,...walls)
      return {bag,patch,tiles,walls,trail,pointer,portal,dash,jets,jump}
    })
    const cup=fx.cup
    part.box(0x62fff0,0,0,0,.31,.61,.24,.067)
    part.rod(0xfefccb,0,.36,0,.105,.14)
    const bottle=part.mesh()
    const cups=karts.map(()=>cup.clone()),bottles=karts.map(()=>bottle.clone())
    scene.add(...cups,...bottles)
    const pickupParticles=6,pickupSparkLimit=4*pickupParticles
    const sparks=new T.InstancedMesh(new T.BoxGeometry(.068,.068,.22),new T.MeshBasicMaterial(),32+pickupSparkLimit)
    const particle=new T.Object3D(),tint=new T.Color()
    const bits=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),768)
    bits.setColorAt(0,tint)
    scene.add(bits)
    const thawAt=[-100,-100,-100,-100]
    function fleck(s:number,d:number,y:number,c:number,w:number,h:number,l:number,tilt=0){
      if(bits.count===768)return
      place(particle,s,d,y)
      particle.rotateZ(tilt)
      particle.scale.set(w,h,l)
      particle.updateMatrix()
      bits.setMatrixAt(bits.count,particle.matrix)
      bits.setColorAt(bits.count++,tint.setHex(c))
    }
    function impact(kind:'case'|'ice'|'film',u:number,a:number,b:number,y:number){
      if(u<0 || u>=1)return
      const ice=kind==='ice',dust=kind==='case'
      for(let j=0;j<26 && bits.count<768;j++){
        const h=j*2.4,c=Math.cos(h),s=Math.sin(h),seed=(j*17%23)/23
        const dist=(dust?.97:1.23)+u*(2.1+seed*1.64)
        const lift=dust?.19+u*(1-u)*seed*4:Math.max(.08,.66+seed*1.58+u*(3+seed*4)-u*u*5)
        const radius=(dust?.11:ice?.18:.13)*(.62+seed)*(1-u)
        place(particle,a+dist*c-(dust?1:0),b+dist*s,y+lift)
        particle.rotateZ(h+u*5)
        particle.rotateX(j+u*4)
        particle.scale.set(radius,radius*(dust?1.5:ice?2.24:1.25),radius)
        particle.updateMatrix()
        bits.setMatrixAt(bits.count,particle.matrix)
        const color=dust?(j%3?0xffcb35:0xfff5bf):ice?(j%3?0x69eeff:0x188dff):(j%3?0x5afaff:0xff82e1)
        bits.setColorAt(bits.count++,tint.setHex(j%4?color:0xffffff))
      }
    }
    sparks.setColorAt(0,tint)
    scene.add(sparks)
    function resize(w:number,h:number){
      renderer.setSize(w,h,false)
      camera.aspect=w/h
    }
    const viewAxis=new T.Vector3()
    const cinema=departures(sky,spot)
    scenes.push(...cinema.scenes)
    resources.add(cinema.skyCopy)
    let lastFrame=-1,lastGame:View['game']|undefined
    const trailState=karts.map(()=>({at:0,lane:0,dl:0,ds:0,hit:-999,flash:0,swap:false}))
    function paint({game,home,reduce,alpha,clock,boarding:briefing,rear=false,elapsed=0,preview=false,inspect=false,bay=false,tour=false,presentation,rematches,finishScene=arrivalScene}:View){
      const duration=!preview && !home && !bay && finishScene.mode==='arrival'?departureDuration(game):0
      if(duration && !reduce && elapsed<duration){
        cinema.render(renderer,game,elapsed,camera.aspect)
        return
      }
      const driverBay=bay && presentation==='driver',vehicleBay=bay && presentation==='vehicle'
      standees.forEach(a=>{a.group.visible=a.shadow.visible=false})
      if(bay){
        if(!bayModel){
          bayModel=serviceBay()
          scene.add(bayModel)
        }
        if(selection!==game){selection=game;selectedAt=clock}
      }else{
        selection=undefined
        select(game.road)
      }
      if(bayModel)bayModel.visible=bay
      const age=bay && !reduce?(clock-selectedAt)/1000:2
      const sit=age<.6?Math.exp(-7*age)*Math.cos(12*age):0
      const {point}=road,{gates,moving,boarding}=station
      const player=game.player.bot?game.field.find(k=>k.active)??game.player:game.player,aspect=camera.aspect,narrow=aspect<1
      const s=mix(player.prev,player.s,alpha),d=mix(player.lateral,player.d,alpha)
      const grid=clamp(1-game.tick/110,0,1)
      const anim=reduce?0:clock/1000
      const visualTick=game.tick-1+alpha
      for(const k of game.field){
        const t=trailState[k.id]
        if(lastGame!==game || game.tick<lastFrame){
          t.hit=-999;t.dl=t.ds=0;t.flash=0
        }else if(k.power.flash>t.flash){
          t.dl=t.lane-k.d
          t.ds=t.at-k.s
          t.swap=game.history.some(f=>f.item===10 && f.outcome==='hit' &&
            (f.source===k.id || f.target===k.id) && game.tick-f.tick<=25)
          if(!t.swap)t.ds=0
        }
        t.lane=k.d;t.at=k.s;t.flash=k.power.flash
        if(k.braced){
          for(let j=game.history.length-1;j>=0;j--){
            const h=game.history[j]
            if(game.tick-h.tick>18)break
            if(h.target===k.id && h.outcome==='resisted'){t.hit=h.tick;break}
          }
        }
      }
      if(!home)parkedAt=-1
      else if(parkedAt<0)parkedAt=clock
      const idle=reduce?0:(clock-parkedAt)/1000
      tug.visible=home && !reduce
      if(tug.visible)tug.position.set(5.45,0,30-idle*3.1%36)
      for(const [i,o] of moving.entries())o.rotation.y=anim*(i?-.72:.72)
      const near=point(s,d),sign=rear?-1:1
      const result=game.result,win=result?.place===1
      const winners=win?game.standings.filter(o=>o.place===1):undefined
      const finish=game.road.length-3
      const incoming=inspect && game.powers.shots.some(b=>b.life && b.target===0)
      const focus=preview && !inspect?0:win || result && game.fullField?finish:incoming?s-3:inspect?s+clamp((game.field.reduce((n,k)=>n+(k.active?k.s-s:0),0))/3,-3,3):s
      const show=result || preview
      const order=result?medallists(finishScene.order??game.standings):game.standings,arrive=duration || podiumAt(finishScene)
      const roll=reduce?1:ease(clamp(elapsed/arrive,0,1))
      const podium=!!result && !preview && !!order.length && (reduce || elapsed>=arrive)
      const parade=!!result && !preview && !podium && finishScene.mode==='prix'
      const packing=!!result && !parade && !win && !game.fullField
      const claimLane=clamp(d,-3,3)
      conveyor.visible=!!result && !preview && !podium && !parade && (!!win || packing)
      if(conveyor.visible)place(conveyor,win?finish-.17:focus+1.36,win?(result.shared?-3.06:-2.12):claimLane,.06)
      for(const [i,flag] of flags.entries()){
        flag.visible=parade
        if(parade){
          place(flag,game.road.length,i?6.1:-6.1)
          flag.rotateY(i?Math.PI:0)
          flag.rotateZ((i?1:-1)*(.16+.29*Math.sin(elapsed*8)))
        }
      }
      if(camera.view?.enabled) camera.clearViewOffset()
      claim.hall.visible=podium
      world.visible=!bay && !podium
      if(world.visible)boarding(gateOpening(game,alpha,reduce))
      if(driverBay){
        const mascot=standees[player.driver]
        mascot.group.visible=mascot.shadow.visible=true
        mascot.group.position.set(0,400,0);mascot.shadow.position.set(0,400.016,.025)
        mascot.group.scale.setScalar(1.27);mascot.group.rotation.set(0,-.12,reduce?0:.023*Math.sin(anim*2))
        mascot.head.rotation.set(reduce?0:.025*Math.sin(anim*2),reduce?0:.12*Math.sin(anim*1.8),0)
        mascot.arms.forEach((arm,i)=>arm.rotation.set(0,0,(i?1:-1)*gesture(player.driver,0,!i,anim,reduce)))
      }
      if(podium){
        claim.show(order,elapsed,finishScene,reduce)
        const shift=reduce?1:ease(clamp((elapsed-arrive)/.9,0,1))
        const sweep=finishScene.mode==='cup'?-2.5:finishScene.mode==='prix'?3:finishScene.mode==='campaign'?1.6:-.38
        camera.fov=narrow?55:37
        camera.position.set(sweep*(1-shift),604.8,-Math.max(12.6,(narrow?12.1:mix(23,32,shift))/aspect))
        camera.lookAt(0,602.23,0)
        camera.setViewOffset(canvas.width,canvas.height,narrow?0:-canvas.width*.248*shift,narrow?canvas.height*.225*shift:0,canvas.width,canvas.height)
      }else if(bay){
        const angle=game.angle??(reduce?.68:.68+(clock-selectedAt)*.00036)
        const distance=narrow?Math.max(5.4,2.45/aspect):driverBay?4.62:5.15
        camera.fov=narrow?74:46
        camera.position.set(-Math.sin(angle)*distance,driverBay?401.89:402.81,-Math.cos(angle)*distance)
        camera.lookAt(0,driverBay?401.30:401,0)
        camera.setViewOffset(canvas.width,canvas.height,narrow?0:-canvas.width*.234,narrow?canvas.height*.282:0,canvas.width,canvas.height)
      }else if(briefing!==undefined){
        // Keep the selected kart opposite the track title as the camera rolls in.
        const t=reduce?.5:ease(briefing)
        const pos=point(s+4.8-t*.7,d+2.5+t*.4,2.25-t*.35),target=point(s,d,1.03)
        const portrait=aspect<=1
        camera.fov=portrait?Math.max(62,2*Math.atan(.39/aspect)*180/Math.PI):Math.max(42,2*Math.atan(.66/aspect)*180/Math.PI)
        camera.position.set(pos.x,pos.y,pos.z)
        camera.lookAt(target.x,target.y,target.z)
        camera.setViewOffset(canvas.width,canvas.height,portrait?0:-canvas.width*.225,portrait?canvas.height*.185:0,canvas.width,canvas.height)
      }else if(tour){
        const pos=point(s-(narrow?13:9),d,4.3),target=point(s+13,d*.89,1.22)
        camera.fov=narrow?79:62
        camera.position.set(pos.x,pos.y,pos.z)
        camera.lookAt(target.x,target.y,target.z)
        camera.setViewOffset(canvas.width,canvas.height,narrow?0:-canvas.width*.213,narrow?canvas.height*.322:0,canvas.width,canvas.height)
      }else if(parade){
        const front=paradePosition(game.road.length,0,game.standings.length,elapsed)[0]
        const pos=point(front+(narrow?16:13),mix(-4.6,-2.5,roll),4.9)
        const target=point(front-2.6,0,1.08)
        camera.fov=narrow?75:54
        camera.position.set(pos.x,pos.y,pos.z)
        camera.lookAt(target.x,target.y,target.z)
      }else if(show){
        const a=incoming?.27:inspect?1.16:preview?(game.angle??(reduce?.68:anim*.72)):(.63+(reduce?0:.21*roll))
        const centre=preview?0:win?0:clamp(d,-3,3)
        const radius=incoming?13:inspect?narrow?Math.max(18,10.5/aspect):Math.max(13,20/aspect):preview?6:
          result?.shared?9+1.4*(winners?.length??2):packing?(narrow?11.6:10.5):narrow?9.8:8.65-.60*roll
        // Stay inside the cargo doors, including wide group shots and rail-side losses.
        const side=centre-Math.sin(a)*radius
        const pos=point(focus+Math.cos(a)*radius,result?clamp(side,-5.6,5.6):side,inspect?8:preview?2.8:3.82)
        const target=point(focus+(packing?1.25:0),centre+(packing?.68:0),.96)
        camera.fov=inspect?74:narrow?74:48
        camera.position.set(pos.x,pos.y,pos.z)
        camera.lookAt(target.x,target.y,target.z)
        camera.setViewOffset(canvas.width,canvas.height,narrow?0:-canvas.width*(inspect?.253:packing?.045:.19),narrow?canvas.height*(inspect?.29:packing?.04:.245):0,canvas.width,canvas.height)
      }else if(home){
        camera.fov=narrow?57:34
        camera.position.set(-3.6+.34*Math.sin(anim*.37),2.42+.13*Math.sin(anim*.48),-4.66)
        camera.lookAt(0,1,0)
        camera.setViewOffset(canvas.width,canvas.height,narrow?0:-canvas.width*.183,narrow?-canvas.height*.14:0,canvas.width,canvas.height)
      } else {
        camera.fov=Math.max(54,2*Math.atan(.54/aspect)*180/Math.PI)
        const distance=8.1+grid*5.6+(player.speed-22)*.058
        // Catch up to a lane exit or position trade without snapping the view.
        const old=trailState[player.id],swap=old.swap
        const slide=reduce || !old.flash?0:1-ease(clamp(((swap?25:12)-old.flash+alpha)/(swap?14:10),0,1))
        const focusS=s+slide*old.ds,focusD=d+slide*old.dl
        const pos=point(focusS-sign*distance,focusD*(1-.85*grid),4.04+grid*1.5+player.height*.57)
        const target=point(focusS+sign*(8+(player.speed-22)*.45+Math.abs(road.segment(s+14).turn)*150),focusD*(.94-grid*.84)+player.yaw*1.25,1.12+player.height*.24)
        camera.position.set(pos.x,pos.y,pos.z)
        camera.lookAt(target.x,target.y,target.z)
      }
      camera.updateProjectionMatrix()
      const crop=1
      sky.repeat.set(Math.min(.9,aspect*.48),crop)
      sky.offset.set(clamp((1-sky.repeat.x)*.5+near.yaw*.193,0,1-sky.repeat.x),1-crop)
      mist.group.position.set(near.x,near.y,near.z)
      viewAxis.set(0,0,1).applyQuaternion(camera.quaternion)
      mist.group.rotation.y=Math.atan2(viewAxis.x,viewAxis.z)
      for(let i=0;i<2;i++) for(let j=0;j<gates[i].length;j++)
        gates[i][j].material.color.setHex(game.fullField || j<game.judge.tickets[i].length?0x12efaa:0xffce37)
      sparks.count=bits.count=0
      if(lastGame!==game || game.tick<lastFrame)thawAt.fill(-100)
      for(const [row,{group,s:at}] of pickups.entries()){
        group.visible=!home && (!preview || inspect) && !!game.powers.rows.length && (at-s)*sign>-5 && (at-s)*sign<184
        if(!group.visible)continue
        const yaw=point(at).yaw
        for(let i=0;i<group.children.length;i+=2){
          const pack=group.children[i]
          const age=game.powers.pickupAge(row,i/2,visualTick)
          pack.visible=group.children[i+1].visible=age>=tune.pickupRespawn
          if(pack.visible){
            pack.rotation.y=-yaw+.42*Math.sin(anim*2+i)
            pack.children[0].rotation.z=-.53+.28*Math.sin(anim*4+i)
          }else if(!reduce && age>=0 && age<tune.pickupPop){
            const u=age/tune.pickupPop,spread=.27+1.04*u
            for(let n=0;n<pickupParticles && sparks.count<pickupSparkLimit;n++){
              const angle=n*2*Math.PI/pickupParticles+i*.21
              particle.position.set(pack.position.x+Math.cos(angle)*spread,pack.position.y+.44*Math.sin(Math.PI*u),pack.position.z+Math.sin(angle)*spread)
              particle.rotation.set(.6+2*u,angle,angle)
              particle.scale.setScalar(1.8*(1-u))
              particle.updateMatrix()
              sparks.setMatrixAt(sparks.count,particle.matrix)
              sparks.setColorAt(sparks.count++,tint.setHex(n%2?0xbffff6:0xffcd56))
            }
          }
        }
      }

      for(const k of game.field){
        const {group,body,shade,wheels,gear,launcher,checks,frost,flames,pulse,shield,film,trunk,marker,reaction}=karts[k.body]
        const {head,rider,steering,grip,bag,eyes}=karts[k.driver]
        const familiar=!reduce && rematches?.includes(k.driver)
        if(steering.parent!==body)body.add(steering)
        if(vehicleBay){
          if(rider.parent!==parkedPilots)parkedPilots.add(rider,grip)
        }else{
          if(rider.parent!==body)body.add(rider)
          if(grip.parent!==steering)steering.add(grip)
        }
        rider.position.y=0
        rider.rotation.z=0
        steering.position.y=.443
        steering.rotation.z=podium?0:-k.steer*.41
        let a=mix(k.prev,k.s,alpha)-.87,b=mix(k.lateral,k.d,alpha)
        if(parade){
          const slot=game.standings.findIndex(row=>row.id===k.id)
          if(slot<0){group.visible=bag.visible=cups[k.id].visible=false;continue}
          ;[a,b]=paradePosition(game.road.length,slot,game.standings.length,elapsed)
        }
        const p=k.power,cup=cups[k.id]
        cup.visible=false
        const t=(game.tick-game.cutAt)/60+(result?elapsed:0)
        const packed=game.judge.packed.indexOf(k.id)
        const latest=!game.fullField && packed>=0 && (packing?k.id===0:packed===game.judge.packed.length-1)
        const packProgress=clamp((elapsed-.16)/.72,0,1)
        const fold=latest && !reduce?(packing?ease(packProgress):clamp(t/(win?.8:.66),0,1)):1
        const centre=win?0:clamp(d,-3,3)
        if(podium){
          // Stand the medalists on their steps using the full character models.
          group.visible=bag.visible=false
          const {block}=claim.steps[k.id],entry=order.find(r=>r.id===k.id),mascot=standees[k.driver]
          if(!entry || !block.visible)continue
          const rank=entry.place,{x,y}=block.position,won=rank===1
          const enter=steppingOn(elapsed,rank,reduce,arrive)
          const beat=reduce?0:Math.sin(anim*5+k.driver)
          mascot.group.visible=mascot.shadow.visible=true
          mascot.group.position.set(x,600+y+.015,.52*(1-enter))
          mascot.shadow.position.set(x,600+y+.021,mascot.group.position.z)
          mascot.group.scale.setScalar(.99)
          mascot.group.rotation.set(0,-.08*x,beat*(won?.048:.023))
          mascot.head.rotation.set(won?-.13:rank===3?.11:-.025,reduce?0:.12*Math.sin(anim*2+k.id),.045*beat)
          mascot.arms.forEach((arm,i)=>arm.rotation.set(0,0,(i?1:-1)*gesture(k.driver,rank,!i,anim,reduce)))
          continue
        }
        if(driverBay){group.visible=bag.visible=false;continue}
        bag.visible=!game.fullField && !home && !preview && packed>=0 && (win || latest && (!!result || t<2.2))
        if(bag.visible){
          const load=packing?ease(clamp((elapsed-.67)/1.01,0,1)):0
          place(bag,win?finish+.52-packed*1.19+roll*.69:packing?focus+2.7*load:a,
            win?(result.shared?-3.06:-2.12):packing?claimLane:b,(win?.69:.54)+(1-fold)*.18)
          bag.scale.set(.06+.81*fold,.09+.79*fold,.08+.79*fold)
          if(result){
            bag.rotateY(Math.PI-.63)
            if(packing && !reduce){
              bag.position.y+=.24*Math.sin(Math.PI*load)
              bag.rotateZ(.12*Math.sin(2*Math.PI*load))
            }
          }
          eyes.scale.y=anim%1.4<.13?.14:1
        }
        const crossed=game.fullField && !result && !k.active && game.judge.tickets[2].some(hit=>hit.id===k.id)
        group.visible=preview?!k.id || inspect && k.active:home || parade || k.active || crossed || latest && fold<1
        if(!group.visible) continue
        if(parade || k.active || crossed)group.scale.setScalar(1)
        else group.scale.setScalar(1-.985*fold)
        if(home){
          const [x,z]=[[0,0],[-2.7,3],[2.72,1.85],[.35,5.1]][k.id]
          group.position.set(x,0,z)
          group.rotation.set(0,.082*Math.sin(anim*.55+k.id),0)
        }else if(bay){
          group.position.set(0,400,0)
          group.rotation.set(0,0,0)
        }else if(preview || parade)place(group,a,b)
        else if(result){
          group.visible=win?k.active:!k.id || k.id===result.by
          const lane=winners?(winners.findIndex(o=>o.id===k.id)-(winners.length-1)/2)*2.42:centre+(k.id?2.32:0)
          place(group,win?focus-1.4+4.1*roll:focus+(k.id?3.6*roll:.42*fold),lane)
          if(packing && !k.id)group.rotateZ(.19*Math.sin(Math.PI*fold))
        }else{
          place(group,a,b)
          group.rotateY(-k.yaw)
        }
        const marked=!!p.swap || game.field.some(o=>o.active && o.power.swap && o.power.swapTarget===k.id)
        marker.visible=!home && !bay && (!show || inspect) && (!!p.flash || marked || k.braced || !k.bot && game.tick<100 || !!p.immunity || !!p.pop)
        marker.scale.setScalar(p.pop?1.4+(18-p.pop)*.03:marked?1.23:1)
        marker.rotation.y=p.pop || p.flash || marked?anim*6:0
        ;(marker.material as T.MeshBasicMaterial).color.setHex(marked?0xffbd55:k.braced?0xdc97ff:p.immunity || p.flash?0x73ddff:0xfff4c9)
        const sideways=Math.abs(p.side)>Math.abs(p.push)
        reaction.visible=!bay && !!p.wave
        if(reaction.visible){
          const onset=reduce?0:shoveWeight(p.wave)
          reaction.position.set(sideways?Math.sign(p.side)*(1.24+.38*onset):0,2.02+k.height,p.push*-.15)
          reaction.rotation.z=sideways?-Math.sign(p.side)*Math.PI/2:p.push<0?Math.PI:0
          reaction.scale.setScalar(1+.55*onset)
        }
        shade.position.y=.053
        shade.material.opacity=.97/(1+k.height)
        const lift=show || home || k.height?0:road.ramp(k.s,k.d)
        const y=k.height+lift
        shade.position.y+=lift
        marker.position.y=y
        const dragDuration=Math.round(tune.drag*k.statsTune.penalty)
        const age=dragDuration-p.drag+alpha
        const load=reduce?Number(!!p.drag):clamp(Math.min((age-7)/3,p.drag/12),0,1)
        const ignite=clamp(Math.max(p.coffee,p.belt)/13,0,1)
        body.position.y=.861+y-Math.pow(k.spring,suspension[k.body])*.139-load*.185-(!reduce&&p.coffee?.06*ignite:0)+(home?.012*Math.sin(anim*4+k.id):0)
        const recoil=reduce?0:shoveWeight(p.wave)*(p.wave>22?1:.6)
        body.rotation.z=-k.slip*.013-p.side*recoil*.022
        body.rotation.x=(lift?.07:0)+(k.scrub?-.04:0)+k.rise*.017+(k.timer?.042:0)-(p.hit?.188:0)+load*.085+p.push*recoil*.015
        rider.rotation.z=-k.steer*.047+k.slip*.004
        head.rotation.z=-k.steer*.072+k.slip*.004
        head.rotation.x=p.hit?-.21:k.scrub?.13:Math.sin(anim*3+k.id)*.028
        head.rotation.y=rear && !k.bot?1.14:-k.steer*.29+.12*Math.sin(anim*1.46+k.id)
        if(familiar && game.tick===0 && game.countdown){
          head.rotation.y=Math.sign(k.d-game.player.d)*.96
          head.rotation.z=.18*Math.sin(anim*6)
          steering.rotation.z=.26*Math.sin(anim*9)
        }
        if(bay){
          rider.position.y=.38*sit
          steering.position.y+=.12*sit
          body.position.y+=.073*sit
          head.rotation.y=.095*Math.sin(anim*1.6)
        }
        if(home && !reduce){
          const glance=Math.sin(Math.PI*clamp((idle%9-k.id*1.5-1)/1.35,0,1))
          head.rotation.y+=glance*(k.id%2?-.45:.51)
          head.rotation.z+=glance*.1
          if(!k.id){
            const settle=Math.exp(-6*idle)*Math.cos(10*idle)
            rider.position.y+=.17*settle
            head.rotation.x-=.22*settle
            body.position.y-=.041*Math.sin(12*idle)*Math.exp(-4*idle)
          }
        }
        for(const wheel of wheels){
          const front=wheel.position.z<0
          const dy=home||show?0:point(a-wheel.position.z,b+wheel.position.x).y-group.position.y
          wheel.position.y=.399+y+(home||show?0:dy+group.rotation.x*wheel.position.z-group.rotation.z*wheel.position.x)
          wheel.rotation.set(home || bay?0:-a/.392,front && !parade?-k.steer*.35:0,k.active || parade?0:fold*1.5,'YXZ')
        }
        const outfit=k.active && !home && !bay && (!show || inspect)
        const {portal,dash,jump,jets}=effects[k.body],old=trailState[k.id]
        const shifted=!!p.flash && old.swap
        const progress=reduce?0:visualTick
        const side=old.dl>0?-1:1
        dash.visible=outfit && !!p.flash && !shifted
        if(dash.visible){
          dash.position.x=-(reduce?1.85:1.47+p.flash*.088)*side
          dash.scale.x=side
          dash.scale.y=1.28
        }
        portal.visible=outfit && (marked || shifted || k.braced)
        if(portal.visible){
          const spark=k.braced && visualTick-old.hit<13
          portal.position.y=.16+y
          portal.rotation.y=progress*(p.swap?-.095:.095)
          portal.scale.setScalar(k.braced?1.09:shifted && !reduce?1.43-.016*p.flash:1)
          portal.material.opacity=shifted?clamp(p.flash/14,0,1):.93
          ;(portal.material as T.MeshBasicMaterial).color.setHex(k.braced?spark?0xffee72:0xc182ff:p.swap?0xff5aeb:0x3dffeb)
        }
        jump.visible=outfit && k.flying
        jump.scale.y=1.03+.18*Math.sin(progress*.66)
        jets.visible=outfit && k.effect===0 && k.timer>0 && !p.freeze
        jets.scale.z=reduce?.69:clamp((72-k.timer)/10,.05,1)*(1+.11*Math.sin(progress))
        if(outfit && !reduce){
          if(p.swap){
            const tgt=game.field[p.swapTarget]
            for(let j=0;j<24;j++){
              const u=(j/24+progress*.019)%1,g=Math.sin(u*Math.PI)
              fleck(mix(a,tgt.s-.87,u),mix(b,tgt.d,u),1.8+2.4*g,j%2?0xff65fa:0x55ffff,.085,.096,.23)
            }
          }
          if(shifted || marked || k.braced){
            const hit=visualTick-old.hit
            const burst=k.braced && hit<16?1-hit/16:0
            for(let i=0;i<18;i++){
              const ang=i*Math.PI/9+progress*.026,dist=1.78+burst*.9
              const up=(progress*.053+i*.37)%1
              const color=k.braced?burst?0xffea7b:i%2?0xffb637:0xac6fff:i%2?0xff6fff:0x40fffc
              const w=.063+burst*.133
              fleck(a+Math.cos(ang)*dist,b+Math.sin(ang)*dist,y+.26+up*(k.braced?1.74:2.68),color,w,w*3.9,w,burst*ang)
            }
          }
          if(p.hit || p.slip || p.wave || k.flying || p.flash && !shifted || p.coffee || p.belt || jets.visible){
            for(let i=0;i<20;i++){
              const u=(progress*.055+i*.317)%1,dir=i%2?1:-1
              if(p.flash && !shifted)fleck(a+Math.sin(i)*1.35,b+old.dl*u,.4+(i%5)*.34,i%3?0x29faf8:0xffffff,.065,.55,.052,Math.PI/2)
              else if(p.hit || p.slip || p.wave){
                const radius=p.slip?1.12+u*.94:1.21+u*1.18
                const color=p.wave?0xff62cb:p.slip?i%3?0x2dffca:0xf6f782:i%3?0xffb025:0xffffff
                fleck(a+(p.slip?-u*3:Math.cos(i*7)*radius),b+(p.slip?dir:Math.sin(i*7))*radius,y+.17+u*(1-u)*4.87,color,.113,.19,.106,i+u*5)
              }else if(k.flying){
                fleck(a-1.6*u,b+dir*(1.5+u*.39),y*(1-u)+.24,i%3?0xffba2c:0xfff8da,.1,.18,.081,i+u)
              }else{
                const color=i%4===0?0xfffee3:p.coffee?0xff9627:p.belt?0x24ffb7:0x50dfff
                fleck(a-1.1-u*4.38,b+dir*((jets.visible?1.65:.72)+u*.68),y+.38+(i%5)*.162,color,.048,.057,.4+.42*u)
              }
            }
          }
        }
        if(outfit && p.slip && !reduce)group.rotateY(.46*Math.sin(p.slip*.24)*clamp(p.slip/8,0,1))
        const extension=outfit?gearExtension(k,visualTick,reduce):0
        for(const [i,g] of gear.entries()){
          g.visible=k.driver===i && extension>0
          if(g.visible)g.scale.setScalar(extension)
        }
        launcher.visible=outfit && !!game.powers.shots[k.id].life
        checks.visible=outfit && !!p.coffee
        frost.visible=outfit && !!p.freeze
        if(frost.visible){
          thawAt[k.id]=game.tick+p.freeze
          frost.position.y=y
          const rise=reduce?1:clamp((freezeTicks-p.freeze+alpha)/5,0,1)
          frost.scale.set(.8+.2*rise,.08+.92*rise, .8+.2*rise)
        }
        if(outfit && !reduce && !p.freeze)impact('ice',(game.tick+alpha-thawAt[k.id])/19,a,b,y)
        shield.visible=!bay && k.braced
        shield.position.y=1.03+y
        shield.scale.setScalar(1.14)
        shield.material.opacity=(!reduce && visualTick-old.hit<8)?.46:.14
        shield.material.color.setHex(0xad64fe)
        film.visible=outfit && !k.braced && !!(p.bubble || p.pop)
        if(film.visible){
          const burst=p.pop?(18-p.pop+alpha)/18:0
          const expand=reduce || p.pop?1:clamp((tune.bubble-p.bubble+alpha)/10,0,1)
          film.position.y=1.16+y
          film.scale.setScalar(reduce?1:.57+.43*expand+.10*Math.sin(expand*Math.PI)+burst*.54)
          const u=film.material.uniforms
          u.age.value=anim
          u.burst.value=burst
          u.fade.value=p.pop?1:clamp(p.bubble/18,0,1)
          if(p.pop && !reduce)impact('film',burst,a,b,y)
        }
        pulse.visible=!bay && !!p.pulse
        if(pulse.visible){
          const fraction=clamp((tune.pulse-p.pulse)/14,0,1)
          pulse.position.y=.61+y
          const reach=reduce?tune.radius:.95+(tune.radius-.75)*ease(fraction)
          pulse.scale.set(reach,1.24,reach)
          ;(pulse.material as T.MeshBasicMaterial).opacity=reduce?.5:Math.min(.92,p.pulse/11)
        }
        trunk.visible=outfit && !!p.drag
        if(trunk.visible){
          const fall=reduce?1:clamp(age/9,0,1)
          const bounce=reduce?0:Math.sin(Math.PI*clamp((age-9)/10,0,1))
          // Keep the road visible beyond the player's own case.
          const onBoard=!k.id && !rear && !inspect
          trunk.position.y=(onBoard?1.31:1.63)+4.2*(1-fall*fall)+.28*bounce
          trunk.rotation.z=.24*(1-fall)-.071*bounce
          trunk.scale.setScalar((onBoard?.82:1)*(reduce?1:clamp(p.drag/10,0,1)))
          if(!reduce)impact('case',(age-9)/21,a,b,y)
        }
        flames.visible=!bay && !p.freeze && !!(k.effect===0 || k.flying || p.coffee || p.belt)
        flames.scale.z=p.hit || p.drag?.66:k.flying?1.04:k.effect<0?.46+.54*ignite:1
        if(p.coffee>tune.coffee-42){
          const sip=reduce?.55:clamp((tune.coffee-p.coffee+1)/42,0,1)
          cup.visible=true
          place(cup,a-.25,b+1.49-.47*sip,1.94+y+1.07*Math.sin(sip*Math.PI))
          cup.rotateZ(sip*.91)
          cup.scale.setScalar(1.16*clamp(Math.min(sip*6,(1-sip)*5),.08,1))
          if(!reduce)for(let i=0;i<6;i++){
            const f=(i/6+visualTick*.034)%1
            fleck(a-.3,b+1.4-.91*sip+Math.sin(f*10)*.12,y+2.62+Math.sin(sip*Math.PI)+f*.72,0xfff7da,.083,.146,.082)
          }
        }
        if(!home && (!preview || inspect) && !result && !reduce && (k.scrub || k.draft || p.pop || k.spring>.15 || p.slip || flames.visible || p.freeze)){
          tint.setHex(p.freeze?0x64eeff:k.scrub?0xffc34b:flames.visible?0xff7632:0xb7ffff)
          for(let j=0;j<8;j++){
            const u=((game.tick+j*4)%32)/32
            place(particle,a-1.5-u*2,b+(j%2?1:-1)*(.67+u*.39),.14+u*.49)
            if(p.slip)particle.scale.set(1,.33,2.5)
            else particle.scale.setScalar(1-u*.76)
            particle.updateMatrix()
            sparks.setMatrixAt(sparks.count,particle.matrix)
            sparks.setColorAt(sparks.count++,tint)
          }
        }
      }
      bits.visible=bits.count>0
      if(bits.visible){
        bits.instanceMatrix.needsUpdate=bits.instanceColor!.needsUpdate=true
        bits.computeBoundingSphere()
      }
      sparks.visible=sparks.count>0
      if(sparks.visible){
        sparks.instanceMatrix.needsUpdate=sparks.instanceColor!.needsUpdate=true
        sparks.computeBoundingSphere()
      }
      for(const [i,{bag,patch,tiles,walls,trail,pointer}] of effects.entries()){
        const strip=game.powers.strips[i],wall=game.powers.barriers[i]
        tiles.forEach((tile,n)=>{
          tile.visible=!!strip.life
          if(tile.visible){
            const t=reduce?1:clamp((tune.stripLife-strip.life-1.4*n)/5,.04,1)
            place(tile,strip.s+2*n+1,strip.d)
            tile.scale.set(t,reduce?1:1.16+.47*Math.sin(n*1.3-visualTick*.3),1)
          }
        })
        walls.forEach((mesh,n)=>{
          mesh.visible=!!wall.life
          if(!mesh.visible)return
          const side=n?1:-1,edge=side*7.2,gap=wall.d+side*2
          place(mesh,wall.s,(edge+gap)/2)
          mesh.scale.x=Math.abs(edge-gap)
          mesh.scale.y=reduce?1:clamp((tune.barrierLife-wall.life+alpha)/7,.01,1)
          if(!reduce)for(const k of game.field){
            if(!k.active || k.id===i || (k.d-wall.d)*side<=2)continue
            // Fold just the struck arm as the kart crosses its collision line.
            const distance=k.s-wall.s
            if(distance>-.55 && distance<5.3){
              const open=clamp(Math.min((distance+.55)/.96,(5.3-distance)/2.1),0,1)
              mesh.scale.y*=1-.92*ease(open)
            }
          }
        })
        const shot=game.powers.shots[i],trap=game.powers.traps[i],bottle=bottles[i]
        bottle.visible=false
        bag.visible=!!shot.life
        pointer.visible=bag.visible && shot.target===player.id && rear
        trail.visible=bag.visible && !reduce
        if(bag.visible){
          // The collision is scored at the kart's centre. Draw a blocked shot meeting the film instead.
          const target=game.field[shot.target],gap=target.s-shot.s
          const guard=(target.power.bubble || target.braced) && Math.abs(shot.d-target.d)<1.23 && target.height<.3
          const contact=guard?1-ease(clamp(gap/8,0,1)):0
          const lift=pointer.visible && !reduce?ease(clamp((19-gap)/13,0,1)):0
          const depth=shot.s-3.58*contact
          const z=1.16+.67*contact+lift*1.32*(1-contact)
          const size=pointer.visible?1.21+.41*clamp(gap/18,0,1):1.06
          place(bag,depth,shot.d,z)
          bag.scale.setScalar(size)
          bag.rotateZ(Math.sin(anim*10)*.27)
          if(pointer.visible){
            place(pointer,depth,shot.d,z+size*1.04+.2+.12*Math.sin(11*anim))
            pointer.quaternion.copy(camera.quaternion)
            pointer.scale.setScalar(size)
          }
          if(trail.visible){
            place(trail,depth,shot.d,z)
            trail.scale.set(size,size,1+.22*Math.sin(anim*23))
          }
        }
        patch.visible=!!trap.life
        if(patch.visible){
          place(patch,trap.s,trap.d)
          patch.scale.setScalar(reduce?1:clamp((tune.trap-trap.life+1)/9,.1,1))
          if(trap.life>225){
            const drop=reduce?1:clamp((tune.trap-trap.life)/16,0,1)
            bottle.visible=true
            place(bottle,trap.s,trap.d,.39+1.61*(1-drop*drop))
            bottle.scale.setScalar(1.53)
            bottle.rotateZ(1.75*drop)
          }
        }
      }
      renderer.render(scene,camera)
      if(lastGame!==game || Math.abs(lastFrame-game.tick)>=12 || game.events.length || game.result){
        lastGame=game
        lastFrame=game.tick
        const {memory,render,programs}=renderer.info
        canvas.dataset.resources=JSON.stringify({...memory,calls:render.calls,triangles:render.triangles,programs:programs?.length})
      }
    }
    camera.position.set(0,4,12)
    camera.lookAt(0,1,-8)
    await renderer.compileAsync(scene,camera)
    signal.throwIfAborted()
    prepare(scene)
    renderer.render(scene,camera)
    const pixel=new Uint8Array(4)
    gl.readPixels(150,75,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    if(pixel[0]+pixel[1]+pixel[2]===0) throw Error('Blank WebGL frame')
    signal.throwIfAborted()
    if(failed || gl.isContextLost()) throw Error('Could not prepare 3D')
    return {canvas,resize,paint,dispose}
  } catch(error) {dispose();throw error}
}
