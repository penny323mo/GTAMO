import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Matrix4} from 'three'
import {createFurnishings,furnishingPlan,romaCurb} from '../src/roma/furnish.ts'

const source=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings
const plan=furnishingPlan(source)
function eachInstance(o,visit){
 const m=new Matrix4(),v=new Vector3(),p=o.geometry.getAttribute('position')
 for(let i=0;i<(o.isInstancedMesh?o.count:1);i++){
   if(o.isInstancedMesh)o.getMatrixAt(i,m)
   for(let j=0;j<p.count;j++)visit(v.fromBufferAttribute(p,j).applyMatrix4(m))
 }
}
test('all grate corners and posts stand on the pavement even beside tapered parking bays',()=>{
 const f=createFurnishings(source)
 const holes=[]
 for(const item of plan){
   const size=({tree:.63,sapling:.59,bin:.32,post:.115,meter:.082,hydrant:.132,cabinet:.47,arm:.146,twin:.152})[item.kind]*item.size
   for(const s of [-size,size]){
     const edge=romaCurb(item.x+s,item.side)
     const clearance=(item.z-edge)*(item.side==='north'?-1:1)-size
     if(clearance<.009)holes.push([item.id,clearance.toFixed(3)])
   }
 }
 f.dispose()
 assert.deepEqual(holes,[])
})
test('canopies stay outside the actual school and podium walls including the return at Xian Xing Hai',()=>{
 const f=createFurnishings(source),hits={}
 const building=source.find(b=>b.id===192179930)
 const [west,east]=[[11,6],[127,6]].map(([x,z])=>building.points.reduce((a,b)=>Math.hypot(x-a[0],z-a[1])<Math.hypot(x-b[0],z-b[1])?a:b))
 for(let x=8;x<=132;x+=16){
   f.update(new Vector3(x,1.69,0),0,0)
   for(const o of f.children.filter(o=>o.visible&&/^roma:(bark|shoots|foliage)/.test(o.name))){
     eachInstance(o,v=>{
       const wall=west[1]+(v.x-west[0])*(east[1]-west[1])/(east[0]-west[0])
       const eastWall=east[0]+.114
       const intrusion=v.z>0?Math.min(v.z-wall+.018,eastWall-v.x,v.x-west[0]):(-12.94+1.67*(v.x-7.69)/124.22)-v.z+.018
       if(intrusion>.0001)hits[o.name]=Math.max(hits[o.name]??0,+intrusion.toFixed(3))
     })
   }
 }
 f.dispose()
 assert.deepEqual(hits,{})
})
test('ambient lamp placement uses the shared street illumination, including both separate lanterns',()=>{
 const g=createFurnishings(source)
 assert.equal(g.lamps?.length,6)
 const twin=g.lamps.filter(l=>l.y<5)
 assert.equal(twin.length,2)
 assert.ok(Math.hypot(twin[0].x-twin[1].x,twin[0].z-twin[1].z)>1.35)
 assert.ok(!g.children.some(o=>o.isLight))
 for(const p of g.lamps)assert.ok(Number.isFinite(p.x+p.y+p.z))
 g.dispose();assert.equal(g.lamps.length,0)
})
test('stable close-up geometry, street-wide batch and triangle budgets along both pedestrian paths',()=>{
 const g=createFurnishings(source)
 let maxBatch=0,maxFaces=0
 const at=new Vector3()
 for(const side of ['north','south']){
   for(let x=4;x<=133;x+=.5){
     g.update(at.set(x,1.7,romaCurb(x,side)+(side==='north'?-2:1.12)),0,0)
     let n=0,m=0
     for(const s of g.children.filter(s=>s.visible&&s.isMesh)){
       n++;m+=(s.count??1)*s.geometry.index.count/3
     }
     maxBatch=Math.max(maxBatch,n);maxFaces=Math.max(maxFaces,m)
   }
 }
 console.log({maxBatch,maxFaces})
 g.dispose()
 assert.ok(maxBatch<=32&&maxFaces<=120000)
})
