import {Color,DoubleSide,StaticDrawUsage,Group,InstancedMesh,Matrix4,MeshStandardMaterial,Vector3} from 'three'
import {cullRigidInstances} from '../render/instance-frustum.ts'
import type {Point} from '../world/types.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {palm} from './plaza-green.ts'

// Match the 14 feathered fronds in plaza-green at the same root and scale.
// A distant rachis and its leaflets become a single folded, tapered blade.
function foldedPalm(){
 const f=new Form(),rng=random(583403)
 for(let j=0;j<6;j++){
  const point=(i:number):V=>[.17*Math.sin(i*1.07*.42),i*1.07,0]
  f.pipe(point(j),point(j+1),j===0?.23:.18-.012*j,.168-.012*j,0x897766,6,false)
 }
 for(let j=0;j<14;j++){
  const a=j*2.39996,u=Math.sin(a),v=Math.cos(a),d=1.77+1.23*rng()
  const h=.69+1.66*rng(),fall=1.46+2.6*rng()
  const tip=(i:number,k:number):V=>{
   const t=i/5,w=.026+.399*Math.sin(t*Math.PI)**.66,b=k*w
   return [.105+u*d*t+b*v,6.46+h*t*1.7-fall*t*t-Math.abs(b)*.7,v*d*t-u*b]
  }
  // Ten narrow leaflets a side, swept towards the tip and drawn to a point. Five broad
  // ones read as a stack of flat shards on every frond that stands upright.
  for(let n=0;n<10;n++)for(const k of [-1,1]){
   const i=.3+n*.47,end=Math.min(5,i+.72)
   const hex=[0x42592b,0x4e6932,0x5d7938,0x537332][(j+n)%4]!,gain=k<0?.89:1.105
   f.tri(f.vertex(tip(i,0),hex,gain),f.vertex(tip(i+.4,0),hex,gain),f.vertex(tip(end,k*1.16),hex,gain))
  }
  for(const i of [0,2.5])f.quad(tip(i,-.09),tip(i,.09),tip(i+2.5,.09),tip(i+2.5,-.09),0x66703a,1)
  // The close mesh consumes three variations for each of its 16 leaflets.
  for(let k=0;k<48;k++)rng()
 }
 return f.geometry()
}
export function approachPalms(parent:Group,sites:Point[]){
 if(!sites.length)return
 const root=new Group(),rng=random(406141279)
 root.name='亞馬喇 · 海岸棕櫚'
 const mat=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.85})
 const batches=[palm(),foldedPalm()].map((g,i)=>{
  const m=new InstancedMesh(g,mat,sites.length)
  m.name=i?'亞馬喇 · 棕櫚遠景':'亞馬喇 · 羽狀複葉'
  m.castShadow=i===0;m.receiveShadow=true
  m.instanceMatrix.setUsage(StaticDrawUsage)
  cullRigidInstances(m);root.add(m)
  return m
 })
 parent.add(root)
 const local=sites.map(([x,z])=>{
   const r=1.09*(.82+rng()*.36)
   const model=new Matrix4().makeRotationY(tau*rng()).scale(new Vector3(r,r*(.81+.39*rng()),r)).setPosition(x,0,z)
   return {x,z,model,colour:new Color().setScalar(.64+.51*rng()),tier:-1}
 })
 let px=Infinity,pz=Infinity
 return (x:number,z:number)=>{
  if(Math.abs(x-px)+Math.abs(z-pz)<1.5)return
  px=x;pz=z
  let dirty=false
  for(const p of local){
   const sq=(x-p.x)**2+(z-p.z)**2
   const k=sq>(p.tier===2?410:437)**2?2:sq<(p.tier===0?39:34)**2?0:1
   if(k!==p.tier){p.tier=k;dirty=true}
  }
  if(!dirty)return
  for(const batch of batches)batch.count=0
  for(const p of local){
   if(p.tier===2)continue
   const m=batches[p.tier]
   m.setMatrixAt(m.count,p.model);m.setColorAt(m.count++,p.colour)
  }
  for(const m of batches){
   m.visible=m.count>0;m.instanceMatrix.needsUpdate=true
   if(m.instanceColor)m.instanceColor.needsUpdate=true
   m.boundingSphere=null
  }
 }
}
