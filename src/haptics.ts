// Some desktop browsers expose vibrate() even when the machine has no motor.
export function haptics(button:HTMLButtonElement) {
  const key='last-ones-luggage-streamlined:haptics'
  let enabled=true
  try { enabled=localStorage.getItem(key)!=='0' } catch { /* Session only. */ }
  const phone=()=>typeof navigator.vibrate==='function' && navigator.maxTouchPoints>0 && matchMedia('(any-pointer: coarse)').matches
  let rejected=false
  let failed:GamepadHapticActuator|undefined
  function pad() {
    try { return navigator.getGamepads?.().find(p=>p?.vibrationActuator?.playEffect && p.vibrationActuator!==failed)?.vibrationActuator }
    catch { return undefined }
  }
  function label() {
    const available=!!pad() || (phone() && !rejected)
    const retry=enabled && !available
    button.hidden=!available && !failed && !rejected
    button.textContent=retry?'Retry haptics':enabled?'Haptics on':'Haptics off'
    button.setAttribute('aria-label',retry?'Retry haptics':'Haptics')
    button.setAttribute('aria-pressed',String(enabled && available))
    button.title=retry?'Vibration unavailable. Check device settings or connect a controller.':''
    document.getElementById('hapticStatus')!.textContent=retry && !button.hidden ? 'Vibration unavailable' :
      button.hidden && navigator.maxTouchPoints>0 ? 'No vibration support' : ''
  }
  function pulse(level:number) {
    if(!enabled || document.hidden) return
    const motor=pad()
    if(motor) {
      const reject=()=>{ failed=motor; label() }
      try {
        void motor.playEffect('dual-rumble',{ duration:40+level*28, weakMagnitude:.32+level*.15,
          strongMagnitude:level*.25 }).catch(reject)
      } catch { reject() }
    } else if(!rejected && phone()) {
      try { rejected=!navigator.vibrate(level===3?[35,35,60]:level===2?[28,35,28]:level===1?32:18) }
      catch { rejected=true }
      if(rejected) label()
    }
  }
  function cancel() {
    if(!enabled) return
    try {
      if(!rejected && phone()) navigator.vibrate(0)
      void pad()?.reset().catch(()=>{})
    } catch { /* Disconnected. */ }
  }
  button.onclick=()=>{
    const retry=enabled && !pad() && (!phone() || rejected)
    if(enabled && !retry) cancel()
    enabled=retry || !enabled
    rejected=false
    failed=undefined
    try { localStorage.setItem(key,enabled?'1':'0') } catch { /* Session only. */ }
    label()
    if(enabled) pulse(1)
  }
  window.addEventListener('gamepadconnected',()=>{ failed=undefined; label() })
  window.addEventListener('gamepaddisconnected',label)
  label()
  return {pulse,cancel}
}
