/** Rooms behind a flat pane. Every point of the glass follows the eye's ray
 * into a box with a far wall, sides, floor, lamps and two pieces of furniture,
 * so a shop shifts as somebody walks past it while the street pays for one quad. */
import type {MeshStandardMaterial,Texture} from 'three'
import type {Node} from 'three/webgpu'
type Nodes=typeof import('three/webgpu').TSL
type Float=Node<'float'>
type Vec3=Node<'vec3'>

export const shopDepth=3.1
let nodes:Nodes|undefined
/** Told once, by whoever opened a renderer that understands node materials. */
export const allowDepth=(t:Nodes|undefined)=>{nodes=t}
export const depthAllowed=()=>!!nodes
export const nodesOf=()=>nodes

/** Attributes: shopAt (metres along and up the pane, its width and height),
 * shopWall (cell corner in the sheet, a number of its own, counter height) and
 * shopInk (what the furniture is painted). */
export function deepen(m:MeshStandardMaterial,map:Texture,bills:readonly [number,number],cell:readonly [number,number]){
  const t=nodes
  if(!t)return false
  const flat=<T extends 'vec3'|'vec4'>(name:string,type:T)=>t.varying(t.attribute<T>(name,type))
  const at=flat('shopAt','vec4'),wall=flat('shopWall','vec4'),ink=flat('shopInk','vec3')
  const W=at.z,H=at.w,D=t.float(shopDepth),seed=wall.z,tall=wall.w
  const n=t.normalWorldGeometry,along=t.vec3(n.z,0,n.x.negate())
  const sight=t.positionWorld.sub(t.cameraPosition),far=sight.length(),ray=sight.div(far)
  const safe=(v:Float)=>t.select(v.abs().lessThan(1e-4),t.float(1e-4),v)
  const dir=t.vec3(safe(t.dot(ray,along)),safe(ray.y),t.max(t.dot(ray,n).negate(),.02)).toVar()
  const p=t.vec3(at.x,at.y,0).toVar(),inv=t.vec3(1).div(dir).toVar()
  // Out through the room.
  const size=t.vec3(W,H,D),out=t.max(p.negate().mul(inv),size.sub(p).mul(inv)).toVar(),exit=t.min(out.x,t.min(out.y,out.z)).toVar()
  const q=p.add(dir.mul(exit)).toVar(),onBack=out.z.lessThanEqual(exit.add(1e-4)),onSide=out.x.lessThanEqual(exit.add(1e-4))
  const slide=t.fract(seed.mul(.618)),share=t.min(1,W.div(H).mul(.45))
  const farUv=t.vec2(q.x.div(W).mul(share).add(slide.mul(share.oneMinus())),q.y.div(H))
  // Either side wall is read from left to right by whoever faces it.
  const sideUv=t.vec2(t.select(dir.x.greaterThan(0),t.float(.94).sub(q.z.div(D).mul(.42)),q.z.div(D).mul(.42).add(.06)),q.y.div(H))
  const tile=t.step(.5,t.fract(q.x.mul(.833))).add(t.step(.5,t.fract(q.z.mul(.833)))).mod(2)
  const lamp=t.step(t.fract(q.x.div(W).mul(2)).sub(.5).abs(),.3).mul(t.step(q.z.mul(.95).fract().sub(.5).abs(),.09))
  const ground=t.mix(t.vec3(.40,.37,.32),t.vec3(.47,.44,.385),tile),sky=t.mix(t.vec3(.60,.585,.54),t.vec3(1.9,1.8,1.55),lamp)
  let uv:Node<'vec2'>=t.select(onBack,farUv,sideUv).toVar(),plain:Vec3=t.select(dir.y.lessThan(0),ground,sky).toVar()
  let bare:Float=t.select(onBack.or(onSide),t.float(0),t.float(1)).toVar(),deep:Float=q.z,reach:Float=exit
  let light:Float=t.select(onBack,t.float(1),t.select(onSide,t.float(.74),t.float(1))).toVar()
  /** A box standing in the room, in front of what has been met so far. */
  const stand=(lo:Vec3,hi:Vec3,left:Float,low:Float,wide:Float,high:Float,goods:Float)=>{
    const a=lo.sub(p).mul(inv),b=hi.sub(p).mul(inv),near=t.min(a,b).toVar(),off=t.max(a,b)
    const enter=t.max(near.x,t.max(near.y,near.z)).toVar(),leave=t.min(off.x,t.min(off.y,off.z))
    const hit=enter.lessThan(leave).and(enter.greaterThan(0)).and(enter.lessThan(reach)).toVar()
    const h=p.add(dir.mul(enter)),k=h.sub(lo).div(hi.sub(lo)).toVar()
    const front=near.z.greaterThanEqual(enter.sub(1e-4)),top=near.y.greaterThanEqual(enter.sub(1e-4))
    const print=front.and(goods.greaterThan(.5)).and(k.y.greaterThan(.1)).and(k.y.lessThan(.93))
    uv=t.select(hit,t.vec2(left.add(k.x.mul(wide)),low.add(k.y.mul(high))),uv).toVar()
    bare=t.select(hit,t.select(print,t.float(0),t.float(1)),bare).toVar()
    plain=t.select(hit,t.select(top,t.vec3(.66,.63,.56),ink.mul(t.select(k.y.greaterThan(.93),t.float(1.35),t.select(t.fract(h.x.mul(1.6)).lessThan(.025).or(k.y.lessThan(.08)),t.float(.6),t.float(1))))),plain).toVar()
    light=t.select(hit,t.select(top,t.float(1.08),t.select(front,t.float(1),t.float(.62))),light).toVar()
    deep=t.select(hit,h.z,deep).toVar();reach=t.select(hit,enter,reach).toVar()
  }
  const hand=t.step(.5,t.fract(seed.mul(.37))),put=(a:number,b:number)=>t.mix(W.mul(a),W.mul(1-b),hand),to=(a:number,b:number)=>t.mix(W.mul(b),W.mul(1-a),hand)
  // A counter well inside, goods standing on it, and a low display by the glass.
  stand(t.vec3(put(.3,.92),0,1.72),t.vec3(to(.3,.92),tall,2.25),t.float(.1),t.float(.1),t.float(.5),t.float(.3),t.float(0))
  stand(t.vec3(put(.4,.62),tall,1.86),t.vec3(to(.4,.62),tall.add(.3),2.1),slide.mul(.6),t.float(.55),t.float(.2),t.float(.13),t.float(1))
  stand(t.vec3(put(.05,.4),0,.32),t.vec3(to(.05,.4),t.mix(t.float(.62),t.float(1.05),slide),.78),slide.mul(.45).add(.04),t.float(.42),t.float(.4),t.float(.34),t.float(1))
  // Shade gathers in the corners and towards the back.
  const edge=t.min(t.min(q.x,W.sub(q.x)),t.min(q.y,H.sub(q.y))).clamp(0,.5).mul(.7).add(.65)
  light=light.mul(t.mix(edge,t.float(1),t.step(reach,exit.sub(1e-3)))).mul(t.exp(deep.mul(-.1)))
  // Bills on the inside of the glass, on two shops in three.
  const bw=t.float(.34),bx=t.mix(t.float(.12),W.sub(.46),hand),by=t.float(.95),b=t.vec2(at.x.sub(bx).div(bw),at.y.sub(by).div(.5))
  const bill=b.x.greaterThan(0).and(b.x.lessThan(1)).and(b.y.greaterThan(0)).and(b.y.lessThan(1)).and(t.fract(seed.mul(.29)).lessThan(.66)).toVar()
  const which=t.floor(t.fract(seed.mul(.71)).mul(4))
  const across=t.vec2(cell[0],cell[1]),inside=wall.xy.add(uv.clamp(.006,.994).mul(across)),poster=t.vec2(bills[0],bills[1]).add(t.vec2(which.add(b.x.clamp(.02,.98)).mul(.25),b.y).mul(across))
  // Edges between surfaces must not pull in the smallest copy of the sheet.
  const lod=t.log2(t.max(1,far.add(t.select(bill,t.float(0),reach)).mul(110).div(t.screenSize.y.mul(.88))))
  const sheet=t.texture(map,t.select(bill,poster,inside)).level(lod).rgb
  const seen=t.select(bill,sheet.mul(.8),t.mix(sheet,plain,bare).mul(light))
  const dark=(m:unknown)=>Math.min(1,(m as MeshStandardMaterial|undefined)?.emissiveIntensity??0)
  const lit=t.uniform(.5).onObjectUpdate(({material})=>.5+.55*dark(material)),day=t.uniform(1).onObjectUpdate(({material})=>1-dark(material))
  // The street in the glass: roofs across the way against the sky, stronger along the pane than through it.
  const turn=t.dot(ray,along).div(dir.z.add(.25)),roofs=t.sin(t.floor(turn.mul(3.1)).mul(12.9)).mul(.09).add(.24)
  const mirror=t.mix(t.vec3(.15,.145,.14),t.vec3(.62,.70,.78),t.smoothstep(roofs,roofs.add(.02),dir.y.add(at.y.mul(.03)))),glance=t.pow(dir.z.min(1).oneMinus(),3).mul(.62).add(.07)
  const shown=t.mix(seen.mul(t.vec3(1,.96,.88)).mul(lit),mirror.mul(day),glance)
  Object.assign(m,{colorNode:t.vec4(.025,.03,.032,1),roughnessNode:t.float(.09),emissiveNode:shown})
  return true
}
