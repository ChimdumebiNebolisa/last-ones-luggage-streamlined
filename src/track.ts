import { receivers, pilotRole, type Frame, type Receiver } from './presentation.ts'
import { DWELL } from './core.ts'
import { blue, deck, disc, foreground, ink, line, orange, paper, shape, type Pen } from './airfield.ts'
export { sky } from './airfield.ts'

const colors = [orange, blue, ink]
const numerals = ['I', 'II', 'III']
const scale = (distance: number) => 86 / (86 + distance)
const height = (ground: number, s: number) => 87 + (ground - 87) * s
const jets: HTMLCanvasElement[] = []

// Paint the rigid airframes once at double resolution. The split delta wings,
// single fins and twin fins keep the three silhouettes legible in monochrome.
function airframe(pilot: number) {
  const sprite = document.createElement('canvas')
  sprite.width = 264
  sprite.height = 236
  const c = sprite.getContext('2d')!
  c.scale(2,2)
  c.translate(66,72)
  const primary = colors[pilot]
  const light = ['#ff9770','#80acff','#748ca8'][pilot]
  const shade = ['#d82c12','#0a289b','#2c425f'][pilot]
  c.lineJoin='round'
  for (const side of [-1,1]) {
    c.save()
    c.scale(side,1)
    const tip = pilot === 0 ? 56 : 51
    line(c,paper,5,0,-66,16,-10,tip-5,10,tip,30,21,21,9,32)
    shape(c,ink,4,-26,17,-9,tip-5,10,tip,30,21,21,9,32,0,24)
    shape(c,primary,5,-24,17,-6,tip-8,11,tip-4,25,14,16)
    shape(c,light,11,-9,tip-8,11,tip-5,18,19,7)
    shape(c,shade,24,15,tip-5,19,tip-4,25,22,18)
    shape(c,paper,26,0,34,4,40,17,31,14)
    if (pilot) {
      shape(c,ink,35,12,47,-15,50,20)
      shape(c,paper,39,10,46,-7,47,15)
      if (pilot===2) shape(c,ink,27,11,36,-10,38,17)
    }
    shape(c,ink,11,1,20,-3,26,8,23,30,11,30)
    shape(c,primary,13,4,19,0,23,9,21,24,14,24)
    shape(c,light,15,5,18,3,18,20,15,19)
    line(c,paper,2,14,26,21,26)
    c.restore()
  }
  shape(c,ink,0,-66,18,-9,15,18,10,32,0,36,-10,32,-15,18,-18,-9)
  shape(c,primary,0,-58,15,-8,11,17,7,27,0,31,-7,27,-11,17,-15,-8)
  shape(c,light,0,-58,0,29,-9,19,-15,-8)
  shape(c,ink,0,-38,9,-13,7,-1,0,3,-7,-1,-9,-13)
  shape(c,'#8cdaff',0,-31,0,-4,-5,-6,-6,-12)
  shape(c,'#315886',1,-28,6,-13,4,-6,1,-4)
  if (pilot===0) {
    shape(c,paper,-9,17,0,7,9,17,0,13)
    shape(c,ink,-8,23,0,16,8,23,0,28)
  } else {
    c.fillStyle = paper
    for (let j=0; j<pilot; j++) c.fillRect(j*7-pilot*3.5+1,7,5,14)
  }
  return sprite
}

function craft(c: Pen, x: number, y: number, size: number, pilot: number, lean: number, pulse: number) {
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  disc(c,'#0824582b',4,24,52,16)
  disc(c,'#08245836',3,20,34,12)
  c.translate(0,-9)
  c.rotate(lean*.14)
  c.scale(1-Math.abs(lean)*.08,1)
  const thrust = pulse + Math.abs(lean)*4
  for (const u of [-17,17]) {
    shape(c,colors[pilot],u-6,27,u+6,27,u,48+thrust)
    shape(c,'white',u-4,27,u+4,27,u,43+thrust)
  }
  if (!pilot) {
    shape(c,orange,-10,29,0,59+thrust,10,29)
    shape(c,paper,-6,30,0,50+thrust,6,30)
  }
  c.drawImage(jets[pilot] ??= airframe(pilot),-66,-72,132,118)
  c.restore()
}

