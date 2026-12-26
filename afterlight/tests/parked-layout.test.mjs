import {test} from 'node:test'
import assert from 'node:assert/strict'
import {romaCurb} from '../src/roma/furnish-layout.ts'
import {romaParking,romaBays} from '../src/roma/parked-layout.ts'
import {createParked} from '../src/roma/parked.ts'
import {Physics} from '../src/sim/physics.ts'
const all=romaParking(romaCurb)
const corners=({x,z,yaw,width,depth})=>[-1,1].flatMap(s=>[-1,1].map(t=>[
 x+s*Math.cos(yaw)*width/2+t*Math.sin(yaw)*depth/2,
 z-s*Math.sin(yaw)*width/2+t*Math.cos(yaw)*depth/2
]))
function clear(a,b){
 for(const {yaw} of [a,b])for(const angle of [yaw,yaw+Math.PI/2]){
  const project=([x,z])=>Math.cos(angle)*x-Math.sin(angle)*z
  const A=corners(a).map(project),B=corners(b).map(project)
  if(Math.max(...A)+.02<Math.min(...B)||Math.max(...B)+.02<Math.min(...A))return true
 }
 return false
}
test('seeded angled rows preserve the two garage aprons, gate, footways and crossings',()=>{
 const bays=romaBays(romaCurb)
 assert.ok(all.length>37&&all.length<=70)
 assert.ok(all.some(p=>p.kind==='van'&&p.z>0&&p.x<30))
 assert.ok(all.some(p=>p.kind==='scooter'&&p.z<0&&p.x<20))
 assert.ok(all.some(p=>p.kind==='scooter'&&p.z>0&&p.x>100))
 assert.equal(new Set(bays.map(p=>p.seed)).size,bays.length)
 for(const [n,b] of bays.entries()){
   const c=corners(b),north=b.side==='north'
   for(const [x,z] of c){
     assert.ok(x>12.6&&x<119.6,b.id+' '+x)
     assert.ok(north?z<=-3:z>=0,b.id+' lane '+z)
     assert.ok(north?z>=romaCurb(x,b.side)-.002:z<=romaCurb(x,b.side)+.002,b.id+' kerb '+[x,z])
   }
   const xs=c.map(v=>v[0])
   for(const [lo,hi] of north?[[57,65.5],[74.8,83]]:[[48.4,54.8]]){
     assert.ok(Math.max(...xs)<lo||Math.min(...xs)>hi,b.id+' crossing '+[lo,hi])
   }
   for(const other of bays.slice(n+1))assert.ok(clear(b,other),b.id+' overlaps '+other.id)
 }
})
test('proportion and height stay explicit, stable and local to the caller',()=>{
 const base=romaParking(romaCurb,.014,.4)
 assert.ok(base.length>0&&base.length<all.length*.6)
 assert.ok(base.every(p=>p.y===.014&&all.some(a=>p.seed===a.seed&&p.yaw===a.yaw)))
 assert.deepEqual(romaParking(romaCurb,0,0),[])
 assert.deepEqual(romaParking(romaCurb),all)
 assert.throws(()=>romaParking(romaCurb,0,2))
 assert.throws(()=>romaParking(()=>NaN))
})
test('swept Rapier body and vehicle cross the entire car park without a hit',async()=>{
 await Physics.init()
 const root=createParked(all)
 const sim=new Physics()
 try{
   sim.replace(root.colliders)
   for(const vehicle of [undefined,{width:2.1,length:4.96,yaw:Math.PI/2}]){
     const p={x:11,y:0,z:-1.5}
     for(let i=0;i<370;i++){
       const delta=sim.move(p,{x:.307,y:0,z:0},undefined,vehicle)
       assert.ok(Math.abs(delta.x-.307)<.0005&&Math.abs(delta.z)<.00005,JSON.stringify({p,delta,vehicle}))
       p.x+=delta.x;p.z+=delta.z
     }
   }
 }finally{sim.dispose();root.dispose()}
})
test('west approach presents the school row front ends and Hang Kei row tails at the footway',()=>{
 const all=romaBays(romaCurb).filter(b=>b.kind!=='scooter')
 for(const p of all){
   if(p.side==='south')assert.ok(Math.sin(p.yaw)<0&&Math.cos(p.yaw)<0,p.id+' nose points away from the west approach')
   else assert.ok(Math.cos(p.yaw)>0,p.id+' tail at the Hang Kei footway')
 }
})
test('actual near shells clear both curb polylines and the three metre corridor',()=>{
 const fleet=createParked(all)
 const byRole=new Set()
 try{
   for(const p of all){
     const side=p.z<0?'north':'south'
     fleet.update({x:p.x,y:1.6,z:p.z},0,0)
     for(const m of fleet.children){
       if(!m.visible||!m.name.includes('.2.'))continue
       const M=m.instanceMatrix.array,P=m.geometry.attributes.position
       for(let k=0;k<m.count;k++){
         const t=k*16
         if(Math.abs(M[t+12]-p.x)>.0001||Math.abs(M[t+14]-p.z)>.0001)continue
         byRole.add(p.seed)
         for(let j=0;j<P.count;j++){
           const x=P.getX(j),z=P.getZ(j)
           const a=x*M[t]+z*M[t+8]+M[t+12],b=x*M[t+2]+z*M[t+10]+M[t+14]
           const kerb=romaCurb(a,side)
           if(!(side==='north'?b<=-3&&b>=kerb:b>=0&&b<=kerb))assert.fail(JSON.stringify({x:a,z:b,kerb,seed:p.seed,mesh:m.name}))
         }
       }
     }
   }
   assert.equal(byRole.size,all.length)
 }finally{fleet.dispose()}
})
test('all LOD and style meshes retain finite normals, colours and index ranges',()=>{
 const fleet=createParked(all)
 try{
   for(const m of fleet.children){
     const {position,normal,color}=m.geometry.attributes
     for(let j=0;j<normal.count;j++){
       const len=Math.hypot(normal.getX(j),normal.getY(j),normal.getZ(j))
       if(!(len>.99&&len<1.01&&Number.isFinite(position.getX(j)+position.getY(j)+position.getZ(j))))assert.fail(m.name+' vertex '+j)
       if(color&&!Number.isFinite(color.getX(j)+color.getY(j)+color.getZ(j)))assert.fail(m.name+' colour '+j)
     }
     for(const i of m.geometry.index.array)if(i>=position.count)assert.fail(m.name+' index '+i)
   }
 }finally{fleet.dispose()}
})
