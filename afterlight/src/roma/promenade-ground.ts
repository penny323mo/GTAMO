import {Color,DoubleSide,InstancedMesh,Matrix4,MeshStandardMaterial,Vector3} from 'three'
import {streetTree,foliageMap} from '../city/street-trees.ts'
import {sharedSprays,sprays,type Bough} from '../city/leaf-sprays.ts'
import type {Obstacle} from '../sim/physics.ts'
import {type Form,type V,random} from './furnish-form.ts'
import type {Cluster,Region} from './promenade-kit.ts'

/** Local laydown finish within construction perimeter 1479297719. No proposed tunnel traffic. */
function hardstand(s:Form,f:Form){
 const rng=random(31113),x=362.96,z=231.09
 const at=(i:number,j:number):V=>[x+4.39*i-.17*j,.012,z+.103*i+4.74*j]
 for(let i=0;i<13;i++)for(let j=0;j<10;j++){
  s.quad(at(i,j),at(i,j+1),at(i+1,j+1),at(i+1,j),0xa39480,.87+.17*rng())
 }
 for(let i=0;i<11;i++)f.block(x+i*4.88,.017,256.05,.046,.005,8.66,0x736659)
 for(const side of [-1,1])for(let j=0;j<5;j++){
  f.block(367.85+j*10.7,.017,256.11+side*1.249,10.67,.006,.36,0x9c8977)
  f.block(367.85+j*10.7,.017,256.11+side*1.652,10.67,.006,.11,0x9d8c7e)
 }
}

/** Gravel verge set back from the mapped service road. */
function verge(s:Form){
 const q=(u:number,d:number):V=>[-371.86-u*.618-d*.786,-.001,402.57+u*.786-d*.618]
 for(let i=0;i<22;i++){
  const u=-2+i*5.50,v=u+5.5
  s.quad(q(u,-18.16),q(u,2.98),q(v,2.98),q(v,-18.16),0x958d7b,.93+.04*Math.sin(i*4))
 }
}

/** A belt of vegetation on mapped grass parcels. Individual trunk positions are estimated. */
function belt(g:Cluster,row:[number,number,number][],walls:Obstacle[]){
 const boughs:Bough[]=[],finished=typeof document!=='undefined',{leaves:plain,trunk}=streetTree(false,2,boughs)
 const leaves=finished?sprays(boughs,false,3307):plain,mask=finished?sharedSprays():foliageMap()
 if(finished)plain.dispose()
 const bark=new InstancedMesh(trunk,new MeshStandardMaterial({vertexColors:true,roughness:.88}),row.length)
 const green=new InstancedMesh(leaves,new MeshStandardMaterial({vertexColors:true,map:mask,roughness:.92,
   color:0xa2b288,alphaTest:.395,alphaToCoverage:true,side:DoubleSide}),row.length)
 const mat=new Matrix4(),scale=new Vector3(),tint=new Color(),rng=random(783)
 row.forEach(([x,z,h],i)=>{
  const phase=rng()*6.28
  mat.makeRotationY(phase).scale(scale.set(h*1.39,h,h*(1.22+rng()*.4))).setPosition(x,.003,z)
  tint.setRGB(.54+rng()*.35,.61+rng()*.37,.51+rng()*.27)
  green.setColorAt(i,tint)
  for(const tree of [green,bark])tree.setMatrixAt(i,mat)
  walls.push({x,z,width:.36*h,depth:.36*h,yaw:phase,height:2.8*h})
 })
 for(const tree of [green,bark]){
  tree.name=g.root.name+(tree===green?':leaf':':bark')
  tree.receiveShadow=true
  tree.computeBoundingBox();tree.computeBoundingSphere();g.root.add(tree)
 }
 g.trees=(distance,wet)=>{
  green.visible=bark.visible=distance<265
  green.castShadow=bark.castShadow=distance<54
  green.material.roughness=.92-.29*wet
  bark.material.roughness=.88-.25*wet
 }
}

export function surrounds(groups:Map<Region,Cluster>,walls:Obstacle[],ids:Set<number>){
 const m=groups.get('m44'),y=groups.get('site'),w=groups.get('foreshore')
 if(y&&ids.has(1026990111)&&ids.has(1026990112)){
  hardstand(y.shell,y.facing)
  if(m)belt(m,[[353.1,336.42,1.06],[359.23,334.12,.81],[365.2,335.5,1.15],[372.88,334.6,.88],
    [381.54,333.26,1.03],[387.22,335.7,.89],[396.55,331.14,1.23],[402.14,334.74,.9],[409.42,329.82,1.02]],walls)
 }
 if(w&&[3,4,5,6,7].every(i=>ids.has(1026990110+i))){
  verge(w.shell)
  // Inset from the 543902198 coastline in the same local frame as the grass polygon.
  const row:[number,number,number][]=[],rng=random(16262)
  for(let i=0;i<21;i++){
   const u=-2.41+i*5.76+rng()*1.56,d=21.42+rng()*3.01
   row.push([-371.86-u*.618+d*.786,402.57+u*.786+d*.618,.78+rng()*.51])
  }
  belt(w,row,walls)
 }
}