function markings(c: Pen, cx: number, span: number, y: number, tick: number) {
  // Batch the moving lane paint into one path. Lane centers stay clear.
  const strip = (pos:number, w:number, a:number, b:number) => {
    c.moveTo(cx+pos*span*a,height(y,a))
    c.lineTo(cx+(pos+w)*span*a,height(y,a))
    c.lineTo(cx+(pos+w)*span*b,height(y,b))
    c.lineTo(cx+pos*span*b,height(y,b))
    c.closePath()
  }
  for (const rail of [false,true]) {
    c.beginPath()
    for (let d=-(tick%26)-26; d<237; d+=26) {
      const a=scale(d), b=scale(d+12)
      if (rail) {
        strip(-2.785,.12,a,b)
        strip(2.665,.12,a,b)
      } else {
        for (let j=-1.5; j<2; j++) strip(j-.01,.02,a,b)
      }
    }
    c.fillStyle = rail ? blue : '#8294aa'
    c.fill()
  }
}

function trail(c: Pen, path: readonly number[], tick: number, cx: number, span: number,
  y: number, pilot: number, reduce: boolean) {
  const length=Math.min(reduce?8:27,tick)
  if (length<2) return
  const color=colors[pilot]
  const fade=c.createLinearGradient(0,y,0,height(y,scale(-length)))
  fade.addColorStop(0,color+'92')
  fade.addColorStop(1,color+'00')
  c.beginPath()
  for (const side of [-1,1]) {
    for (let i=0; i<=length; i++) {
      const k=side<0?i:length-i, s=scale(-k)
      const w=(pilot ? 19 : 25)*(1-k/length*.7)
      c.lineTo(cx+((path[tick-k]-2)*span+side*w)*s,height(y,s))
    }
  }
  c.fillStyle=fade
  c.fill()
}

function identity(c: Pen, x: number, y: number, pilot: number, pass: number, dwell: number) {
  const half = pilot ? 22 : 45
  shape(c,paper,x-half-3,y-3,x+half+3,y-3,x+half+3,y+32,x-half-3,y+32)
  c.fillStyle = pilot ? colors[pilot] : ink
  c.fillRect(x-half,y,half*2,29)
  c.fillStyle = paper
  c.font = '900 19px Arial, sans-serif'
  c.textAlign='center'
  c.fillText(pilot ? numerals[pilot-1] : 'LIVE '+numerals[pass],x,y+22)
  if (!pilot && dwell) {
    c.fillStyle=ink
    c.fillRect(x-half,y-14,half*2,14)
    for (let i=0;i<DWELL;i++) {
      c.fillStyle=i<dwell ? orange : '#647a96'
      c.fillRect(x-half+4+i*14,y-11,12,8)
    }
  }
}

// At the ship the cross-section is 1:1. Clip the rear of long corridors
// before it reaches the perspective horizon behind the camera.
export const canvasHull=64
export function section(r:Receiver,tick:number,span:number,size:number) {
  const at=scale(Math.max(r.first,Math.min(r.last,tick))-tick)
  const rear=Math.max(r.first,tick-48)
  return { at, rear:scale(rear-tick), exit:scale(r.last-tick),
    from:r.to===r.x?r.x:r.x+(r.to-r.x)*(rear-r.first)/(r.last-r.first),
    gap:r.r*span+(r.row.kind==='gate' ? canvasHull*size : 0) }
}

