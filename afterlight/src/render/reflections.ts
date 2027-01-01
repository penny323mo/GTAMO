import {CanvasTexture,EquirectangularReflectionMapping,SRGBColorSpace,type MeshStandardMaterial,type Texture} from 'three'
import {nodesOf} from '../roma/shop-depth.ts'
/** What car paint and glass mirror: a street, not an empty sky. A material must
 * hold it itself: without its own envMap the engine ignores envMapIntensity. */
export const mirror:{map?:Texture;/** How bright the street in it is: 1 by day. */level:number}={level:1}
export function openMirror(){
  const c=document.createElement('canvas');c.width=1024;c.height=512
  const g=c.getContext('2d');if(!g)return
  let n=61;const r=()=>(n=n*16807%2147483647)/2147483647
  const sky=g.createLinearGradient(0,0,0,256);sky.addColorStop(0,'#aebfcb');sky.addColorStop(.5,'#f4f2ea');sky.addColorStop(1,'#fff6e2');g.fillStyle=sky;g.fillRect(0,0,1024,256)
  // Two rows of houses with a gap of sky at each end of the street.
  for(let x=0;x<1024;){
    const w=36+r()*70,far=Math.abs(Math.cos(x/1024*Math.PI*2)),h=34+far*92+r()*26,tone=52+r()*46
    g.fillStyle=`rgb(${tone*1.12},${tone},${tone*.88})`;g.fillRect(x,256-h,w,h)
    g.fillStyle='rgba(255,240,205,.35)';for(let y=256-h+8;y<232;y+=13)for(let k=x+5;k<x+w-7;k+=11)if(r()<.3)g.fillRect(k,y,5,6)
    g.fillStyle='rgba(255,232,185,.85)';if(r()<.6)g.fillRect(x+4,238,w-8,12)
    x+=w
  }
  const road=g.createLinearGradient(0,256,0,512);road.addColorStop(0,'#6d6258');road.addColorStop(.16,'#3b3632');road.addColorStop(1,'#1d1b1a');g.fillStyle=road;g.fillRect(0,256,1024,256)
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.mapping=EquirectangularReflectionMapping;mirror.map=t
}
export function closeMirror(){mirror.map?.dispose();mirror.map=undefined}
/** The clear varnish over car paint. Paint itself is dull; what makes it read as
 * a car is a second, sharp picture of the street sliding over it, faint seen
 * square on and strong along the edges. Dust gathers on the sills.
 * Chrome, tyres and cloth keep their own finish. */
export function lacquer(m:MeshStandardMaterial,strength=1){
  const t=nodesOf()
  if(!t||!mirror.map||typeof document==='undefined')return false
  const level=t.uniform(1).onRenderUpdate(()=>mirror.level)
  const away=t.normalView.dot(t.positionViewDirection).clamp(0,1).oneMinus()
  const varnish=away.pow(4).mul(.55).add(.075),painted=t.smoothstep(.5,.36,t.materialRoughness).mul(strength)
  // A picture stops at white, but open sky is several times brighter than a wall.
  const street=t.texture(mirror.map,t.equirectUV(t.reflectVector)).rgb.pow(1.35).mul(2.6)
  // Nothing bright is mirrored from below: the road under a car is in its own shade.
  const low=t.smoothstep(.72,.16,t.positionWorld.y),dust=low.mul(painted).mul(.42)
  Object.assign(m,{
    colorNode:t.mix(t.materialColor.rgb.mul(t.vertexColor().rgb),t.vec3(.16,.145,.125),dust),
    emissiveNode:t.materialEmissive.add(street.mul(varnish).mul(painted).mul(low.mul(.7).oneMinus()).mul(level)),
  })
  m.vertexColors=false
  return true
}
