import { PerspectiveCamera } from 'three'

export const LANE=4
export const STEP=.335
export const laneX=(pos:number)=>(pos-2)*LANE
export const rowZ=(at:number,sample:number)=>(sample-at)*STEP

// Same 16:9 film gate as the CSS art box. Portrait crops only the shoulders.
// Shift the optical centre for the menu without yawing the runway.
export function chase(home:boolean) {
  const camera=new PerspectiveCamera(42,16/9,.5,350)
  camera.position.set(0,9.12,20.65)
  camera.rotation.x=-.234
  if(home) camera.setViewOffset(1280,720,-285,0,1280,720)
  camera.updateMatrixWorld()
  return camera
}

// Reveal more sky and foreground in portrait. The horizontal film gate
// remains fixed, including the centre of every lane.
export function fit(camera:PerspectiveCamera,aspect:number) {
  const height=1280/aspect
  camera.setViewOffset(1280,720,0,(720-height)/2,1280,height)
}
