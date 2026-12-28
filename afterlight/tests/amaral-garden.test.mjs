import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {createAmaral} from '../src/roma/amaral.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const garden=()=>createAmaral({buildings:city.buildings,ground:{parks:city.parks}})
function signature(o){
 const values=o.colliders.map(b=>[b.x,b.z,b.width,b.depth,b.height,b.yaw,b.base].map(v=>Math.round(v*1e4)))
 return createHash('sha256').update(JSON.stringify(values)).digest('hex')
}

test('the forty planters preserve the physical garden and use two different folded crowns',t=>{
 const o=garden();t.after(()=>o.dispose())
 assert.equal(o.colliders.length,154)
 assert.equal(signature(o),'b9f8122771e74045829feb5440b2a4129e6d1e45e097c8f7b0b75019e29fece2')
 const trunks=o.colliders.filter(b=>b.width===.54)
 assert.equal(trunks.length,40)
 const trees=o.getObjectByName('棕櫚與樹幹')
 const {position:p,uv}=trees.geometry.attributes
 assert.ok(uv&&uv.count===p.count,'missing vein and cutout coordinates')
 let fans=0,feathers=0
 for(const b of trunks){
  const x=b.x-o.position.x,z=b.z-o.position.z,r=Math.hypot(x,z)
  const fan=r<47
  let hi=0,lo=Infinity,wide=0,deep=0,blades=0
  for(let i=0;i<p.count;i++){
   const u=uv.getX(i),v=uv.getY(i)
   if(u>.94||v<.94||fan!==(u>.48))continue
   const dx=p.getX(i)-x,dz=p.getZ(i)-z
   if(Math.hypot(dx,dz)>3.7)continue
   const y=p.getY(i)
   hi=Math.max(hi,y);lo=Math.min(lo,y)
   deep=Math.max(deep,Math.abs(dx*x+dz*z)/r)
   wide=Math.max(wide,Math.abs(dx*z-dz*x)/r)
   blades++
  }
  const stats=JSON.stringify({blades,fan,wide,deep,lo,hi})
  assert.ok(blades>=30&&hi-lo>.76&&lo>1.5,stats)
  if(fan){
   assert.ok(wide>1.5&&wide>deep*1.75,stats);fans++
  }else{
   assert.ok(deep>1.32&&wide>1.32,stats);feathers++
  }
 }
 assert.deepEqual([fans,feathers],[20,20])
})
test('cutouts carry individual leaflets, solid stems and re-enter without allocating new maps',t=>{
 const o=garden();t.after(()=>o.dispose())
 const tree=o.getObjectByName('棕櫚與樹幹'),mat=tree.material,map=mat.map
 assert.ok(map?.isDataTexture&&mat.alphaTest>=.25&&mat.depthWrite&&tree.castShadow)
 const {data,width,height}=map.image
 assert.ok(data.byteLength<=512*1024)
 const alpha=(x,y)=>data[4*(Math.floor(y*height)*width+Math.floor(x*width))+3]
 const gaps=u=>Array.from({length:200},(_,i)=>alpha(u,.04+i*.0046)<96)
 const ends=u=>gaps(u).filter((x,i,a)=>i&&x&&!a[i-1]).length
 assert.ok(ends(.33)>=12&&ends(.78)>=3,'missing leaflets and split fans')
 assert.equal(gaps(.97).filter(Boolean).length,0)
 const near=new Vector3(-909,1.8,-311),far=new Vector3(0,1,0)
 const census=eye=>{
  o.update(eye,1,1)
  let n=0,batches=0
  o.traverseVisible(m=>{if(m.isMesh){n+=m.geometry.index.count/3;batches++}})
  assert.equal(tree.material.map,map)
  return {n,batches}
 }
 const a=census(near),b=census(far)
 t.diagnostic(JSON.stringify({a,b,bytes:data.byteLength}))
 assert.deepEqual(census(near),a)
 assert.ok(b.n<24000&&a.n<91000&&a.batches<=10)
 let released=0
 map.addEventListener('dispose',()=>released++)
 o.dispose();o.dispose();assert.equal(released,1)
})
test('ten glass vents have open diagonal ties and sloping aluminium louvres at the foot',t=>{
 const o=garden();t.after(()=>o.dispose())
 const frame=o.getObjectByName('鋁合金窗格')
 const pos=frame.geometry.attributes.position,index=frame.geometry.index
 const sails=Array.from({length:10},(_,i)=>{
  const a=i*.2*Math.PI+.129
  return {x:54.44*Math.cos(a),z:54.44*Math.sin(a),slats:new Set(),ties:0}
 })
 const tri=[new Vector3(),new Vector3(),new Vector3()]
 for(let i=0;i<index.count;i+=3){
  const [a,b,c]=tri.map((p,j)=>p.fromBufferAttribute(pos,index.getX(i+j)))
  const s=sails.find(s=>Math.hypot(a.x-s.x,a.z-s.z)<5)
  if(!s)continue
  const heights=[a.y,b.y,c.y],lo=Math.min(...heights),hi=Math.max(...heights)
  if(lo>.16&&hi<1.45&&hi-lo>.018&&hi-lo<.17){
   const rs=tri.map(p=>Math.hypot(s.x-p.x,s.z-p.z))
   if(Math.max(...rs)-Math.min(...rs)>.07)s.slats.add(Math.round(lo*100))
  }
  const azimuth=p=>Math.atan2(p.z-s.z,p.x-s.x)
  if(lo>1&&hi<7.3&&hi-lo>.74&&tri.some(p=>Math.abs(p.y-a.y)>.62&&Math.cos(azimuth(a)-azimuth(p))<.97))s.ties++
 }
 t.diagnostic(JSON.stringify(sails.map(s=>[s.slats.size,s.ties])))
 assert.ok(sails.every(s=>s.slats.size>=6&&s.ties>=40))
})
test('the pavilion and its leaf vents transmit the structural frame and still receive light at night',t=>{
 const o=garden();t.after(()=>o.dispose())
 const m=o.getObjectByName('四組內外摺扇與十座葉形風塔').material
 o.update(new Vector3(-909,1.8,-311),0,0)
 assert.ok(m.transparent&&m.forceSinglePass&&!m.depthWrite)
 assert.ok(m.opacity>.27&&m.opacity<.69)
 const glow=m.emissiveIntensity
 o.update(new Vector3(-909,1.8,-311),1,1)
 assert.ok(m.emissiveIntensity>glow&&m.opacity<.75)
})
test('all ten basin edges step up from paving, frame the water and leave a clear central view',t=>{
 const o=garden();t.after(()=>o.dispose())
 const stone=o.getObjectByName('花崗岩拼花與樹池').geometry
 const plants=o.getObjectByName('下垂葉尖與花叢').geometry
 const glass=o.getObjectByName('四組內外摺扇與十座葉形風塔')
 const tau=2*Math.PI,sector=tau/10,bays=Array.from({length:10},()=>({
   bevel:new Set(),foot:new Set(),cap:new Set(),back:new Set(),left:0,right:0,middle:0
 }))
 for(const g of [stone,plants]){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z),y=p.getY(i)
   const a=(Math.atan2(z,x)-.129+tau)%tau,b=Math.floor(a/sector),s=bays[b]
   const u=a-b*sector,q=Math.round(u*1e4)
   if(g===stone){
    if(r>57.7&&r<58.6){
     if(y<.033)s.foot.add(q)
     if(y>.16&&y<.27)s.bevel.add(q)
     if(y>.27)s.cap.add(q)
    }
    if(r>51.7&&r<52.6&&y>.38)s.back.add(q)
   }else if(r>48.4&&r<52.3&&y<1.75&&g.attributes.uv.getX(i)<.94){
    if(u<.25)s.left++
    else if(u>.38)s.right++
    else s.middle++
   }
  }
 }
 t.diagnostic(JSON.stringify(bays.map(b=>[b.foot.size,b.bevel.size,b.cap.size,b.back.size,b.left,b.right,b.middle])))
 for(const b of bays){
  assert.ok(b.foot.size>=9&&b.bevel.size>=9&&b.cap.size>=9&&b.back.size>=9,'missing stepped coping')
  assert.ok(Math.min(b.left,b.right)>360&&b.middle<48,'central sightline blocked')
 }
 assert.equal(glass.castShadow,true)
})
test('every trunk meets the lawn after the middle-distance planters unload',t=>{
 const o=garden();t.after(()=>o.dispose())
 const p=o.getObjectByName('棕櫚與樹幹').geometry.attributes.position
 const mid=o.getObjectByName('花崗岩拼花與樹池').parent
 const eye=new Vector3().copy(o.position)
 o.update(eye,1,1)
 eye.x+=440;o.update(eye,1,1);assert.equal(mid.visible,true)
 eye.x+=22;o.update(eye,1,1);assert.equal(mid.visible,false)
 const floor=[]
 for(const b of o.colliders.filter(c=>c.width===.54)){
  const x=b.x-o.position.x,z=b.z-o.position.z
  let low=Infinity
  for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i)-x,p.getZ(i)-z)<.53)low=Math.min(low,p.getY(i))
  floor.push(low)
 }
 t.diagnostic(JSON.stringify([Math.min(...floor),Math.max(...floor)]))
 assert.equal(floor.length,40)
 assert.ok(floor.every(y=>y<=.056&&y>=-.005))
})
test('stone pedestals and all understory stalks reach even the low perimeter paving',t=>{
 const o=garden();t.after(()=>o.dispose())
 const fine=o.getObjectByName('下垂葉尖與花叢').geometry.attributes
 let bases=0
 for(let i=0;i<fine.position.count;i++){
  if(fine.uv.getX(i)>.94&&fine.position.getY(i)<=.0171&&fine.position.getY(i)>=0)bases++
 }
 const stone=o.getObjectByName('花崗岩拼花與樹池').geometry.attributes.position
 const feet=o.colliders.filter(b=>b.width===.54).map(c=>{
  const x=c.x-o.position.x,z=c.z-o.position.z
  let count=0
  for(let i=0;i<stone.count;i++){
   const r=Math.hypot(stone.getX(i)-x,stone.getZ(i)-z)
   if(Math.abs(r-1.71)<.01&&stone.getY(i)<=.056)count++
  }
  return count
 })
 t.diagnostic(JSON.stringify({bases,connected:feet.filter(n=>n>=14).length}))
 assert.ok(feet.every(n=>n>=14))
 assert.equal(bases,220*5)
})
