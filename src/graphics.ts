import { draw, sky } from './track.ts'
import type { Frame } from './presentation.ts'
import type { prepare, Quality } from './three/renderer.ts'

export function graphics(main:HTMLElement, invalidate:()=>void, interrupted:()=>void) {
  const art=document.getElementById('art')!
  const select=document.getElementById('graphics') as HTMLSelectElement
  const status=document.getElementById('graphicsStatus')!
  const canvas=document.createElement('canvas')
  canvas.width=1280
  canvas.height=720
  let context:CanvasRenderingContext2D|undefined
  let intro:ReturnType<typeof sky>|undefined, course:ReturnType<typeof sky>|undefined
  let variant:string|undefined
  let scene:Awaited<ReturnType<typeof prepare>>|undefined
  let pending:AbortController|undefined, ready:(()=>void)|undefined
  let samples=0, slow=0, lower=false
  const key='youx3:graphics'
  const options=['auto','high','balanced','low','legacy']
  let choice=new URLSearchParams(location.search).get('graphics')
  if(!choice) try { choice=localStorage.getItem(key) } catch { /* session only */ }
  select.value=choice && options.includes(choice) ? choice : 'auto'

  function reset() {
    pending?.abort()
    scene?.dispose()
    pending=scene=undefined
    samples=slow=0
    lower=false
  }
  function settle(mode:string,message:string) {
    pending=undefined
    main.dataset.renderer=mode
    select.options[0].text=select.value==='auto' && mode!=='legacy' ? (mode==='low'?'Auto: Low':'Auto: 3D') : 'Auto'
    status.textContent=message
    invalidate()
    ready?.()
    ready=undefined
  }
  function legacy(message:string) {
    reset()
    context??=canvas.getContext('2d')!
    intro??=sky(true)
    art.replaceChildren(canvas)
    if(message && select.value!=='auto') select.value='legacy'
    settle('legacy',message)
  }
  function loss() {
    if(scene) interrupted()
    legacy('3D unavailable: Using 2D')
  }
  let fitted:string|undefined
  function size() {
    fitted=undefined
    invalidate()
  }
  new ResizeObserver(size).observe(art)
  window.addEventListener('resize',size)

  async function switchMode(quality=select.value) {
    if(quality==='legacy') return legacy('')
    reset()
    art.replaceChildren()
    main.dataset.renderer='preparing'
    status.textContent='Preparing 3D…'
    const request=pending=new AbortController()
    const timeout=setTimeout(()=>{
      if(pending===request) legacy('3D timed out: Using 2D')
    },8000)
    try {
      const {prepare}=await import('./three/renderer.ts')
      request.signal.throwIfAborted()
      const mode=quality==='auto' ? 'balanced' : quality as Quality
      const next=await prepare(mode,request.signal,loss,quality==='auto')
      if(pending!==request) { next.dispose(); return }
      scene=next
      art.replaceChildren(next.canvas,next.labels)
      size()
      settle(next.quality,'')
    } catch {
      if(pending===request) loss()
    } finally { clearTimeout(timeout) }
  }

  // Change rendering quality only between flights. A single gap never selects 2D.
  function adapt() {
    if(!lower) return
    if(main.dataset.renderer==='balanced') void switchMode('low')
    else legacy('Slow rendering: Using 2D')
  }
  select.onchange=()=>{
    try { localStorage.setItem(key,select.value) } catch { /* session only */ }
    select.blur()
    void switchMode()
  }
  void switchMode()
  window.addEventListener('pagehide',event=>{ if (!event.persisted) reset() })
  return {
    sample(dt:number) {
      if(!scene || select.value!=='auto' || document.hidden) return
      if(main.dataset.state==='play' && dt>250 && main.dataset.renderer==='balanced') lower=true
      if(!lower) {
        if(dt>(main.dataset.renderer==='balanced'?28:55)) slow++
        if(++samples===45) {
          lower=slow>=36
          samples=slow=0
        }
      }
      if(main.dataset.state==='home') adapt()
    },
    ready() {
      adapt()
      if(pending) return new Promise<void>(resolve=>{ ready=resolve })
    },
    paint(view:Frame) {
      if(scene) {
        try {
          // Changing the drawing buffer clears it. Fit and draw in the same
          // frame, including a portrait transition before ResizeObserver fires.
          if(fitted!==main.dataset.state){
            scene.resize(art.clientWidth,art.clientHeight)
            fitted=main.dataset.state
          }
          scene.paint(view)
        }
        catch { loss() }
      } else if(!pending && context && intro) {
        if(!view.home && (!course || variant!==view.run.variant)) {
          variant=view.run.variant
          course=sky(false,view.run.variant)
        }
        draw(context,view.home?intro:course!,view)
      }
    }
  }
}
