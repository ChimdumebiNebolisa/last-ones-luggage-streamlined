const defaults={master:35,radio:45,engine:20,effects:40,menu:25}
type Bus=keyof typeof defaults
const mixKey='last-ones-luggage-streamlined:mix:v1'

function preferences(){
  const mix={...defaults}
  try {
    const raw=JSON.parse(localStorage.getItem(mixKey)??'{}')
    for(const key of Object.keys(mix) as Bus[]){
      if(Number.isInteger(raw[key]) && raw[key]>=0 && raw[key]<=100) mix[key]=raw[key]
    }
  } catch { /* Use safe defaults. */ }
  return mix
}

const tones:Record<string,number[]>={ready:[412,1040,.13],end:[360,138,.14],assist:[293,661,.12],bread:[820,530,.26],ram:[110,46,.35],sleet:[1330,340,.23],land:[127,36,.15],stamp:[330,95,.09],zip:[180,1290,.23],
  bump:[191,47,.09],cone:[520,128,.075],skid:[911,424,.15],boost:[99,445,.36],pickup:[550,1130,.18],
  coffee:[74,364,.49],bubble:[210,670,.32],launch:[830,90,.23],spill:[1066,316,.31],
  pulse:[160,62,.41],trunk:[225,45,.24],hit:[113,33,.25],pop:[881,96,.11],finish:[372,744,.32]}

