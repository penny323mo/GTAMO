import {BufferAttribute,Color,DynamicDrawUsage,IcosahedronGeometry,InstancedMesh,Matrix4,MeshBasicMaterial,Quaternion,Vector3,type Bone,type Object3D} from 'three'
import type {ClothContact} from './cloth-contact.ts'
import type {Body} from '../actors/encounter-pose-ik.ts'
import type {ThrowSurface} from '../life/throw-impact.ts'
import type {DamageImpact} from '../life/encounters.ts'
import type {Physics} from '../sim/physics.ts'

const cap=96
const clamp=(v:number,a=0,b=1)=>Math.min(b,Math.max(a,v))
const up=new Vector3(0,1,0),zero=new Quaternion()
const colours=[0x8e0714,0xb40c16,0xca1722,0x730c14,0x9e0611].map(v=>new Color(v))
const dark=new Color(0x660b12)
// A broad, rounded leading edge and a short capillary tail. The same
// coloured geometry folds flat into an irregular print on the pavement.
function droplet(){
 const shape=new IcosahedronGeometry(1,1)
 const p=shape.getAttribute('position')
 const shade=new Float32Array(p.count*3)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const width=.91+.20*y+.052*Math.sin(5*x+3*z)
  p.setXYZ(i,x*width,y*(1-.11*y),z*width)
  const soft=.67+.24*y+.085*x
  const glint=Math.pow(clamp(.32*x+.80*y+.50*z),22)
  shade[3*i]=soft+.26*glint
  shade[3*i+1]=soft+1.6*glint
  shade[3*i+2]=soft+1.15*glint
 }
 shape.setAttribute('color',new BufferAttribute(shade,3))
 return shape
}
class Drop{
 readonly p=new Vector3()
 readonly v=new Vector3()
 readonly local=new Vector3()
 bone?:Bone
 age=0
 life=0
 radius=0
 floor=0
 stop=0
 tint=0
 landed=false
}

/** One bounded batch, in street coordinates. Only a damage event can start
 * a burst. It is resolved after both skinned actors have posed for this draw. */
