function gamepad() {
  try { return navigator.getGamepads?.().find(p=>p && p.connected!==false) } catch { return undefined }
}

const codes = ['ArrowLeft','ArrowRight','KeyA','KeyD']

export function controls(active:()=>boolean,analog=false,tilt=()=>0) {
  const keys = new Set<string>()
  const held = new Map<number | string, number>()
  const arrows = ['left','right'].map(id=>document.getElementById(id)!)
  function paint() {
    const pointers = [...held.values()]
    arrows[0].classList.toggle('held',pointers.includes(-1))
    arrows[1].classList.toggle('held',pointers.includes(1))
  }
  let centerStick=false,midpoint=0
  function clear() {
    centerStick=true
    keys.clear()
    held.clear()
    paint()
  }
  for (const [i,button] of arrows.entries()) {
    button.onkeydown = e => {
      if (!active() || e.altKey || e.ctrlKey || e.metaKey || !['Enter',' '].includes(e.key)) return
      e.preventDefault()
      if (!e.repeat) held.set(e.key,i===0 ? -1 : 1)
      paint()
    }
    button.onblur = () => {
      held.delete('Enter')
      held.delete(' ')
      paint()
    }
    button.onpointerdown = e => {
      if (!active() || e.button !== 0) return
      e.preventDefault()
      if(analog && !held.size){
        const bounds=button.parentElement!.getBoundingClientRect()
        midpoint=bounds.left+bounds.width/2
      }
      button.setPointerCapture(e.pointerId)
      held.set(e.pointerId,i===0 ? -1 : 1)
      paint()
    }
    if(analog)button.onpointermove = e => {
      if(!held.has(e.pointerId)) return
      const direction=e.clientX<midpoint ? -1 : 1
      if(held.get(e.pointerId)===direction) return
      held.set(e.pointerId,direction)
      paint()
    }
    button.onpointerup = button.onpointercancel = button.onlostpointercapture = e => {
      held.delete(e.pointerId)
      paint()
    }
  }
  window.addEventListener('keydown',e => {
    if (!active() || e.altKey || e.metaKey || e.ctrlKey || !codes.includes(e.code)) return
    e.preventDefault()
    if (!e.repeat) keys.add(e.code)
  })
  window.addEventListener('keyup',e => {
    keys.delete(e.code)
    if (held.delete(e.key)) paint()
  })
  window.addEventListener('blur',clear)
  function intent() {
    let left = keys.has('ArrowLeft') || keys.has('KeyA')
    let right = keys.has('ArrowRight') || keys.has('KeyD')
    for (const value of held.values()) {
      if (value < 0) left = true
      if (value > 0) right = true
    }
    const pad=gamepad()
    if(pad) {
      if(analog){
        const x=pad.axes[0]||0
        const digital=Number(!!pad.buttons[15]?.pressed)-Number(!!pad.buttons[14]?.pressed)
        if(!digital && Math.abs(x)<=.16) centerStick=false
        if(!centerStick && !left && !right) return digital || Math.sign(x)*Math.max(0,Math.abs(x)-.16)/.84 || tilt()
        return Number(right)-Number(left)
      }
      const l=pad.buttons[14]?.pressed || pad.axes[0]<-.35
      const r=pad.buttons[15]?.pressed || pad.axes[0]>.35
      if(!l && !r) centerStick=false
      if(!centerStick){ left ||= l; right ||= r }
    }
    return left || right?Number(right)-Number(left):tilt()
  }
  return { clear, intent }
}

export function controller(menu:boolean,back:()=>void,pause:()=>void,usingPad?:()=>void) {
  const pad=gamepad()
  if(!pad) { previous.clear(); return }
  const down=new Set(pad.buttons.flatMap((b,i)=>b.pressed?[i]:[]))
  const pressed=(i:number)=>down.has(i) && !previous.has(i)
  if(usingPad && [...down].some(pressed))usingPad()
  if(pressed(1)) back()
  else if(pressed(9)) pause()
  else if(menu){
    const scope=document.querySelector('dialog[open]')??document
    const buttons=[...scope.querySelectorAll<HTMLElement>('button:not(:disabled),select,input,a')].filter(b=>b.offsetWidth)
    const index=buttons.indexOf(document.activeElement as HTMLElement)
    const dir=pressed(12)||pressed(14) ? -1 : pressed(13)||pressed(15) ? 1 : 0
    const selected=buttons[index]
    if(selected instanceof HTMLInputElement && selected.type==='range' && (pressed(14)||pressed(15))){
      selected.valueAsNumber+=pressed(14)?-5:5
      selected.dispatchEvent(new Event('input'))
    } else if(dir && buttons.length) buttons[(index+dir+buttons.length)%buttons.length].focus()
    if(pressed(0)) (selected??buttons.find(b=>b.id==='quickRace')??buttons.find(b=>b.id==='start')??buttons[0])?.click()
  }
  previous=down
}
let previous=new Set<number>()
