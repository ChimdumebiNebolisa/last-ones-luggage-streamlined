import * as T from 'three'

export type Point = [number,number,number]
export const steel = 0x718298, edge = 0xc5d4df, shadow = 0x202c42, rubber = 0x0a1220
export const tau = 2*Math.PI

// Join adjacent cross sections into one vertex-coloured buffer per material.
// Coordinates are metres, with the tail toward +Z.
export class Shell {
  private positions:number[]=[]
  private colors:number[]=[]
  private tint=new T.Color()

  face(color:number, ...points:Point[]) {
    this.tint.setHex(color)
    for (let i=2;i<points.length;i++) {
      this.positions.push(...points[0],...points[i-1],...points[i])
      for(let j=0;j<3;j++) this.colors.push(this.tint.r,this.tint.g,this.tint.b)
    }
  }
  join(color:number, a:Point[], b:Point[]) {
    for(let i=0;i<a.length;i++) {
      const j=(i+1)%a.length
      this.face(color,a[i],a[j],b[j],b[i])
    }
  }
  plate(color:number, top:Point[], depth:number, rim=color) {
    const bottom:Point[]=top.map(([x,y,z])=>[x,y-depth,z])
    this.face(color,...top)
    this.join(rim,top,bottom)
    this.face(rim,...bottom)
  }
  box(color:number,x:number,y:number,z:number,w:number,h:number,d:number) {
    const l=x-w/2,r=x+w/2,t=y+h/2,f=z-d/2,b=z+d/2
    this.plate(color,[[l,t,f],[r,t,f],[r,t,b],[l,t,b]],h)
  }
  geometry() {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    g.computeVertexNormals()
    return g
  }
}

export function alloy(roughness=.49,metalness=.38) {
  return new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide})
}
export function light() {
  return new T.MeshBasicMaterial({vertexColors:true, side:T.DoubleSide})
}
export function disc(x:number,y:number,z:number,w:number,h:number,n=12):Point[] {
  return Array.from({length:n},(_,i)=>[x+w*Math.sin(tau*i/n),y+h*Math.cos(tau*i/n),z])
}
export function hex(w:number,d:number,y:number):Point[] {
  return [[-w,y,0],[-w*.68,y,-d],[w*.68,y,-d],[w,y,0],[w*.68,y,d],[-w*.68,y,d]]
}

export function texture(size:number, draw:(c:CanvasRenderingContext2D)=>void) {
  const sheet=document.createElement('canvas')
  sheet.width=sheet.height=size
  draw(sheet.getContext('2d')!)
  const map=new T.CanvasTexture(sheet)
  map.colorSpace=T.SRGBColorSpace
  return map
}

export function softSpot() {
  return texture(128,c=>{
    const fade=c.createRadialGradient(64,64,0,64,64,64)
    for(const [at,alpha] of [[0,1],[.24,.66],[.56,.21],[1,0]]) fade.addColorStop(at,'rgba(255,255,255,'+alpha+')')
    c.fillStyle=fade
    c.fillRect(0,0,128,128)
  })
}

export function pool(map:T.Texture,color:number,w:number,d:number,opacity:number,add=true) {
  const plane=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({
    color,map,transparent:true,opacity,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending
  }))
  plane.rotation.x=-Math.PI/2
  return plane
}

// One prewarmed draw per material. Positive dimensions keep face normals intact.
export function batch(capacity:number,lit=false) {
  const material=lit ? new T.MeshBasicMaterial() : new T.MeshStandardMaterial({roughness:.43,metalness:.34})
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,capacity)
  const transform=new T.Object3D(), tint=new T.Color()
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.setColorAt(0,tint)
  mesh.count=0
  function box(color:number,x:number,y:number,z:number,w:number,h:number,d:number,roll=0,yaw=0,pitch=0){
    if(mesh.count>=capacity) throw Error('Alpine instance capacity exceeded')
    transform.position.set(x,y,z)
    transform.scale.set(w,h,d)
    transform.rotation.set(pitch,yaw,roll,'YXZ')
    transform.updateMatrix()
    mesh.setMatrixAt(mesh.count,transform.matrix)
    mesh.setColorAt(mesh.count++,tint.setHex(color))
  }
  function beam(color:number,a:Point,b:Point,w:number,h=w) {
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const len=Math.hypot(dx,dy,dz)
    if(len<.001) return
    box(color,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,h,len,0,
      Math.atan2(dx,dz),-Math.asin(dy/len))
  }
  return {mesh,box,beam,begin(){mesh.count=0},end(){
    mesh.instanceMatrix.needsUpdate=true
    mesh.instanceColor!.needsUpdate=true
  }}
}
