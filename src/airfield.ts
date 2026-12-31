import { COURSE, type Variant } from './courses.ts'

export const ink = '#101e36', blue = '#1849ed', orange = '#ff542c', paper = '#fcfaf0'
export type Pen = CanvasRenderingContext2D

export function shape(c: Pen, color: string, ...points: number[]) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  c.closePath()
  c.fillStyle = color
  c.fill()
}

export function line(c: Pen, color: string, width: number, ...xy: number[]) {
  c.beginPath()
  c.moveTo(xy[0], xy[1])
  for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

export function disc(c: Pen, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
  c.fill()
}

function cloud(c: Pen, x: number, y: number, s: number) {
  c.save()
  c.translate(x,y)
  c.scale(s,s)
  const puffs = [[-152,6,43],[-103,-14,51],[-51,-31,57],[15,-50,81],[78,-24,49],[117,-4,43],[161,6,24]]
  for (const [u,v,r] of puffs) disc(c,'#deedf4',u,v+16,r,r*.8)
  for (const [u,v,r] of puffs) disc(c,'#fffef4',u-1,v,r,r*.76)
  shape(c,'#deedf4',-181,10,-83,-4,-51,-19,4,-15,38,-45,71,-16,163,8,103,20,-152,31)
  shape(c,'#c4ddee',-193,23,-14,6,76,12,171,4,116,41,-100,48)
  shape(c,'#ffffff94',-128,-12,-27,-21,31,-18,-49,-13)
  c.restore()
}

function tower(c: Pen, x: number, y: number, s: number, side: number) {
  c.save()
  c.translate(x, y)
  c.scale(side*s,s)
  c.beginPath()
  c.moveTo(-255,159)
  c.quadraticCurveTo(-138,194,0,119)
  c.lineTo(174,194)
  c.lineWidth = 2
  c.strokeStyle = '#557da0'
  c.stroke()
  shape(c,'#5780a3',-24,418,-9,74,9,74,24,418)
  shape(c,'#f5f5e9',-24,418,-9,74,3,74,0,418)
  for (const dy of [119,163,207]) {
    shape(c,'#f06642',-12,dy,12,dy,13,dy+18,-13,dy+18)
    shape(c,'#bf4931',2,dy,12,dy,13,dy+18,2,dy+18)
  }
  line(c,ink,3,0,72,0,0)
  disc(c,orange,0,0,4,4)
  shape(c,orange,0,9,28,15,80,13,61,28,73,39,25,42,0,35)
  shape(c,'#d54428',0,35,27,29,61,28,73,39,25,42)
  shape(c,paper,14,12,25,15,19,40,9,37)
  shape(c,ink,-33,72,33,72,20,95,12,99,-12,99,-20,95)
  shape(c,'#77bdeb',-28,75,3,75,0,88,-19,88)
  line(c,ink,3,-13,73,-10,91)
  shape(c,paper,-35,72,35,72,29,64,-29,64)
  shape(c,'#aac5d2',-19,100,18,100,15,106,-15,106)
  c.restore()
}

export const deck = (home: boolean) => home
  ? { cx: 932, span: 134, y: 506 }
  : { cx: 640, span: 166, y: 516 }

// Keep the perspective origin identical for stationary rails and moving gates.
function runway(c: Pen, home: boolean) {
  const { cx, span, y } = deck(home)
  const band = (a: number, b: number, fill: string) => {
    const top = .19, end = (720-87)/(y-87)
    shape(c,fill,cx+a*span*top,87+(y-87)*top,cx+b*span*top,87+(y-87)*top,
      cx+b*span*end,720,cx+a*span*end,720)
  }
  band(-2.85,2.85,ink)
  band(-2.79,2.79,'#7c9cba')
  band(-2.66,2.66,'#dbe4eb')
  band(-2.57,2.57,ink)
  band(-2.54,2.54,paper)
  band(-2.45,2.45,'#e6e9e9')
  for (const a of [-1.5,.5]) band(a,a+1,'#f4f4ef')
  for (const edge of [-1.5,-.5,.5,1.5]) {
    band(edge-.009,edge+.009,'#c5cfd7')
    band(edge+.009,edge+.022,'#ffffffb0')
  }
  const haze = c.createRadialGradient(cx,155,38,cx,169,207)
  haze.addColorStop(0,'#e8f5f9')
  haze.addColorStop(.3,'#e8f5f9c9')
  haze.addColorStop(1,'#e8f5f900')
  c.fillStyle = haze
  c.fillRect(cx-207,0,414,376)
}

// The scene and deck are built only on course changes. Light varies by circuit,
// but colors identifying the player, echoes and receivers stay the same.
export function sky(home: boolean, variant: Variant = 'A') {
  const canvas = document.createElement('canvas')
  canvas.width = 1280
  canvas.height = 720
  const c = canvas.getContext('2d')!
  const { cx } = deck(home)
  const chapter = COURSE[variant].chapter
  const alpine = chapter>=5, dawn = chapter===3 || chapter===4
  const gradient = c.createLinearGradient(0,0,0,720)
  gradient.addColorStop(0,alpine ? '#6867c6' : dawn ? '#718fcd' : '#65bcfc')
  gradient.addColorStop(.34,alpine ? '#ffdbce' : dawn ? '#ffe4c0' : '#dff4fc')
  gradient.addColorStop(1,'#7ca5ce')
  c.fillStyle = gradient
  c.fillRect(0,0,1280,720)
  const sun = home ? 1118 : dawn ? 337 : 971, sy = home ? 159 : 196
  const glow = c.createRadialGradient(sun,sy,43,sun,sy,230)
  glow.addColorStop(0,'#fff9cfe8')
  glow.addColorStop(1,'#fff9cf00')
  c.fillStyle = glow
  c.fillRect(sun-230,sy-230,460,460)
  disc(c,'#fffbd8',sun,sy,dawn ? 70 : 55,dawn ? 70 : 55)
  for (let i=0; i<9; i++) {
    const x = (i*331)%1280, y = 48+(i*41)%149
    shape(c,'#ffffffa8',x-84,y+5,x,y-6,x+107,y-11,x+15,y-4)
  }
  for (let i=0; i<12; i++) cloud(c,122*i,237+21*Math.cos(i*3),.32+i%3*.13)
  for (let i=0; i<13; i++) {
    const x=i*125-60, y=187+65*Math.sin(i*5.2)**2-(alpine?31:0)
    shape(c,alpine?'#aaaee1':'#a9cde6',x-165,355,x-78,y+44,x-57,y+45,x,y,x+98,355)
    shape(c,alpine?'#777fb8':'#78a6ce',x-47,355,x,y,x+48,y+42,x+62,y+42,x+159,355)
    shape(c,'#fffdf0',x-57,y+45,x,y,x+48,y+42,x+9,y+24,x+15,y+42,x-11,y+19,x-29,y+39)
  }
  for (let i=0; i<10; i++) cloud(c,150*i,362+22*Math.cos(i*4),.62+(i%4)/10)
  for (const side of [-1,1]) {
    for (const [x,y,s] of [[230,207,.32],[353,189,.57],[535,157,1]]) {
      tower(c,cx+side*x*(home ? .82 : 1),y,s,side)
    }
  }
  for (let i=0; i<=7; i++) cloud(c,i*201,490+64*Math.sin(i*1.3),1.1+(i%2)*.35)
  for (let i=0; i<=5; i++) cloud(c,i*287,714+82*Math.cos(i*1.7),1.7)
  runway(c,home)
  return canvas
}

let vapor: HTMLCanvasElement | undefined
export function foreground(c: Pen, home: boolean, x: number, tick: number) {
  if (!vapor) {
    vapor = document.createElement('canvas')
    vapor.width = 460
    vapor.height = 220
    cloud(vapor.getContext('2d')!,230,148,1.16)
  }
  const dy = Math.sin(tick/83)*8, dx = (2-x)*6
  c.drawImage(vapor,(home ? 10 : -319)+dx,347+dy)
  if (!home) c.drawImage(vapor,1143+dx,332-dy)
}
