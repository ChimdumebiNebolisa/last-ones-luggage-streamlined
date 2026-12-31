import * as T from 'three'
import panorama from './alpine.jpg'
import { aircraft } from './aircraft.ts'
import { chase, fit, laneX } from './projection.ts'
import { runway } from './deck.ts'
import { gates, label, project } from './gates.ts'
import { cloudSea, installations, works } from './station.ts'
import { softSpot } from './kit.ts'
import { landmarks } from './landmarks.ts'
import { lift, pilotRole, type Frame } from '../presentation.ts'

export type Quality='high'|'balanced'|'low'

export async function prepare(quality:Quality,signal:AbortSignal,onLoss:()=>void,auto=false) {
  const image=new Image()
  image.src=panorama
  await image.decode()
  signal.throwIfAborted()
  const canvas=document.createElement('canvas')
  let gl=canvas.getContext('webgl2',{antialias:quality!=='low',alpha:false})
  if(!gl && auto) {
    quality='low'
    gl=canvas.getContext('webgl2',{antialias:false,alpha:false})
  }
  if(!gl) throw Error('WebGL 2 unavailable')
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):''
  if (/SwiftShader|llvmpipe|software rasterizer|Microsoft Basic Render/i.test(gpu)) {
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    throw Error('Software WebGL')
  }
  const renderer=new T.WebGLRenderer({canvas,context:gl})
  const scene=new T.Scene(), sky=new T.Texture(image)
  const labels=document.createElement('div')
  labels.className='telemetry'
  const spot=softSpot()
  let disposed=false,failed=false
  function lost(e:Event) {
    e.preventDefault()
    failed=true
    onLoss()
  }
  function dispose() {
    if(disposed) return
    disposed=true
    signal.removeEventListener('abort',dispose)
    canvas.removeEventListener('webglcontextlost',lost)
    const resources=new Set<{dispose():void}>([sky,spot])
    scene.traverse(o=>{
      if(o instanceof T.Mesh || o instanceof T.Sprite) {
        if(o instanceof T.InstancedMesh) resources.add(o)
        resources.add(o.geometry)
        resources.add(o.material)
        if(o.material.map) resources.add(o.material.map)
      }
    })
    for(const r of resources) r.dispose()
    renderer.dispose()
    if(!gl!.isContextLost()) renderer.forceContextLoss()
    labels.remove()
    canvas.remove()
  }
  canvas.addEventListener('webglcontextlost',lost)
  signal.addEventListener('abort',dispose,{once:true})
  try {
    renderer.debug.onShaderError=()=>{failed=true}
    renderer.outputColorSpace=T.SRGBColorSpace
    sky.colorSpace=T.SRGBColorSpace
    sky.needsUpdate=true
    sky.repeat.set(1,1.60)
    sky.offset.set(0,-.60)
    // A camera-facing skydome panel uses the same texture on every route.
    const horizon=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:sky,fog:false,depthWrite:false}))
    horizon.material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>','gl_Position=vec4(position.xy,1.,1.);')
    }
    horizon.frustumCulled=false
    horizon.renderOrder=-10
    scene.add(horizon)
    scene.fog=new T.FogExp2(0x566d8d,.00385)
    const key=new T.DirectionalLight(0xffd2a6,2.53)
    key.position.set(6,5,-9)
    const fill=new T.HemisphereLight(0xdceaff,0x6b7b97,1.74)
    const bounce=new T.DirectionalLight(0x98baff,.79)
    bounce.position.set(-3,1,4)
    const flight=chase(false),demo=chase(true),external=chase(false)
    external.position.set(0,13.5,25.5)
    external.rotation.x=-.331
    external.updateMatrixWorld()
    const deck=runway(),station=works(),pads=gates(labels,spot),mist=cloudSea(sky),outposts=installations()
    const site=landmarks()
    scene.add(site.group,key,fill,bounce,deck.group,station.group,pads.group,mist.group,outposts.group)
    const ships=Array.from({length:3},(_,i)=>{
      const craft=aircraft(i,spot)
      const tag=label(labels,'pilot pilot'+i)
      const numeral=label(tag,'identity')
      const dwell=label(tag,'dwell')
      const leader=label(tag,'leader')
      scene.add(craft.group)
      return {craft,tag,numeral,dwell,leader}
    })
    function resize(width:number,height=width*9/16) {
      if(!width || !height) return
      const aspect=width/height
      fit(flight,aspect)
      fit(external,aspect)
      const crop=Math.min(1.6,Math.max(.97,.70+aspect*.51))
      sky.repeat.y=crop
      sky.offset.y=1-crop
      const cap={low:960,balanced:1440,high:2160}[quality]
      const w=Math.round(Math.min(cap,cap*Math.sqrt(aspect*9/16),width*devicePixelRatio))
      const h=Math.round(w/aspect)
      if(w!==canvas.width || h!==canvas.height) renderer.setSize(w,h,false)
    }
    resize(Math.min(innerWidth,innerHeight*16/9))
    // Submit all mesh and effect variants before enabling flight.
    await renderer.compileAsync(scene,flight)
    signal.throwIfAborted()
    renderer.render(scene,flight)
    if(failed || gl.isContextLost()) throw Error('3D warm-up failed')
    let lastSite=''
    function paint(view:Frame) {
      const {run,home,sample,paths,reduce}=view
      const camera=home?demo:view.replay?external:flight
      const tick=reduce?0:Math.max(0,sample)
      const cold=[3,4].includes(run.course.chapter),dusk=run.course.chapter===5
      horizon.material.color.setHex(cold?0xaccff4:dusk?0xb399de:0xffffff)
      fill.color.setHex(cold?0xb5ddff:dusk?0xbaadff:0xdceaff)
      key.color.setHex(cold?0xe0f4ff:dusk?0xffae83:0xffd2a6)
      scene.fog!.color.setHex(cold?0x60869f:dusk?0x494268:0x566d8d)
      deck.update(tick,cold?0x0099e9:dusk?0x765aff:0x005bff)
      station.update(tick)
      mist.update(tick,cold?0xaccff4:dusk?0xb399de:0xffffff)
      outposts.update(tick,run.course.chapter)
      site.update(view)
      const count=pads.update(view,camera,quality==='low')
      for(let i=0;i<3;i++) {
        const {craft,tag,numeral,dwell,leader}=ships[i]
        craft.update(view)
        tag.hidden=!paths[i]
        if(tag.hidden) continue
        const x=laneX(paths[i][sample]??2)
        const name=i?'I'.repeat(i):(view.replay?'':'LIVE ')+ 'I'.repeat(run.pass+1)
        if(numeral.textContent!==name) numeral.textContent=name
        dwell.hidden=!!i || !run.dwell || view.replay
        if(!dwell.hidden) dwell.style.setProperty('--held',String(Math.min(6,run.dwell)))
        const h=lift(pilotRole(i,run.pass),run.pass)
        project(tag,camera,x,h+(i?1.85:2.05),0)
        leader.hidden=true
      }
      renderer.render(scene,camera)
      if(lastSite!==run.variant || sample%20===0 || count===9 || sample===run.duration-1) {
        lastSite=run.variant
        canvas.dataset.resources=JSON.stringify({ ...renderer.info.memory, receivers:count, calls:renderer.info.render.calls,
          triangles:renderer.info.render.triangles,programs:renderer.info.programs?.length })
      }
    }
    return {canvas,labels,quality,resize,paint,dispose}
  } catch(error) {
    dispose()
    throw error
  }
}
