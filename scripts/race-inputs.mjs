export async function drive(p,commands,end){
  return p.evaluate(({commands,end})=>{
    const f=document.querySelector('#play'),main=document.querySelector('main')
    let tick=+f.dataset.tick
    const held=window.pressed??=[]
    const move=at=>{
      while(tick<at && main.dataset.state==='play'){
        const dt=Math.min(at-tick,14)
        advanceTime(dt*1000/60)
        tick+=dt
      }
    }
    for(const [t,u,flags] of commands){
      if(t<tick || t>=end)continue
      move(t)
      for(const [i,code] of ['ArrowLeft','ArrowRight','ShiftLeft','Space','KeyC'].entries()){
        const down=[u===-1,u===1,!!(flags&1),!!(flags&2),!!(flags&32)][i]
        if(held[i]!==down)dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code,bubbles:true}))
        held[i]=down
      }
    }
    move(end)
    return {...f.dataset,finish:document.querySelector('#finish').textContent,state:main.dataset.state}
  },{commands,end})
}
