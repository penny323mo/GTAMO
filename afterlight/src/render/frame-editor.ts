import type {PerspectiveCamera} from 'three'

export type Frame={x:number,y:number,width:number,height:number}
export function editDetail(part:string){
  return part==='eyes'?[.35,1.674,.055]:part==='nose'?[.362,1.668,.05]:
    part==='mouth'?[.366,1.661,.049]:part==='ears'?[.374,1.673,.035]:
    part==='hair'?[.452,1.673,.04]:[.422,1.656,.048]
}

/** Work in canvas CSS pixels. Offsetting the sensor keeps the actor centred
 * in the visible pane without distorting the perspective of the face. */
export function frameEditor(camera:PerspectiveCamera,w:number,h:number,pane:Frame,
  zoom:number,scale:number,angle:number,tilt:number,
  detailSpan:number,detailHeight:number,detailOffset:number){
  const cx=pane.x+pane.width*.5,cy=pane.y+pane.height*.5
  const bar=pane.height<300?52:pane.height<470?58:76
  const bodyHeight=Math.max(pane.height*.56,pane.height-2*bar)
  const detailPixels=Math.min(pane.height*.756,pane.width*detailSpan/.329)
  const usable=bodyHeight+(detailPixels-bodyHeight)*zoom
  const target=1.002*(1-zoom)+detailHeight*zoom*scale
  const span=2.244*(1-zoom)+detailSpan*zoom*scale
  const tangent=Math.tan((13-5.3*zoom)*Math.PI/180)
  const radius=span/(2*tangent)+.095*zoom*scale
  camera.setViewOffset(w,h,w/2-cx,h/2-cy,w,h)
  camera.fov=2*Math.atan(tangent*h/usable)*180/Math.PI
  const x=Math.sin(angle)*detailOffset*scale*zoom
  camera.position.set(x,target+radius*(.049-.033*zoom+tilt),radius)
  camera.lookAt(x,target,0)
}
