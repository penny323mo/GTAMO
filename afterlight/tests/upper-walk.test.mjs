import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {travelAt,travelPlayer} from '../src/actors/travel.ts'

const mean=a=>a.reduce((sum,x)=>sum+x,0)/a.length
const span=a=>Math.max(...a)-Math.min(...a)
function correlation(a,b){
 const x=mean(a),y=mean(b)
 let xy=0,xx=0,yy=0
 for(let i=0;i<a.length;i++){
  const u=a[i]-x,v=b[i]-y
  xy+=u*v;xx+=u*u;yy+=v*v
 }
 return xy/Math.sqrt(xx*yy)
}

for(const speed of [1.4,2.2])test('dressed walking shoulder, wrist and palm at '+speed,async t=>{
 const {root,rig}=actor(baseHeight),fast=speed===2.2
 t.after(()=>rig.dispose())
 const skin=root.getObjectByName('BodySkin'),index=skin.geometry.attributes.skinIndex
 const clothes=['Polo','Trousers'].map(name=>root.getObjectByName(name))
 const sides=['Left','Right'].map((name,j)=>{
  // Use palm vertices alone for the centre. Include all digits for clearance.
  const hand=[],palm=[]
  for(let i=0;i<index.count;i++){
   const bone=skin.skeleton.bones[index.getX(i)].name
   if(bone.startsWith(name+'Hand'))hand.push(i)
   if(bone===name+'Hand')palm.push(i)
  }
  assert.ok(hand.length>1000&&palm.length>100)
  return {name,sign:j?-1:1,hand,palm,box:new Box3(),gap:Infinity,rows:[]}
 })
 const source=travelPlayer(),p=new Vector3(),yaw=[],roll=[]
 const at=name=>root.getObjectByName(name).getWorldPosition(new Vector3())
 const vertex=(mesh,i)=>mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld)
 for(let frame=0;frame<96;frame++){
  const phase=frame/96,ref=travelAt(source,phase,speed,0)
  rig.pose({action:'walk',time:0,speed,phase});root.updateMatrixWorld(true)
  const hip=at('Hips'),line=at('LeftArm').sub(at('RightArm'))
  yaw.push(Math.atan2(-line.z,line.x))
  roll.push(Math.asin(line.y/line.length()))
  for(const {name,sign,hand,palm,box,rows} of sides){
   const shoulder=at(name+'Arm'),elbow=at(name+'ForeArm'),wrist=at(name+'Hand')
   const arm=elbow.clone().sub(shoulder),fore=wrist.clone().sub(elbow)
   const centre=new Vector3(),k=sign>0?9:21
   for(const i of palm)centre.add(vertex(skin,i))
   centre.divideScalar(palm.length).sub(hip)
   box.makeEmpty()
   for(const i of hand)box.expandByPoint(vertex(skin,i))
   rows.push({y:centre.y,z:centre.z,x:sign*centre.x,wy:wrist.y-hip.y,wz:wrist.z-hip.z,
    sy:shoulder.y-hip.y,sz:shoulder.z-hip.z,fold:arm.angleTo(fore),swivel:sign*Math.asin(fore.x/fore.length()),
    sourceFold:ref[k+2],sourceSwivel:ref[k+3]})
  }
  // Side clearance beside the moving hip. The separate running-hands test
  // checks actual triangle crossings, including the bag and wrist accessory.
  for(const mesh of clothes)for(let i=0;i<mesh.geometry.attributes.position.count;i++){
   const v=vertex(mesh,i)
   for(const side of sides){
    const {min,max}=side.box
    if(v.y<min.y-.015||v.y>max.y+.015||v.z<min.z-.015||v.z>max.z+.015)continue
    side.gap=Math.min(side.gap,side.sign>0?min.x-v.x:v.x-max.x)
   }
  }
 }
 await t.test('both shoulders carry the stride',t=>{
  const rise=sides.map(({rows})=>span(rows.map(r=>r.sy)))
  t.diagnostic(JSON.stringify({speed,rise,yaw:span(yaw),roll:span(roll)}))
  assert.ok(rise.every(d=>d>(fast?.045:.023)),'shoulder rise')
  assert.ok(span(yaw)>.4&&span(yaw)<.55&&span(roll)>.12&&span(roll)<.23,'shoulder rotation')
  for(const {rows} of sides){
   assert.ok(correlation(rows.map(r=>r.sz),rows.map(r=>r.wz))>.88,'shoulder lead')
  }
 })
 for(const {name,rows,gap} of sides)await t.test(name+' hand',t=>{
  const values=k=>rows.map(r=>r[k]),range=k=>span(values(k))
  const front=.85*Math.max(...values('wz'))
  const lift=mean(rows.filter(r=>r.wz>front).map(r=>r.y))-mean(rows.filter(r=>r.wz<0).map(r=>r.y))
  const fold=correlation(values('fold'),values('sourceFold'))
  const swivel=correlation(values('swivel'),values('sourceSwivel'))
  t.diagnostic(JSON.stringify({speed,name,wrist:range('wy'),palm:range('y'),reach:range('z'),lift,gap,fold,swivel}))
  assert.ok(range('wy')>(fast?.09:.055)&&range('wz')>(fast?.37:.33),'wrist travel')
  assert.ok(range('y')>(fast?.10:.065)&&range('z')>(fast?.42:.37),'skinned palm travel')
  assert.ok(lift>.035,'palm rises as the hand comes forward')
  assert.ok(fold>.4&&swivel>.7,'recorded elbow bend and forearm direction')
  assert.ok(Number.isFinite(gap)&&gap>.01&&Math.max(...values('x'))<.36,'clothing clearance and arm spread')
 })
})
