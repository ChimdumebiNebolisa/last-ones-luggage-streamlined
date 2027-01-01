import panorama from './mayday.svg'
import type { Race } from './sim.ts'
import { legacy } from './legacy.ts'
import type { FinishScene } from './staging.ts'
export type View={game:Race,alpha:number,clock:number,home:boolean,reduce:boolean,boarding?:number,inspect?:boolean,preview?:boolean,bay?:boolean,tour?:boolean,presentation?:'driver'|'vehicle'|'track',rematches?:number[],rear?:boolean,elapsed?:number,finishScene?:FinishScene}

export function graphics(main:HTMLElement,view:()=>View,interrupt:()=>void){
  const select=document.getElementById('graphics') as HTMLSelectElement
  const art=document.getElementById('art')!
  const status=document.getElementById('graphicsStatus')!
  const image=new Image()
  const loading=document.getElementById('loading')!
  loading.dataset.step='game'
  image.src=panorama
  const backdrop=image.decode().then(()=>{
    performance.mark('flight-backdrop')
    loading.dataset.step='backdrop'
  }).catch(()=>{})

  let wanted=new URLSearchParams(location.search).get('graphics')
  if(!wanted) try { wanted=localStorage.getItem('last-ones-luggage-streamlined:graphics') } catch { /* session only */ }
  select.value=wanted && ['auto','legacy','low','balanced','high'].includes(wanted)?wanted:'auto'
  let scene:ReturnType<typeof legacy>|undefined,request:AbortController|undefined
  let slow=0,samples=0,lower=false
  let width=0,height=0
  function measure(){
    const w=art.clientWidth,h=art.clientHeight
    if(w===width && h===height)return
    width=w
    height=h
    if(main.dataset.state!=='play' && main.dataset.state!=='grid') draw()
  }
  function draw(){
    if(!scene || !width || !height) return
    const aspect=width/height
    const cap=main.dataset.renderer==='high'?2160:main.dataset.renderer==='low'?960:1440
    const w=Math.round(Math.min(width*devicePixelRatio,cap,cap*Math.sqrt(aspect*9/16)))
    const h=Math.round(w/aspect)
    if(w!==scene.canvas.width || h!==scene.canvas.height) scene.resize(w,h)
    scene.paint(view())
  }
  function reset(){
    request?.abort()
    scene?.dispose()
    scene=undefined
    samples=slow=0
    lower=false
  }
  async function switchTo(mode=select.value,reason='',resume?:()=>void){
    reset()
    const current=request=new AbortController()
    const {signal}=current
    if(mode==='auto') mode='balanced'
    main.dataset.renderer='preparing'
    main.dataset.requested=select.value
    status.textContent='Preparing graphics…'
    const fail=(message:string)=>{
      if(signal.aborted) return
      if(scene) interrupt()
      void switchTo('legacy',message,resume)
    }
    const timer=mode==='legacy'?undefined:setTimeout(()=>fail('3D timed out'),24000)
    try {
      if(mode==='legacy') scene=legacy(image)
      else {
        const [{scene3d}]=await Promise.all([import('./scene.ts'),backdrop])
        if(signal.aborted) return
        if(!image.naturalWidth)throw Error('Panorama unavailable')
        loading.dataset.step='scene'
        performance.mark('flight-scene')
        const next=await scene3d(image,mode,signal,()=>fail('Graphics interrupted'),gpu=>main.dataset.gpu=gpu)
        if(signal.aborted){next.dispose();return}
        scene=next
      }
      main.dataset.renderer=mode
      art.replaceChildren(scene.canvas)
      draw()
      status.textContent=reason?reason+'. Using Legacy.':mode==='legacy'?'Legacy: Canvas':mode+': WebGL 2'
      document.getElementById('fallback')!.textContent=reason?status.textContent:''
      if(main.dataset.state==='loading'){
        performance.mark('flight-ready')
        main.dataset.state='home'
      }
      if(resume)resume()
      console.info('Race graphics',select.value,mode,main.dataset.gpu,scene.canvas.width,scene.canvas.height)
    } catch(error){
      if(!signal.aborted && mode!=='legacy') fail(error instanceof Error?error.message:'3D unavailable')
      else if(!signal.aborted){
        console.error(error)
        main.dataset.state='loading'
        dispatchEvent(new Event('flight-error'))
      }
    } finally { clearTimeout(timer) }
  }
  select.onchange=()=>{
    if(scene)interrupt()
    try { localStorage.setItem('last-ones-luggage-streamlined:graphics',select.value) } catch { /* session only */ }
    void switchTo()
  }
  measure()
  new ResizeObserver(measure).observe(art)
  addEventListener('resize',measure)
  addEventListener('pagehide',e=>{if(!e.persisted) reset()})
  void switchTo()
  return {
    draw,ready:()=>!!scene,
    sample(ms:number){
      if(select.value!=='auto' || main.dataset.renderer!=='balanced') return
      if(ms>28) slow++
      if(++samples===45){ lower ||= slow>=36; slow=samples=0 }
    },
    adapt(resume?:()=>void){
      if(!lower || select.value!=='auto') return false
      main.dataset.state='loading'
      void switchTo('low','',resume)
      return true
    }
  }
}
