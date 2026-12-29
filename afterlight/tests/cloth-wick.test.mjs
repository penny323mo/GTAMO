import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Bone,BufferGeometry,Float32BufferAttribute,Group,MeshStandardMaterial,Skeleton,SkinnedMesh,Triangle,Uint16BufferAttribute,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {baseLook} from '../src/actors/appearance.ts'
import {ClothContact} from '../src/render/cloth-contact.ts'
import {chest,covered,hit,natural} from './wick-fixture.mjs'

function rig(t,actor){
 const group=new Group(),registry=new Map([[hit.id,actor]])
 group.add(actor.root)
 const mark=new ClothContact(group,id=>registry.get(id),'wick')
 const prior=new ClothContact(group,id=>registry.get(id))
 actor.pose({action:'idle',time:0,speed:0});group.updateMatrixWorld(true)
 t.after(()=>{mark.dispose();prior.dispose();actor.dispose()})
 return {mark,prior,actor,group,registry}
}

test('the wet print diffuses downhill on the same vertices and leaves the old default intact',t=>{
 const {actor,mark,prior}=rig(t,createPerson({variant:6}))
 const g=mark.mesh.geometry,m=mark.mesh.material,point=chest(actor)
 assert.ok(m.isMeshStandardMaterial&&m.depthTest&&!m.depthWrite&&m.map.isDataTexture)
 assert.equal(m.map.image.data.byteLength,prior.mesh.material.map.image.data.byteLength)
 assert.ok(!mark.place({...hit,amount:0},actor,point))
 assert.ok(!mark.place({...hit,dx:NaN},actor,point))
 for(let i=0;i<4;i++){
  const e={...hit,offhand:!!(i&1)}
  for(const f of [prior,mark]){f.reset();assert.ok(f.place(e,actor,point));f.draw(0)}
  assert.deepEqual(mark.stats.point,prior.stats.point)
  const count=g.drawRange.count,start=g.attributes.position.array.slice(0,3*count)
  const dry=covered(prior),wet=covered(mark)
  const tint=g.attributes.color.getX(0)
  mark.draw(.25)
  const midway=covered(mark)
  mark.draw(.43);prior.draw(.68)
  const soaked=covered(mark)
  assert.ok(wet.area<midway.area&&midway.area<soaked.area)
  assert.ok(soaked.area>dry.area*1.35&&soaked.area<dry.area*2.4)
  assert.ok(soaked.low<wet.low-1&&-soaked.low>soaked.high*1.5)
  assert.ok(soaked.energy>dry.energy&&g.attributes.color.getX(0)<tint)
  assert.deepEqual(dry,covered(prior))
  assert.deepEqual(start,g.attributes.position.array.slice(0,3*count))
  assert.equal(g.drawRange.count,count);assert.ok(count>0&&count<=96*3)
  mark.draw(1)
  assert.deepEqual(soaked,covered(mark))
  mark.draw(1.62)
  const faded=covered(mark)
  assert.ok(faded.area>0&&faded.area<soaked.area*.6)
  mark.draw(1)
  assert.equal(mark.stats.active,0);assert.equal(g.drawRange.count,0);assert.equal(mark.mesh.visible,false)
 }
})

// Centroids of all output faces against the posed source, independent of
// the binding's own indices, UV coordinates and stored barycentrics.
function worstGap(surface,mark){
 const {geometry:g}=surface,idx=g.index.array,points=[]
 for(let i=0;i<g.attributes.position.count;i++)points.push(surface.getVertexPosition(i,new Vector3()).applyMatrix4(surface.matrixWorld))
 const {attributes:a,drawRange}=mark.mesh.geometry,q=new Vector3(),p=new Vector3(),tmp=new Vector3(),tri=new Triangle()
 let worst=0
 for(let i=0;i<drawRange.count;i+=3){
  p.set(0,0,0)
  for(let j=0;j<3;j++)p.add(tmp.fromBufferAttribute(a.position,i+j))
  p.multiplyScalar(1/3).applyMatrix4(mark.mesh.matrixWorld)
  let d=Infinity
  for(let j=0;j<idx.length;j+=3){
   tri.set(points[idx[j]],points[idx[j+1]],points[idx[j+2]])
   d=Math.min(d,tri.closestPointToPoint(p,q).distanceToSquared(p))
  }
  worst=Math.max(worst,Math.sqrt(d))
 }
 return worst
}

