import { controls,controller } from '../controls.ts'

export function input(active:()=>boolean,back:()=>void,pause:()=>void,usingPad:()=>void,tilt:()=>number){
  const steering=controls(active,true,tilt)
  const keys=new Set<string>(),pointers=new Map<number,number>()
  const armed=[false,false,false],tap=[false,false,false],prior=[false,false,false]
  const codes=['Space','ShiftLeft','ShiftRight','KeyC']
  let cancelled=false,stick=0
  function clear(){
    steering.clear()
    stick=0
    keys.clear()
    pointers.clear()
    tap.fill(false)
    armed.fill(false)
    prior.fill(false)
    cancelled=true
  }
  addEventListener('keydown',e=>{
    if(!active() || !codes.includes(e.code) || e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return
    e.preventDefault()
    if(!e.repeat && !keys.has(e.code)){
      keys.add(e.code)
      tap[e.code==='Space'?0:e.code==='KeyC'?2:1]=true
    }
  })
  addEventListener('keyup',e=>keys.delete(e.code))
  for(const [i,id] of ['item','special','mirror'].entries()){
    const button=document.getElementById(id)!
    button.onpointerdown=e=>{
      if(!active() || e.button!==0) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId,i)
      tap[i]=true
    }
    button.onpointerup=e=>{pointers.delete(e.pointerId)}
    button.onpointercancel=button.onlostpointercapture=e=>{
      if(pointers.delete(e.pointerId) && ![...pointers.values()].includes(i)){
        tap[i]=false
        if(!i) cancelled=true
      }
    }
  }
  addEventListener('gamepaddisconnected',clear)
  addEventListener('blur',clear)
  function sample(){
    let pad:Gamepad|null|undefined
    try { pad=navigator.getGamepads?.().find(p=>p?.connected!==false && p) } catch { /* No controller. */ }
    const axis=pad?.buttons[14]?.pressed?-1:pad?.buttons[15]?.pressed?1:pad?.axes[0]??0
    const dir=Math.abs(axis)>.16?Math.sign(axis):0
    if(dir && dir!==stick)usingPad()
    stick=dir
    function down(i:number){
      const pressed=!!pad?.buttons[[0,2,5][i]]?.pressed
      if(!pressed) armed[i]=true
      const key=i===0?keys.has('Space'):i===1?keys.has('ShiftLeft') || keys.has('ShiftRight'):keys.has('KeyC')
      let held=key || (pressed && armed[i])
      for(const action of pointers.values()) if(action===i) held=true
      const edge=tap[i] || held && !prior[i]
      if(edge && pressed && armed[i])usingPad()
      tap[i]=false
      prior[i]=held
      return {edge,held}
    }
    const item=down(0),boost=down(1),rear=down(2)
    const input={steer:steering.intent(),boost:boost.held,item:item.held,itemPress:item.edge,boostPress:boost.edge,cancel:cancelled && !item.edge,rear:rear.held}
    cancelled=false
    return input
  }
  return {sample,clear,menu:()=>controller(!active(),back,pause,usingPad)}
}
