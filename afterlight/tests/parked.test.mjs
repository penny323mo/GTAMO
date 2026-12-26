import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Box3,Group,Vector3,Matrix4,Color} from 'three'
import {createParked} from '../src/roma/parked.ts'
const origin=new Vector3()
const kinds=['car','van','scooter']
function placement(kind,seed=3,x=0,z=0,y=0,yaw=0,color){return Object.freeze({kind,seed,x,z,y,yaw,color})}
function visible(root){
 const meshes=[]
 root.traverseVisible(o=>{if(o.isMesh&&(!o.isInstancedMesh||o.count>0))meshes.push(o)})
 return meshes
}
function triangles(root){
 return visible(root).reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.count??1),0)
}
function bounds(root){
 root.updateMatrixWorld(true)
 const out=new Box3(),tmp=new Box3(),p=new Vector3(),mat=new Matrix4()
 for(const m of visible(root)){
  if(m.name.includes('contact'))continue
  const pos=m.geometry.attributes.position
  for(let j=0;j<(m.count??1);j++){
   if(m.isInstancedMesh)m.getMatrixAt(j,mat);else mat.identity()
   mat.premultiply(m.matrixWorld)
   tmp.makeEmpty()
   for(let i=0;i<pos.count;i++)tmp.expandByPoint(p.fromBufferAttribute(pos,i).applyMatrix4(mat))
   out.union(tmp)
  }
 }
 return out
}
for(const kind of kinds)test(kind+' uses metre geometry, stable centre and an oriented solid',()=>{
 const s=kind==='scooter',isVan=kind==='van'
 const root=createParked(Object.freeze([placement(kind,164,7,8,2,Math.PI/2)]))
 assert.ok(root instanceof Group)
 root.update(new Vector3(9,3,8),0,0)
 assert.equal(root.colliders.length,1)
 const c=root.colliders[0]
 assert.deepEqual([c.x,c.base,c.z,c.yaw],[7,2,8,Math.PI/2])
 assert.ok(c.width>(s?.5:1.6) && c.width<(s?.99:1.99) && !c.vault)
 assert.ok(c.depth>(s?1.73:4.3) && c.depth<(s?2.25:5.2))
 const b=bounds(root),dim=b.getSize(new Vector3()),centre=b.getCenter(new Vector3())
 assert.ok(dim.x>(s?1.7:4.3) && dim.x<(s?2.25:5.2),dim.toArray())
 assert.ok(dim.z>(s?.52:1.72) && dim.z<(s?1.06:2.29),dim.toArray())
 assert.ok(dim.y>(s?1.09:isVan?1.71:1.32) && dim.y<(s?1.59:isVan?2.1:1.64),dim.toArray())
 assert.ok(Math.abs(centre.x-7)<.145 && Math.abs(centre.z-8)<.14,centre.toArray())
 assert.ok(Math.abs(b.min.y-2)<.012,b.min.y)
 assert.ok(triangles(root)>(s?5500:7600),'near detail '+triangles(root))
 let gloss=false,reflect=false
 for(const m of visible(root)){
   const g=m.geometry
   assert.ok(m.material.isMaterial)
   if(m.material.isMeshPhysicalMaterial && m.material.clearcoat>.15)gloss=true
   if(m.material.roughnessMap && m.material.metalnessMap)reflect=true
   const {position:p,normal:n}=g.attributes
   assert.ok(p.count>0&&n.count===p.count)
   for(const i of g.index.array)assert.ok(i>=0&&i<p.count,'bad index')
   for(let i=0;i<p.count;i++){
     assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)))
     const len=Math.hypot(n.getX(i),n.getY(i),n.getZ(i))
     assert.ok(len>.91&&len<1.1,m.name+' normal '+[i,len])
   }
 }
 assert.ok(gloss && reflect)
 root.dispose()
})

test('a seeded fleet is batched, culls and returns without losing its paint or solids',()=>{
 const fleet=Object.freeze(Array.from({length:60},(_,i)=>placement(kinds[i%3],i+400,(i%10)*3,(i/10|0)*6)))
 const p=createParked(fleet)
 p.update(new Vector3(9,1.6,10),0,0)
 const n=triangles(p),draws=visible(p).length
 assert.ok(n>100000 && n<2400000,'street triangles '+n)
 assert.ok(draws<=55,'street draws '+draws)
 const solids=JSON.stringify(p.colliders)
 const paint=visible(p).find(m=>m.material.isMeshPhysicalMaterial&&m.material.clearcoat>.15)
 assert.ok(paint)
 const dry=paint.material.roughness
 p.update(new Vector3(9,1.6,10),1,1)
 assert.ok(paint.material.roughness<dry)
 p.update(new Vector3(76,2,80),1,1)
 assert.ok(triangles(p)<n*.7)
 p.update(new Vector3(400,0,400),1,1)
 assert.equal(triangles(p),0)
 p.update(new Vector3(9,1.6,10),0,0)
 assert.equal(triangles(p),n)
 assert.equal(JSON.stringify(p.colliders),solids)
 p.dispose()
})
test('instances honour an explicit paint colour, refuse bad placements and release resources once',()=>{
 const colour=0xc63528,c=new Color(),target=new Color(colour)
 const p=createParked([placement('car',9,0,0,0,0,colour)])
 p.update(origin,0,0)
 const paint=visible(p).find(m=>m.material.isMeshPhysicalMaterial&&m.material.clearcoat>.15)
 paint.getColorAt(0,c)
 assert.ok(Math.abs(c.r-target.r)+Math.abs(c.g-target.g)+Math.abs(c.b-target.b)<.001)
 const resources=new Map()
 function watch(obj){if(!obj || resources.has(obj))return;resources.set(obj,0);obj.addEventListener('dispose',()=>resources.set(obj,resources.get(obj)+1))}
 p.traverse(m=>{if(!m.isMesh)return;watch(m.geometry);watch(m.material);watch(m.material.roughnessMap);watch(m.material.emissiveMap);if(m.isInstancedMesh)watch(m)})
 const scene=new Group();scene.add(p);p.dispose();p.dispose();p.update(origin,1,1)
 assert.equal(p.parent,null)
 for(const [resource,count] of resources)assert.equal(count,1,resource.name||resource.type)
 assert.throws(()=>createParked([placement('van',5,NaN)]))
 assert.throws(()=>createParked([placement('unknown')]))
 const empty=createParked([])
 empty.update(origin,0,0);assert.equal(empty.colliders.length,0);empty.dispose()
})
