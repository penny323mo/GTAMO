import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {createPlaza} from '../src/roma/plaza.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const park=createPlaza()
park.update(new Vector3(-160,1.66,36.38),0,0,0)
park.updateMatrixWorld(true)
after(()=>park.dispose())
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),.01,2.1)
function top(name,x,z){
 const mesh=park.getObjectByName('park · '+name)
 assert.ok(mesh&&mesh.isMesh,name)
 ray.ray.origin.set(x,1.55,z)
 return ray.intersectObject(mesh,false)[0]?.point.y
}
test('Alameda zebra lines up with paving, hedges and the central court',()=>{
 const path=city.paths.find(p=>p.id===1124745026).points
 assert.equal(path[0][1],36.38)
 for(let i=1;i<=4;i++){
   const [x,z]=path[i-1],[u,v]=path[i]
   for(let j=0;j<=36;j++){
     const a=x+(u-x)*j/36,b=z+(v-z)*j/36
     const h=top('calçada',a,b)
     const red=top('east garden brick',a,b)
     assert.ok(Math.abs(red??h)<.014,'unfloored '+[a,b,h,red])
   }
 }
 for(const z of [8,19,26,32,40,49]){
   const h=top('garden verge',-155.49,z)
   assert.ok(h>.21&&h<.72,'kerbside green strip '+z)
   assert.ok(top('garden verge',-160.03,z)>.51,'stone and clipped hedge '+z)
 }
 for(const x of [-155.49,-160,-162,-164])assert.equal(top('garden verge',x,36.38),undefined)
 for(const x of [-166.6,-168.9,-171.5,-173.83])assert.ok(top('east garden brick',x,36.39)>.002)
})

test('a pedestrian can enter the park, walk along the frontage or take either diagonal without penetrating a solid',()=>{
 for(const id of [1124745026,421505294,405596066,405596067,1124601587,405596062]){
  const path=city.paths.find(p=>p.id===id).points
  for(let k=1;k<path.length;k++){
   const [a,b]=path[k-1],[u,v]=path[k]
   const n=Math.ceil(Math.hypot(u-a,v-b)/.17)
   for(let j=0;j<=n;j++){
     const x=a+(u-a)*j/n,z=b+(v-b)*j/n
     if(x< -185.83||z< -32||z>55)continue
     for(const c of park.colliders){
       const dx=x-c.x,dz=z-c.z,co=Math.cos(c.yaw),s=Math.sin(c.yaw)
       const l=Math.abs(dx*co-dz*s)-c.width/2,w=Math.abs(dx*s+dz*co)-c.depth/2
       assert.ok(Math.max(l,w)>.33,JSON.stringify({id,x,z,c}))
     }
   }
  }
 }
})
