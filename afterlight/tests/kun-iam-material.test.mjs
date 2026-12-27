import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {createCoastDistrict} from '../src/roma/coast-district.ts'

function site(t){
 const g=createCoastDistrict([]),eye=new Vector3(-185.56,1.75,292.4)
 g.update(eye,0,0);g.updateMatrixWorld(true)
 t.after(()=>g.dispose())
 return {g,eye}
}
test('the robe uses reflected bronze by day and a separate night wash',t=>{
 const {g,eye}=site(t)
 const mesh=g.getObjectByName('coast:figure:gold')
 assert.ok(mesh.material.emissiveIntensity<.012)
 assert.ok(mesh.material.metalness>.62&&mesh.material.roughness>.34)
 const c=mesh.geometry.getAttribute('color'),r=[]
 for(let i=0;i<c.count;i++)r.push(c.getX(i))
 r.sort((a,b)=>a-b)
 assert.ok(r[Math.floor(r.length/2)]<.29)
 assert.ok(r.at(-1)>.35,'keep polished highlights')
 g.update(eye,.95,0)
 assert.ok(mesh.material.emissiveIntensity>.15)
})
test('causeway cobbles, dark hoop and concentric inlays are distinct at walking scale',t=>{
 const {g}=site(t),p=g.getObjectByName('coast:causeway:mosaic')
 const map=p.material.map
 assert.ok(map.repeat.x>=1.45&&map.repeat.y>=1.45)
 const ink=g.getObjectByName('coast:causeway:stone')
 function sample(x,z){
   const hit=new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0),0,1).intersectObject(ink,false)[0]
   return hit&&hit.object.geometry.getAttribute('color').getX(hit.face.a)
 }
 for(const z of [279.8,298.43,317.14]){
   const x=-185.59+.004*(z-268)
   for(const r of [.058,.314,1.187]){
     for(let j=0;j<16;j++){
       const a=j*Math.PI/8
       assert.ok(sample(x+Math.cos(a)*r,z+Math.sin(a)*r)<.21,'open ring at '+[z,r,j])
     }
   }
   assert.equal(sample(x+.86,z),undefined,'clear pale stone inside ring')
 }
})