export function draw(c:Pen,background:HTMLCanvasElement,view:Frame) {
  const {run,home,reduce,paths,sample:tick,hit}=view
  const {cx,span,y}=deck(home)
  const lane=(pos:number,s=1)=>cx+(pos-2)*span*s
  c.drawImage(background,0,0)
  if(!reduce) foreground(c,home,paths[0][tick]??2,tick)
  markings(c,cx,span,y,reduce ? 0 : tick)
  const rows:Receiver[]=[]
  receivers(view,r=>rows.push(r))
  rows.sort((a,b)=>b.first-a.first)
  for(let j=paths.length-1;j>=0;j--){
    const role=pilotRole(j,run.pass)
    const path=paths[j], ground=y-j*104
    const xs=lane(path[tick]??2),size=j?.84:1
    trail(c,path,tick,cx,span,ground,j,reduce)
    for(const r of rows){
      if(r.role!==role) continue
      const {at,rear:a,exit:b,from,gap}=section(r,tick,span,size)
      const entry=height(ground,a),exit=height(ground,b)
      const x=lane(r.center,at), yy=height(ground,at)
      const gate=r.row.kind==='gate'
      const color=r.latched || r.opening===1 ? '#29ffc0' : gate ? orange : r.row.kind==='sync'?'#ca84ff':'#45dfff'
      c.save()
      c.globalAlpha=j?.69:1
      if(!gate) shape(c,ink,lane(from,a)-gap*a,entry,lane(from,a)+gap*a,entry,lane(r.to,b)+gap*b,exit,lane(r.to,b)-gap*b,exit)
      for(const side of [-1,1]){
        line(c,color,6*at,lane(from,a)+side*gap*a,entry,lane(r.to,b)+side*gap*b,exit)
        if(gate){
          const lip=x+side*gap*at*r.opening
          const edge=lane(2+side*2.75,at)
          const h=(j?34:55)*at
          c.fillStyle=ink
          c.fillRect(lip,yy-h,edge-lip,h)
          line(c,color,6*at,lip,yy,lip,yy-h,edge,yy-h)
          line(c,'#92a9bf',3*at,lip,yy-h*.33,edge,yy-h*.33)
        }
      }
      line(c,paper,4*at,lane(from,a),entry,lane(r.to,b),exit)
      if(!gate) line(c,r.held?orange:color,5*at,x-gap*at,yy,x+gap*at,yy)
      if(!j && tick<r.first){
        c.font='bold 22px Arial'
        c.textAlign='center'
        c.fillStyle=ink
        const ty=yy-(gate?58:12)*at
        c.fillRect(x-35,ty-26,70,30)
        c.fillStyle=paper
        c.fillText(r.row.id+' '+(r.side??(r.to===r.x?'':r.to>r.x?'→':'←')),x,ty-3)
      }
      if(gate){
        for(const [i,id] of r.row.requires!.entries()){
          const source=run.event(id,tick)
          if(!source) continue
          const rail=lane(i%2?-.52:4.52),sy=y-('AOP'.indexOf(id[0])+1)*104
          const progress=Math.min(1,(tick-source.tick)/24)
          const tx=lane(r.center,at)
          line(c,orange,3,rail,sy,rail,yy,tx,yy)
          if(progress<1){
            line(c,orange,3,lane(source.x),sy,rail,sy)
            disc(c,paper,rail+(tx-rail)*progress,yy,7,7)
          }
        }
      }
      c.restore()
    }
    if(!j && hit)disc(c,'#ffca4680',xs,ground,72,33)
    const lean=!reduce && tick>0 ? (path[tick]-path[tick-1])*28 : 0
    craft(c,xs,ground,size,j,lean,reduce?0:Math.sin(tick*.37+j)*3)
    identity(c,xs+(j?66:0),ground+(j?-6:62),j,run.pass,run.dwell)
  }
  if (home) {
    const fade=c.createLinearGradient(456,0,685,0)
    fade.addColorStop(0,paper)
    fade.addColorStop(1,'#fcfaf000')
    c.fillStyle=fade
    c.fillRect(0,0,685,720)
  }
}
