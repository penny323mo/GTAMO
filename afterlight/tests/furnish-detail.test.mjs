import {test} from 'node:test'
import assert from 'node:assert/strict'
import {hardware} from '../src/roma/furnish-hardware.ts'
import {createFurnishings} from '../src/roma/furnish.ts'
import {Vector3,Matrix4,Raycaster} from 'three'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'

test('rounded metalwork has a real corner setback on the meter and bins',()=>{
 for(const kind of ['bin','meter']){
  const {body,detail}=hardware(kind)
  const p=body.getAttribute('position')
  const rings=new Map()
  for(let i=0;i<p.count;i++){
   const x=+p.getX(i).toFixed(4),y=+p.getY(i).toFixed(4),z=+p.getZ(i).toFixed(4)
   if(y<(kind==='bin'?.74:1.02))continue
   if(!rings.has(y))rings.set(y,new Set())
   rings.get(y).add(x+'|'+z)
  }
  assert.ok([...rings.values()].filter(s=>s.size>=10).length>=2,kind)
  body.dispose();detail.dispose()
 }
})
test('both red cabinet faces carry original relief, with moulded frame and hardware',()=>{
 const {body,detail}=hardware('cabinet')
 const p=detail.getAttribute('position'),c=detail.getAttribute('color')
 for(const sign of [-1,1]){
   const shades=new Set(),depths=new Set()
   for(let i=0;i<p.count;i++)if(p.getZ(i)*sign>.345&&Math.abs(p.getX(i))<.32&&p.getY(i)>.48&&p.getY(i)<1.412){
     shades.add([c.getX(i),c.getY(i),c.getZ(i)].map(x=>x.toFixed(2)).join())
     depths.add(+p.getZ(i).toFixed(4))
   }
   assert.ok(shades.size>8&&depths.size>7,'cabinet side '+sign+' lacks brass, enamel or relief')
 }
 body.dispose();detail.dispose()
})
test('fixed fixtures preserve positive winding, lit lenses, and the clear side door at the west end',()=>{
 const buildings=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings
 const f=createFurnishings(buildings);f.updateMatrixWorld()
 const metal=f.getObjectByName('roma:fixtures')
 assert.ok(metal)
 for(const x of [13.83,14.68,15.27]){
  assert.equal(new Raycaster(new Vector3(x,.75,4.06),new Vector3(0,0,1),.001,2.61).intersectObject(metal).length,0)
 }
 const m=new Matrix4()
 for(const p of f.lamps){
   const o=f.getObjectByName('roma:glass')
   o.getMatrixAt(0,m);assert.ok(m.determinant()>0)
   const hit=new Raycaster(new Vector3(p.x,p.y-1,p.z),new Vector3(0,1,0),.001,1.26).intersectObject(o)
   assert.ok(hit.length>=1,'missing bulb near '+p.x)
 }
 f.dispose()
})
test('drain caps retain separate chain links and the cast enamel receives relief and a roughness field',()=>{
 const {body,detail}=hardware('hydrant')
 const p=detail.getAttribute('position')
 let chain=0
 for(let i=0;i<p.count;i++)if(p.getY(i)<.41&&p.getY(i)>.19&&Math.abs(p.getX(i))>.075&&p.getZ(i)>.056)chain++
 assert.ok(chain>200,'thin rods still stand in for the linked chains')
 body.dispose();detail.dispose()
 const buildings=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings
 const g=createFurnishings(buildings)
 const metal=g.getObjectByName('roma:fixtures')
 assert.ok(metal.material.roughnessMap?.isDataTexture&&metal.material.bumpMap?.isDataTexture)
 assert.ok(metal.geometry.getAttribute('uv').array.every(Number.isFinite))
 let releases=0
 metal.material.roughnessMap.addEventListener('dispose',()=>releases++)
 g.dispose();g.dispose()
 assert.equal(releases,1)
})
