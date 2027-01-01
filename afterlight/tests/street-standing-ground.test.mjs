import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {BufferGeometry,MeshStandardMaterial,Sphere,Vector3} from 'three'
import {buildFigure,settleStance,soleGap,writeGait} from '../src/actors/figures.ts'
import {FigureGait,readMotions} from '../src/actors/figure-gait.ts'
import {unpack} from '../src/actors/figure-pack.ts'
import {aggregateSheet} from '../src/render/weathering.ts'
const dir=new URL('../public/assets/',import.meta.url),read=n=>{const b=readFileSync(new URL(n,dir));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}
const walk=readMotions(read('people-motion.bin')),poses=readMotions(read('people-stand.bin'))
const people=readdirSync(dir).filter(n=>/^person-.*\.bin$/.test(n))
test('whoever stands in the street has shoes on the paving, in every recorded way of standing',()=>{
 assert.ok(people.length>10);let floated=0
 for(const file of people){
  const {meta}=unpack(read(file)),g=new BufferGeometry();g.boundingSphere=new Sphere()
  const f=buildFigure({id:file.slice(7,-4),sex:'m',bones:meta.bones,height:meta.height,levels:[g,g,g],material:new MeshStandardMaterial()})
  assert.ok(Math.abs(soleGap(f))<.02,file+' at rest '+soleGap(f))
  for(const [id,clip] of poses.clips){
   const gait=new FigureGait(walk,'m',0);gait.stance={set:poses,clip,offset:0}
   for(let i=0;i<40;i++)gait.update({time:i/20,speed:0,yaw:0})
   writeGait(f,gait);if(soleGap(f)>.04)floated++
   settleStance(f);assert.ok(Math.abs(soleGap(f))<.005,`${file} ${id} ${soleGap(f)}`)
  }
 }
 assert.ok(floated>people.length,'the recordings no longer need settling: '+floated)
})
test('the stones in the asphalt tile without a seam and keep the middle grey',()=>{
 const t=aggregateSheet(),{data,width:n}=t.image;let sum=0,step=0,seam=0
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const v=data[(j*n+i)*4];sum+=v;step+=Math.abs(v-data[(j*n+(i+1)%n)*4]);if(i===n-1)seam+=Math.abs(v-data[j*n*4])}
 const mean=sum/n/n/255;assert.ok(mean>.42&&mean<.56,'mean '+mean);assert.ok(seam/n<step/n/n*1.6,'seam')
})
test('whoever stands and listens stands up straight, over their own feet, all through the take',()=>{
 const {meta}=unpack(read(people[0])),g=new BufferGeometry();g.boundingSphere=new Sphere()
 const f=buildFigure({id:people[0].slice(7,-4),sex:'m',bones:meta.bones,height:meta.height,levels:[g,g,g],material:new MeshStandardMaterial()}),root=f.root??f.group??f
 const at=n=>root.getObjectByName(n).getWorldPosition(new Vector3())
 for(const [id,clip] of poses.clips){
  if(id==='lean_a')continue
  const gait=new FigureGait(walk,'m',0);gait.stance={set:poses,clip,offset:0}
  for(let i=0;i<clip.seconds*10;i++){
   gait.update({time:i/10,speed:0,yaw:0});if(i%3)continue
   writeGait(f,gait);root.updateWorldMatrix(true,true)
   const h=at('Hips'),n=at('Neck'),l=at('LeftFoot'),r=at('RightFoot'),tilt=Math.atan2(Math.hypot(n.x-h.x,n.z-h.z),n.y-h.y)*180/Math.PI
   assert.ok(tilt<15,`${id} leans ${tilt.toFixed(0)} degrees at ${i/10} s`)
   assert.ok(Math.hypot(h.x-(l.x+r.x)/2,h.z-(l.z+r.z)/2)<.17,`${id} hangs beside its feet at ${i/10} s`)
  }
 }
})