export class BloodSpray{
 enabled=true
 readonly stats={hits:0,measuredThrows:0,hero:0,npc:0,active:0,air:0,ground:0,attached:0,peak:0,kind:'',point:[0,0,0]}
 private readonly mesh=new InstancedMesh(droplet(),new MeshBasicMaterial({vertexColors:true,toneMapped:false}),cap)
 private readonly drops=Array.from({length:cap},()=>new Drop())
 private readonly pending:DamageImpact[]=[]
 private cursor=0
 private serial=0
 private readonly anchor=new Vector3()
 private readonly limb=new Vector3()
 private readonly probe=new Vector3()
 private readonly normal=new Vector3()
 private readonly move=new Vector3()
 private readonly axis=new Quaternion()
 private readonly scale=new Vector3()
 private readonly matrix=new Matrix4()
 private readonly tint=new Color()
 readonly cloth?:ClothContact
 private readonly origin:'surface'|'bone'
 private readonly hero:Body
 private readonly resident:(id:number)=>Body|undefined
 private readonly scene:Pick<Physics,'sight'>
 private readonly ground:(x:number,z:number)=>number|undefined
 constructor(group:Object3D,hero:Body,resident:(id:number)=>Body|undefined,scene:Pick<Physics,'sight'>,
   ground:(x:number,z:number)=>number|undefined,cloth?:ClothContact,origin:'surface'|'bone'='bone'){
  this.cloth=cloth;this.origin=origin
  this.hero=hero;this.resident=resident;this.scene=scene;this.ground=ground
  const mesh=this.mesh
  mesh.name='combat:blood'
  mesh.visible=false;mesh.frustumCulled=false;mesh.count=0
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.setColorAt(0,dark)
  mesh.instanceColor!.setUsage(DynamicDrawUsage)
  group.add(mesh)
 }
 readonly emit=(hit:DamageImpact)=>{
  if(!this.enabled||hit.amount<=0||this.pending.length>=33||
    !Number.isFinite(hit.x+hit.y+hit.z+hit.amount+hit.dx+hit.dz))return
  this.pending.push(hit)
 }
 private burst(hit:DamageImpact,projectile?:ThrowSurface){
  const npc=this.resident(hit.id)
  const contact=projectile&&this.origin==='surface'&&hit.kind==='throw'&&!hit.toHero&&
   hit.id===projectile.id&&hit.point?.item===projectile.item&&npc?.joints.pelvis?.parent===projectile.body&&
   Number.isFinite(projectile.point.lengthSq()+projectile.dir.lengthSq())?projectile:undefined
  if(contact){
   // The throw travels on an arc. At the broad-phase contact the centre
   // may already be off to one side, so use the actual incident direction.
   hit={...hit,dx:contact.dir.x,dz:contact.dir.z}
   this.stats.measuredThrows++
  }
  const receiver=hit.toHero?this.hero:npc,source=hit.toHero?npc:this.hero
  const leg=hit.kind==='kick',throwing=hit.kind==='throw'
  const limb=source?.joints[leg?(hit.offhand?'foot.L':'foot.R'):(hit.offhand?'hand.L':'hand.R')]
  const bone=receiver?.joints[leg||hit.bodyHook||throwing?'chest':'head']
  const {anchor,normal,probe}=this
  normal.set(hit.dx,0,hit.dz).normalize()
  const height=leg?.99:hit.bodyHook?1.12:1.5
  anchor.set(hit.x,hit.y+height,hit.z)
  if(bone){
   bone.getWorldPosition(probe)
   if(probe.distanceToSquared(anchor)<.65)anchor.copy(probe)
  }
  const point=hit.point??limb?.getWorldPosition(this.limb)
  const radius=leg||hit.bodyHook||throwing?.155:.103
  // Bind to the receiving surface. A wrist is behind the knuckles, and
  // a kick can approach on a diagonal. Use the measured contact height
  // and a bounded transverse offset instead of a constant-height effect.
  if(point&&Number.isFinite(point.x+point.y+point.z)){
   const side=clamp((point.x-anchor.x)*hit.dz-(point.z-anchor.z)*hit.dx,-radius*.68,radius*.68)
   const vertical=leg||hit.bodyHook?.28:throwing?.72:.13
   anchor.y+=clamp(point.y-anchor.y,-vertical,vertical)
   anchor.x+=side*hit.dz;anchor.z-=side*hit.dx
  }
  anchor.addScaledVector(normal,-radius)
  if(contact)anchor.copy(contact.point)
  const marked=bone&&receiver?.root.visible&&this.cloth?.place(hit,receiver,anchor,contact?.body)
  // The strike can cross a raised arm before it reaches the chest. Launch
  // from the actual first surface, including on a moving sleeve.
  if(marked&&this.cloth&&this.origin==='surface')anchor.fromArray(this.cloth.stats.point)
  const stats=this.stats
  stats.hits++;stats.kind=hit.kind;anchor.toArray(stats.point)
  if(hit.toHero)stats.hero++;else stats.npc++
  const force=clamp((hit.amount+(hit.down?7:0))/27,.27,1)
  const count=5+Math.round(8*force)
  let seed=(Math.imul(++this.serial,2654435761)^hit.id)>>>0
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const side=(hit.offhand?-1:1)*(hit.toHero?-1:1)
  for(let j=0;j<count;j++){
   // The surface print replaces the stuck drop. Keep the airborne plume
   // deterministic, without evicting an unrelated drop from the ring.
   if(j===0&&marked){rand();continue}
   const d=this.drops[this.cursor++%cap]
   d.age=0;d.landed=false;d.p.copy(anchor)
   d.tint=(j+this.serial)%colours.length
   d.bone=j===0&&bone&&receiver?.root.visible?bone:undefined
   d.radius=(j%3===1?.005+.0035*rand():.0105+.008*rand())*(.79+.39*force)
   d.floor=hit.y
   if(d.bone){
    d.life=.56+.26*force
    d.radius*=1.67
    d.local.copy(anchor);d.bone.worldToLocal(d.local)
    continue
   }
   const lateral=(j%3===0?-side:side)*(.42+rand()*.97)*(.62+.74*force)
   const outward=(rand()*1.42-.34)*(.63+.78*force)
   const rise=j===1?-.64:rand()*(1.39+.98*force)-.49
   d.v.set(hit.dx*outward+hit.dz*lateral,rise,hit.dz*outward-hit.dx*lateral)
   const time=(rise+Math.sqrt(rise*rise+19.62*Math.max(0,anchor.y-hit.y)))/9.81
   // Reserve travel against real scenery and vehicles once per drop.
   // On a wall the drop drains vertically instead of crossing the solid.
   probe.copy(anchor).addScaledVector(d.v,time)
   probe.y=anchor.y
   const far=anchor.distanceTo(probe),clear=this.scene.sight(anchor,probe)
   d.stop=clear<far-.001?time*clamp((clear-d.radius)/Math.max(.001,far)):Infinity
   d.life=j%3===1?.19+.17*rand():time+1.75+rand()*2.25
  }
 }
 // Use precisely the live instanced vertex-colour pipeline on the existing
 // one-pixel arrival pass. No additional render or simulated hit is needed.
 prepare(draw:()=>void){
  const mesh=this.mesh
  if(!this.enabled||mesh.visible||mesh.count)return draw()
  mesh.setMatrixAt(0,this.matrix.makeScale(.001,.001,.001))
  mesh.instanceMatrix.needsUpdate=true
  mesh.visible=true;mesh.count=1
  try{if(this.cloth)this.cloth.prepare(draw);else draw()}finally{mesh.visible=false;mesh.count=0}
 }
 draw(seconds:number,projectile?:ThrowSurface){
  if(!this.enabled){if(this.mesh.visible||this.pending.length||this.cloth?.stats.active)this.reset();return}
  if(!this.mesh.visible&&!this.pending.length){this.cloth?.draw(seconds);return}
  const dt=Number.isFinite(seconds)?Math.max(0,seconds):0
  for(const d of this.drops){
   if(!d.life)continue
   d.age+=dt
   if(d.age>=d.life){d.life=0;d.bone=undefined;continue}
   if(d.bone){
    const tip=d.bone.localToWorld(this.probe.copy(d.local))
    if(tip.distanceToSquared(d.p)>.36){d.bone=undefined;d.life=0;continue}
    d.p.copy(tip)
   }else if(!d.landed&&dt){
    const reach=Math.min(dt,d.stop)
    d.stop-=reach
    d.p.x+=d.v.x*reach;d.p.z+=d.v.z*reach
    d.p.y+=d.v.y*dt-4.905*dt*dt;d.v.y-=9.81*dt
    if(!d.stop)d.v.x=d.v.z=0
    if(d.p.y<d.floor+.36){
     const y=this.ground(d.p.x,d.p.z)??d.floor
     if(Math.abs(y-d.floor)>.36){d.life=0;continue}
     if(d.p.y<=y+.005){d.p.y=y+.005;d.landed=true}
    }
   }
  }
  for(const request of this.pending)this.burst(request,projectile)
  this.pending.length=0
  this.cloth?.draw(dt)
  let n=0,air=0,ground=0,attached=0
  const {mesh,axis,scale}=this
  for(const d of this.drops){
   if(!d.life)continue
   const r=d.radius*clamp((d.life-d.age)/(d.landed?.65:.12))
   if(d.landed){
    ground++
    scale.set(r*2.1,.003,r*1.58);axis.setFromAxisAngle(up,d.tint*1.91)
   }else if(d.bone){
    attached++
    scale.set(r,r*(1.1+d.age),r)
    axis.copy(zero)
   }else{
    air++
    scale.set(r*.86,r*(1+Math.min(1.17,d.v.length()*.44)*Math.exp(-d.age*4)),r*.87)
    axis.setFromUnitVectors(up,this.move.copy(d.v).normalize())
   }
   mesh.setMatrixAt(n,this.matrix.compose(d.p,axis,scale))
   mesh.setColorAt(n++,this.tint.copy(colours[d.tint]).lerp(dark,d.landed?.76:d.bone?.45:0))
  }
  mesh.count=n;mesh.visible=n>0
  if(n){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor!.needsUpdate=true}
  const stats=this.stats
  stats.air=air;stats.ground=ground;stats.attached=attached;stats.active=n;stats.peak=Math.max(stats.peak,n)
 }
 reset(){
  this.cloth?.reset()
  this.pending.length=this.cursor=0
  for(const d of this.drops){d.life=0;d.bone=undefined}
  this.mesh.count=0;this.mesh.visible=false
  this.stats.air=this.stats.ground=this.stats.attached=this.stats.active=0
 }
 dispose(){
  this.reset();this.cloth?.dispose()
  const mesh=this.mesh
  mesh.removeFromParent();mesh.material.dispose();mesh.geometry.dispose();mesh.dispose()
 }
}
