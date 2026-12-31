const key='last-ones-luggage-streamlined:mobile'
const angles=[0,90,180,270]
const ranges={low:.55,normal:.42,high:.31}
type Sensitivity=keyof typeof ranges
type Preferences={steering:'touch'|'tilt',sensitivity:Sensitivity,neutral?:{angle:number,value:number}}

export function mobilePreferences(raw:Partial<Preferences>|null):Preferences{
  const neutral=raw?.neutral
  return {
    steering:raw?.steering==='tilt'?'tilt':'touch',
    sensitivity:raw?.sensitivity==='low' || raw?.sensitivity==='high'?raw.sensitivity:'normal',
    neutral:neutral && angles.includes(neutral.angle) && Number.isFinite(neutral.value) && Math.abs(neutral.value)<=1
      ?neutral:undefined
  }
}

export function lateralTilt(beta:number,gamma:number,angle:number){
  const b=beta*Math.PI/180,g=gamma*Math.PI/180
  const x=Math.cos(b)*Math.sin(g),y=Math.sin(b)
  return angle===90?y:angle===180?-x:angle===270?-y:x
}

export function tiltIntent(value:number,sensitivity:Sensitivity){
  const magnitude=Math.max(0,Math.abs(value)-.055)
  return Math.sign(value)*Math.min(1,magnitude/ranges[sensitivity]) || 0
}

const staleMs=1500
const orientation=()=>((screen.orientation?.angle ?? window.orientation ?? 0)+360)%360
type Sensor=typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>}

export function mobileControls(changed:(enabled:boolean)=>void,interrupt:(message:string)=>void){
  const steering=document.querySelector<HTMLSelectElement>('#mobileSteering')!
  const sensitivity=document.querySelector<HTMLSelectElement>('#tiltSensitivity')!
  const enable=document.querySelector<HTMLButtonElement>('#enableTilt')!
  const status=document.querySelector('#tiltStatus')!
  let prefs=mobilePreferences(null)
  try { prefs=mobilePreferences(JSON.parse(localStorage.getItem(key)??'null')) } catch { /* Defaults. */ }
  let listening=false,enabled=false,waiting=false,request=0,angle=orientation()
  let timer=0,last=-Infinity,lastMotion=-Infinity,current=0,filtered=0,sampled=0
  const fresh=(now:number)=>now-Math.max(last,lastMotion)<staleMs
  function save(){
    try { localStorage.setItem(key,JSON.stringify(prefs)) } catch { /* Tab only. */ }
  }
  function update(message:string){
    steering.value=prefs.steering
    sensitivity.value=prefs.sensitivity
    sensitivity.disabled=prefs.steering==='touch'
    enable.hidden=prefs.steering==='touch'
    enable.disabled=waiting
    enable.textContent=enabled?'Recalibrate tilt':prefs.neutral?.angle===orientation()?'Enable tilt':'Enable and calibrate tilt'
    status.textContent=message
    changed(enabled)
  }
  function stop(){
    ++request
    clearTimeout(timer)
    listening=enabled=waiting=false
    last=lastMotion=-Infinity
    current=filtered=0
    removeEventListener('deviceorientation',reading)
    removeEventListener('devicemotion',heartbeat)
    removeEventListener('orientationchange',rotated)
    screen.orientation?.removeEventListener('change',rotated)
  }
  function fallback(message:string){
    const wasEnabled=enabled
    stop()
    update(message+' Touch steering is ready.')
    if(wasEnabled)interrupt(message+' Touch steering is ready.')
  }
  function rotated(){
    if(listening && orientation()!==angle)fallback('The screen rotated. Recalibrate tilt in Settings.')
  }
  function reading(event:DeviceOrientationEvent){
    if(event.beta===null || event.gamma===null || !Number.isFinite(event.beta) || !Number.isFinite(event.gamma))return
    if(orientation()!==angle){rotated();return}
    last=performance.now()
    current=lateralTilt(event.beta,event.gamma,angle)
    if(waiting){
      if(prefs.neutral?.angle!==angle){
        prefs.neutral={angle,value:current}
        save()
      }
      clearTimeout(timer)
      enabled=true
      waiting=false
      filtered=0
      sampled=last
      update('Tilt is ready. Hold either side of the screen to steer by touch at any time.')
    }
  }
  function heartbeat(event:DeviceMotionEvent){
    // Some browsers only emit orientation events when the angle changes.
    if(Number.isFinite(event.accelerationIncludingGravity?.x))lastMotion=performance.now()
  }
  steering.onchange=()=>{
    stop()
    prefs.steering=steering.value==='tilt'?'tilt':'touch'
    save()
    update(prefs.steering==='tilt'?'Hold your device comfortably, then enable and calibrate.':'Hold either side of the screen to steer.')
  }
  sensitivity.onchange=()=>{
    prefs=mobilePreferences({...prefs,sensitivity:sensitivity.value as Sensitivity})
    save()
  }
  enable.onclick=async()=>{
    if(enabled && fresh(performance.now())){
      prefs.neutral={angle,value:current}
      save()
      filtered=0
      update('Tilt recalibrated.')
      return
    }
    stop()
    const sensor=window.DeviceOrientationEvent as Sensor|undefined
    if(!isSecureContext || !sensor){fallback('Tilt is unavailable in this browser or connection.');return}
    const attempt=request
    waiting=true
    update('Hold your device comfortably while tilt starts.')
    try{
      if(sensor.requestPermission && await sensor.requestPermission()!=='granted'){
        if(attempt===request)fallback('Tilt permission was declined.')
        return
      }
    }catch{
      if(attempt===request)fallback('Tilt permission is unavailable.')
      return
    }
    if(attempt!==request)return
    angle=orientation()
    listening=true
    addEventListener('deviceorientation',reading)
    addEventListener('devicemotion',heartbeat)
    addEventListener('orientationchange',rotated)
    screen.orientation?.addEventListener('change',rotated)
    timer=window.setTimeout(()=>fallback('No tilt sensor readings arrived.'),2000)
  }
  addEventListener('pagehide',()=>{
    stop()
    if(prefs.steering==='tilt')update('Enable tilt here when you want to use it.')
  })
  update(prefs.steering==='tilt'?'Enable tilt here when you want to use it.':'Hold either side of the screen to steer.')
  return {
    clear(){
      filtered=0
      sampled=performance.now()
    },
    intent(){
      if(!enabled)return 0
      const now=performance.now()
      if(!fresh(now))return 0
      const target=current-(prefs.neutral?.value??0)
      filtered+=(target-filtered)*(1-Math.exp(-Math.max(0,now-sampled)/80))
      sampled=now
      return tiltIntent(filtered,prefs.sensitivity)
    },
    check(){
      if(enabled && !fresh(performance.now()))fallback('Tilt stopped responding. Re-enable it in Settings.')
    }
  }
}
