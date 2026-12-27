import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {Vector3} from 'three'
import {createAmaral} from '../src/roma/amaral.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const b=city.buildings.find(b=>b.id===544119836),garden=city.parks.find(p=>p.id===244524327)
const input={buildings:[b],ground:{parks:[garden]}}
const each=(group,cb)=>group.traverse(m=>{if(m.isMesh)cb(m)})
const here=new Vector3(-922,1.8,-121),far=new Vector3(0,1.7,0)

test('the glass flower only replaces the mapped island, never a moved or incomplete plan',()=>{
 for(const bad of [{buildings:[]},{buildings:[b]}, {...input,buildings:[{...b,height:10.8}]},
   {...input,buildings:[{...b,points:b.points.map(([x,z],i)=>[x,z+(i===12?3:0)])}]},
   {...input,ground:{parks:[{...garden,points:garden.points.slice(0,-1)}]}}]){
   const o=createAmaral(bad)
   assert.deepEqual([o.claimed.size,o.children.length,o.colliders.length],[0,0,0])
   o.update(here,1,1);o.dispose()
 }
})
test('Ferreira do Amaral has an open lantern, raked glass petals, edge sails and a tree belt below 21.6 m',()=>{
 const o=createAmaral(input)
 assert.deepEqual([...o.claimed],[544119836])
 o.update(here,0,0);o.updateMatrixWorld(true)
 const cells={crown:new Set(),out:new Set(),green:new Set()}
 let highest=-Infinity,n=0,count=0
 const p=new Vector3()
 each(o,m=>{
   count++;n+=m.geometry.index.count/3
   const pos=m.geometry.attributes.position,c=m.geometry.attributes.color
   for(let i=0;i<pos.count;i++){
     p.fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld)
     const x=p.x+901.21,z=p.z+255.04,r=Math.hypot(x,z)
     const sector=Math.floor((Math.atan2(z,x)+Math.PI)*12/(Math.PI*2))
     assert.ok(Number.isFinite(p.y)&&r<60.12&&p.y<21.72)
     highest=Math.max(highest,p.y)
     if(r>9&&r<29&&p.y>15&&m.material.metalness>.1)cells.crown.add(sector)
     if(r>50&&p.y>7&&m.material.metalness>.1)cells.out.add(sector)
     if(r>38&&r<53&&p.y>4&&c.getY(i)>c.getX(i)*1.15)cells.green.add(sector)
   }
 })
 assert.ok(highest>21.4&&cells.crown.size>=8&&cells.out.size>=8&&cells.green.size>=10)
 assert.ok(n<91000&&count<=10)
 assert.ok(o.colliders.length>=50&&o.colliders.length<170)
 for(const w of o.colliders) assert.ok(Math.hypot(w.x+901.21,w.z+255.04)+Math.hypot(w.width,w.depth)/2<60.2)
 o.dispose()
})
test('the silhouette stays, fine ribs cull, rain darkens the paving and night lighting switches off',()=>{
 const o=createAmaral(input)
 const snapshot=()=>{
   let triangles=0,emission=0,roughness=0
   o.traverseVisible(m=>{if(m.isMesh){
     triangles+=m.geometry.index.count/3
     emission+=m.material.emissive.getHex()*m.material.emissiveIntensity
     roughness+=m.material.roughness
   }})
   return {triangles,emission,roughness}
 }
 o.update(here,0,0);const day=snapshot()
 o.update(here,0,1);const wet=snapshot()
 o.update(here,1,1);const dark=snapshot()
 o.update(far,0,0);const horizon=snapshot()
 assert.ok(day.triangles>horizon.triangles&&horizon.triangles>0&&horizon.triangles<24000)
 assert.ok(day.roughness>wet.roughness&&dark.emission>day.emission)
 o.update(here,0,0);assert.deepEqual(snapshot(),day)
 const objects=new Set(),disposed=new Set()
 each(o,m=>{for(const e of [m.geometry,m.material]){
    objects.add(e);e.addEventListener('dispose',()=>disposed.add(e))
 }})
 o.dispose();assert.deepEqual(disposed,objects)
})