// One reusable engine per tab. Start the audio graph on a user gesture.
export function flightSound(button:HTMLElement) {
  const player=new Audio()
  const mix=preferences()
  let master:GainNode, radio:GainNode, effects:GainNode, menu:GainNode
  let onReady=()=>{}
  const key='last-ones-luggage-streamlined:muted'
  let muted=false, flying=false, unavailable=false, lastThrust=-1
  let sound:AudioContext|undefined, engine:GainNode, turbine:OscillatorNode, intake:BiquadFilterNode
  try { muted=localStorage.getItem(key)==='1' } catch { /* Session only. */ }

  function label() {
    button.textContent=unavailable?'Retry sound':muted?'Sound off':'Sound on'
    button.setAttribute('aria-pressed',String(!muted && !unavailable))
    button.setAttribute('aria-label',unavailable?'Retry sound':'Sound')
    button.title=unavailable?'Audio unavailable. Select to retry.':''
  }
  function build(ctx:AudioContext) {
    master=ctx.createGain()
    master.gain.value=0
    master.connect(ctx.destination)
    radio=ctx.createGain()
    radio.connect(master)
    ctx.createMediaElementSource(player).connect(radio)
    effects=ctx.createGain()
    effects.connect(master)
    menu=ctx.createGain()
    menu.connect(master)
    engine=ctx.createGain()
    engine.gain.value=0
    engine.connect(master)
    turbine=ctx.createOscillator()
    turbine.type='triangle'
    turbine.frequency.value=148
    turbine.connect(engine)
    turbine.start()
    const air=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
    const samples=air.getChannelData(0)
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
    const wind=ctx.createBufferSource()
    wind.buffer=air
    wind.loop=true
    intake=ctx.createBiquadFilter()
    intake.type='bandpass'
    intake.frequency.value=460
    intake.Q.value=.65
    wind.connect(intake).connect(engine)
    wind.start()
  }
  function power() {
    if(!sound) return
    const time=sound.currentTime
    const gain=(node:GainNode,value:number)=>node.gain.setTargetAtTime(value,time,.02)
    gain(master,muted || document.hidden ? 0 : mix.master/100)
    gain(radio,mix.radio/100)
    gain(engine,flying ? .16*mix.engine/100 : 0)
    gain(effects,mix.effects/100)
    gain(menu,mix.menu/100)
  }
  function unlock() {
    if(muted || document.hidden) return
    if(sound?.state==='running' && !unavailable) { onReady(); return }
    try {
      if(!sound || sound.state==='closed') {
        lastThrust=-1
        const ctx=new AudioContext()
        try { build(ctx) } catch (error) { void ctx.close().catch(()=>{}); throw error }
        sound=ctx
        ctx.onstatechange=()=>{
          if(sound!==ctx || muted) return
          unavailable=ctx.state!=='running'
          label()
        }
      }
      const ctx=sound
      const check=()=>{
        if(sound!==ctx || muted) return
        unavailable=ctx.state!=='running'
        label()
      }
      unavailable=false
      void ctx.resume().then(check,check)
      power()
      onReady()
    } catch { unavailable=true }
    label()
  }
  function hit(level:number,click=false) {
    if (!sound || sound.state==='closed' || muted || unavailable) return
    const now=sound.currentTime
    const wave=sound.createOscillator(), env=sound.createGain()
    wave.type=level===3?'sine':'triangle'
    wave.frequency.value=click?620:215*level
    wave.frequency.exponentialRampToValueAtTime(click?410:335*level,now+(click ? .035:.105))
    env.gain.setValueAtTime(click ? .06:.12,now)
    env.gain.exponentialRampToValueAtTime(.0001,now+(click ? .055:.15+level*.055))
    wave.connect(env).connect(click?menu:effects)
    wave.onended=()=>{ wave.disconnect(); env.disconnect() }
    wave.start()
    wave.stop(now+.35)
  }
  button.onclick=()=>{
    muted=unavailable ? false : !muted
    try { localStorage.setItem(key,muted?'1':'0') } catch { /* Session only. */ }
    if(muted) {
      player.pause()
      power()
      void sound?.suspend().catch(()=>{})
    } else {
      unlock()
      hit(1,true)
    }
    label()
  }
  document.addEventListener('visibilitychange',()=>{
    power()
    if(document.hidden) player.pause()
    else if(sound && !muted) unlock()
  })
  window.addEventListener('pagehide',()=>player.pause())
  document.addEventListener('click',event=>{
    if(event.target instanceof Element && event.target.closest('button,a') && !button.contains(event.target) && !event.target.closest('#steer')){
      unlock()
      hit(1,true)
    }
  },true)
  label()
  const raceTones=new Set<OscillatorNode>()
  return {
    unlock,hit,player,mix,
    clearRace(){
      for(const tone of raceTones)tone.stop()
      raceTones.clear()
    },
    race(cue:string){
      if(!sound || muted || unavailable) return
      const [from,to,length]=tones[cue]
      const osc=sound.createOscillator(),gain=sound.createGain(),now=sound.currentTime
      osc.type=from>500?'sine':from<150?'sawtooth':'triangle'
      osc.frequency.setValueAtTime(from,now)
      osc.frequency.exponentialRampToValueAtTime(to,now+length)
      gain.gain.setValueAtTime(.19,now)
      gain.gain.exponentialRampToValueAtTime(.001,now+length)
      osc.connect(gain).connect(effects)
      osc.onended=()=>{osc.disconnect();gain.disconnect();raceTones.delete(osc)}
      osc.start()
      raceTones.add(osc)
      osc.stop(now+length)
    },
    connect(fn:()=>void){ onReady=fn },
    ready:()=>!!sound && !muted && !document.hidden,
    set(bus?:Bus,value=0){
      if(bus) mix[bus]=value
      else Object.assign(mix,defaults)
      try { localStorage.setItem(mixKey,JSON.stringify(mix)) } catch { /* Session only. */ }
      power()
    },
    active(value:boolean) {
      flying=value
      power()
      if (flying) hit(1)
    },
    steer(speed:number) {
      const thrust=Math.min(1,Math.abs(speed)*28)
      if(!sound || muted || unavailable || thrust===lastThrust) return
      lastThrust=thrust
      const now=sound.currentTime
      turbine.frequency.setTargetAtTime(148+thrust*72,now,.085)
      intake.frequency.setTargetAtTime(790+thrust*1270,now,.09)
    }
  }
}