test('natural GLB retains the same first contact, scales with the garment and follows a deformed polo',async t=>{
 const {actor,mark,prior,group}=rig(t,await natural())
 const polo=actor.root.getObjectByName('Polo'),original=polo.material
 const samples=[]
 for(const look of [{shirt:2},{shirt:3},{height:155,build:-76},{height:198,build:84}]){
  actor.dress({...baseLook,...look})
  actor.pose({action:'idle',time:0,speed:0});group.updateMatrixWorld(true)
  const where=chest(actor)
  for(const f of [mark,prior]){
   f.reset();assert.ok(f.place({...hit,toHero:true},actor,where));f.draw(.68)
   assert.ok(f.stats.triangles>0&&f.stats.triangles<=96)
  }
  assert.deepEqual(mark.stats.point,prior.stats.point)
  const flat=covered(mark),oblique=covered(mark,100,.91)
  assert.ok(flat.area>covered(prior).area*1.16&&oblique.area>covered(prior,100,.91).area*1.12)
  samples.push({look,area:flat.area,red:mark.mesh.geometry.attributes.color.getX(0)})
 }
 assert.ok(samples[0].red>samples[1].red*1.2)
 assert.ok(samples[3].area>samples[2].area*1.3)
 const gap=[]
 for(const time of [.11,.36,.62]){
  actor.root.rotation.y=time*2.7;actor.root.position.x=time
  actor.pose({action:'run',time,speed:4.8})
  group.updateMatrixWorld(true);mark.draw(.1)
  assert.ok(mark.stats.triangles>0&&mark.stats.triangles<=96)
  gap.push(worstGap(polo,mark))
 }
 assert.equal(polo.material,original)
 assert.ok(Math.max(...gap)<.0012)
 t.diagnostic(JSON.stringify({samples,gap}))
})

test('a layer sharing only a pinch vertex and a disconnected backing cannot pick up pigment',t=>{
 const group=new Group(),root=new Group(),front=new Bone(),lining=new Bone()
 const body={root,joints:{}},skeleton=new Skeleton([front,lining])
 const g=new BufferGeometry(),surface=new MeshStandardMaterial(),replacement=new MeshStandardMaterial()
 const m=new SkinnedMesh(g,surface),positions=[],weights=[],bones=[]
 for(const j of [0,1,2]){
  for(const [x,y] of [[-.2,-.2],[.2,-.2],[0,.2]]){
   positions.push(x,y,-j*.008);weights.push(1,0,0,0);bones.push(+!!j,0,0,0)
  }
 }
 g.setIndex([0,1,2,3,4,2,6,7,8])
 g.setAttribute('position',new Float32BufferAttribute(positions,3))
 g.setAttribute('skinIndex',new Uint16BufferAttribute(bones,4))
 g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4))
 group.add(root);root.add(m);m.add(front,lining);m.bind(skeleton)
 const mark=new ClothContact(group,()=>body,'wick')
 t.after(()=>{mark.dispose();surface.dispose();replacement.dispose();skeleton.dispose();g.dispose()})
 assert.ok(mark.place(hit,body,new Vector3()))
 lining.position.x=.54;mark.draw(.7)
 const geo=mark.mesh.geometry
 assert.ok(geo.drawRange.count>0)
 for(let i=0;i<geo.drawRange.count;i++){
  assert.ok(Math.abs(geo.attributes.position.getX(i))<.07)
  assert.ok(Math.abs(geo.attributes.position.getZ(i)-.00042)<1e-6)
 }
 m.material=replacement;mark.draw(0)
 assert.equal(mark.stats.active,0);assert.equal(geo.drawRange.count,0)
 assert.ok(mark.place(hit,body,new Vector3()))
 replacement.visible=false;mark.draw(0)
 assert.equal(mark.stats.active,0);assert.equal(geo.drawRange.count,0)
})

test('one six-mark batch on a live actor clears on LOD and identity changes',t=>{
 const {mark,prior,actor,group,registry}=rig(t,createPerson({variant:2}))
 const where=chest(actor)
 for(let i=0;i<14;i++)assert.ok(mark.place(hit,actor,where))
 mark.draw(.1)
 assert.equal(mark.stats.active,6);assert.ok(mark.stats.triangles<=576)
 assert.deepEqual(group.children.filter(o=>o.visible&&o.name==='combat:cloth-contact'),[mark.mesh])
 assert.ok(!prior.mesh.visible)
 actor.setLod('low');mark.draw(0);assert.equal(mark.stats.active,0)
 actor.setLod('high');assert.ok(mark.place(hit,actor,where))
 registry.clear();mark.draw(0)
 assert.equal(mark.stats.active,0);assert.equal(mark.mesh.geometry.drawRange.count,0)
 assert.equal(mark.place(hit,actor,where),false)
})
