import {RepeatWrapping,CanvasTexture,EquirectangularReflectionMapping,SRGBColorSpace,type MeshStandardMaterial,type Texture} from 'three'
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
  const t=new CanvasTexture(c);t.colorSpace=SRGBColorSpace;t.mapping=EquirectangularReflectionMapping;t.wrapS=RepeatWrapping;mirror.map=t
}
export function closeMirror(){mirror.map?.dispose();mirror.map=undefined;finishes.clear()}
/** One set of nodes for every car of a finish: the engine knows a shader again by
 * the nodes it was made of, so a set for each car would be a shader for each car. */
const finishes=new Map<string,object>()
function finish(m:MeshStandardMaterial,kind:string,make:()=>object){
  let set=finishes.get(kind);if(!set)finishes.set(kind,set=make())
  Object.assign(m,set)
}
/** The picture all round, looked up in one direction. Where it meets itself the
 * place jumps from one end to the other, and the plain lookup took its smallest
 * copy there: a thin crack across roofs and rear windows. */
function around(t:NonNullable<ReturnType<typeof nodesOf>>,map:Texture,way:unknown){
  const uv=t.equirectUV(way as never),near=(d:typeof uv)=>t.vec2(d.x.add(.5).fract().sub(.5),d.y)
  return t.texture(map,uv).grad(near(t.dFdx(uv) as typeof uv),near(t.dFdy(uv) as typeof uv))
}
/** The clear varnish over car paint. Paint itself is dull; what makes it read as
 * a car is a second, sharp picture of the street sliding over it, faint seen
 * square on and strong along the edges. Dust gathers on the sills.
 * Chrome, tyres and cloth keep their own finish. */
export function lacquer(m:MeshStandardMaterial,strength=1){
  const t=nodesOf()
  if(!t||!mirror.map||typeof document==='undefined')return false
  const map=mirror.map
  finish(m,`lacquer ${strength}`,()=>{
  const level=t.uniform(1).onRenderUpdate(()=>mirror.level)
  const away=t.normalView.dot(t.positionViewDirection).clamp(0,1).oneMinus()
  const varnish=away.pow(4).mul(.5).add(.05),painted=t.smoothstep(.5,.36,t.materialRoughness).mul(strength)
  // A picture stops at white, but open sky is several times brighter than a wall.
  const street=around(t,map,t.reflectVector).rgb.pow(1.35).mul(2.6)
  // Nothing bright is mirrored from below: the road under a car is in its own shade.
  const low=t.smoothstep(.72,.16,t.positionWorld.y),g=t.positionGeometry
  // Road film: thrown up from the wheels in uneven drifts, thin lower down the doors,
  // and a little settled on whatever lies flat. It is matt, so the varnish dies in it.
  const drift=t.sin(g.z.mul(6.3).add(t.sin(g.y.mul(11)).mul(1.1))).mul(t.sin(g.z.mul(2.1).add(g.x.mul(3.7)))).mul(.5).add(.5)
  const streak=t.sin(g.z.mul(47).add(t.sin(g.y.mul(3)).mul(2))).mul(t.sin(g.z.mul(29))).mul(.5).add(.5)
  const spray=t.smoothstep(1.0,.22,t.positionWorld.y.add(drift.mul(.34))),flat=t.smoothstep(.72,.98,t.normalWorld.y)
  const film=spray.mul(.33).add(flat.mul(drift.mul(.045).add(.025))).add(streak.mul(.018)).mul(painted).clamp(0,.6)
  return {
    colorNode:t.mix(t.materialColor.rgb.mul(t.vertexColor().rgb),t.mix(t.vec3(.2,.185,.163),t.vec3(.115,.103,.09),low),film),
    emissiveNode:t.materialEmissive.add(street.mul(varnish).mul(painted).mul(low.mul(.7).oneMinus()).mul(film.mul(1.5).oneMinus()).mul(level)),
  }})
  m.vertexColors=false
  return true
}
/** Car windows. Looked at squarely they let the cabin through under a faint
 * street; along the side of a car they turn into a mirror of it. No pane is quite
 * flat, so the houses in it bend a little. */
export function glaze(m:MeshStandardMaterial){
  const t=nodesOf()
  if(!t||!mirror.map||typeof document==='undefined')return false
  const map=mirror.map
  finish(m,'glaze',()=>{
  const level=t.uniform(1).onRenderUpdate(()=>mirror.level)
  const away=t.normalView.dot(t.positionViewDirection).clamp(0,1).oneMinus(),clear=away.pow(3).mul(.6).add(.15)
  const p=t.positionWorld,bend=t.vec3(t.sin(p.y.mul(5.1)).mul(.035),t.sin(p.x.add(p.z).mul(3.3)).mul(.03),t.sin(p.y.mul(4.3).add(1)).mul(.035))
  const street=around(t,map,t.reflectVector.add(bend).normalize()).rgb.pow(1.3).mul(1.9)
  return {emissiveNode:t.materialEmissive.add(street.mul(clear).mul(t.smoothstep(.75,1.65,p.y).mul(1.25).add(.2)).mul(level))}
  })
  return true
}
