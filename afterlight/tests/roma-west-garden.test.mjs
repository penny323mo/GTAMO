import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Vector3} from 'three'
import {createSightline} from '../src/roma/sightline.ts'

const map=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const ids=[328757047,328757044,192179943,192179976,328757027,192179954,334133641,192179982]
const input=ids.map(id=>map.buildings.find(b=>b.id===id)),prior=JSON.stringify(input)
const group=createSightline([...input,...input],true)
const visit=(x=-94,z=-3,n=0,w=0)=>{group.update(new Vector3(x,1.68,z),n,w);group.updateMatrixWorld(true)}
visit()
after(()=>{group.dispose();group.dispose()})
const north=group.getObjectByName('roma:kin-heng-long'),south=group.getObjectByName('roma:tong-nam-ah')
const cast=(model,x,y)=>new Raycaster(new Vector3(x,y,0),new Vector3(0,0,model===north?-1:1),.01,25)
 .intersectObject(model,true).filter(hit=>{for(let p=hit.object;p;p=p.parent)if(!p.visible)return false;return true})
const first=(model,x,y)=>cast(model,x,y)[0]?.distance
const close=(a,b,t=.04)=>assert.ok(Math.abs(a-b)<t,JSON.stringify({a,b,t}))

test('four distinct driveway throats under the correct podiums, visible barrier and unblocked road',()=>{
 for(const [model,x,face] of [[north,-69.9,16.42],[north,-84.4,16.34],[south,-69.6,9.02],[south,-89.6,9.23]]){
   for(const dx of [-.73,0,.73]){
     assert.ok(first(model,x+dx,1.69)>face+2.4,'recessed vehicle throat '+x)
     assert.ok(first(model,x+dx,1.69)<face+7,'back wall '+x)
     assert.ok(first(model,x+dx,.94)<face+.29,'secured parking entrance '+x)
   }
   assert.ok(first(model,x,3.97)<face+.4,'supporting lintel '+x)
 }
 assert.ok(first(north,-84.4,3.42)<15.72,'silver hood of west entrance')
 for(const z of [-3,0,3])assert.equal(new Raycaster(new Vector3(-64,1.6,z),new Vector3(-1,0,0),.01,75).intersectObject(group,true).length,0)
})
test('set-back stairs and service door behind projecting red-brown corner posts',()=>{
 for(const [model,x,face] of [[north,-77.15,16.38],[south,-79.60,9.13]]){
   assert.ok(first(model,x,2.3)<face-.09,'centre post')
   for(const side of [-1,1])assert.ok(first(model,x+side*2.4,3.4)>face+.96,'through the entrance to the stairwell')
   assert.ok(first(model,x,5.8)<face+.13,'upper stone')
 }
})
test('real counter equipment, fluted glass and several podium arches continue beyond the stair gates',()=>{
 const dishes=north.getObjectByName('roma:garden:tableware')
 assert.ok(dishes?.isMesh)
 const bounds=new Box3().setFromObject(dishes),size=bounds.getSize(new Vector3())
 assert.ok(bounds.min.x>-96&&bounds.max.x< -91&&size.x>1.15&&size.z>.45&&size.y>.086)
 assert.ok(first(north,-93.6,1.01)<15.95,'counter projects from shop')
 const crown=south.getObjectByName('roma:garden:arches')
 assert.ok(crown?.isMesh)
 const box=new Box3().setFromObject(crown)
 assert.ok(box.max.y>8.4&&box.max.y<11.4&&box.max.x-box.min.x>=8.6)
 const n=crown.geometry.getAttribute('normal')
 let curved=0
 for(let i=0;i<n.count;i++)if(Math.abs(n.getY(i))>.12&&Math.abs(n.getY(i))<.99)curved++
 assert.ok(curved>80,'a curved intrados rather than a coloured rectangle')
})
test('the nested north office starts above the shared podium and both towers follow the original heights',()=>{
 assert.equal(JSON.stringify(input),prior)
 close(new Box3().setFromObject(south).max.y,87.2)
 close(new Box3().setFromObject(north).max.y,84.5)
 for(const [model,high,face] of [[north,84.5,16.21],[south,87.2,9.51]]){
  const front=first(model,-112.27,38.19)
  assert.ok(front>face-.97&&front<face+.05)
  assert.ok(first(model,-112.27,high-.34)<face-.12)
  assert.equal(cast(model,-112.27,high+.16).length,0)
 }
 const incomplete=createSightline(input.filter(b=>![192179976,192179982].includes(b.id)),true)
 try{
   assert.equal(incomplete.getObjectByName('roma:garden:arches'),undefined)
   assert.ok(incomplete.getObjectByName('roma:kin-heng-long'))
 }finally{incomplete.dispose()}
})

test('the residential vestibule east of the generators sits behind the stone threshold, with a separate lit display',()=>{
 assert.ok(first(north,-53.48,1.84)>17.66,'door lies visibly behind the street jamb')
 assert.ok(first(north,-53.48,3.93)<16.18,'the stone hood covers the doorway')
 const rack=cast(north,-49.37,1.29).filter(h=>h.object.material.name.includes('-window-'))
 assert.ok(rack.some(h=>h.distance<16.38),'deeper blue display beside the lobby')
})

test('the stepped terrace follows the slanted party wall in either ring order',()=>{
 const reverse=createSightline(input.map(b=>({...b,points:b.points.slice().reverse()})),true)
 try{
   for(const model of [south,reverse.getObjectByName('roma:tong-nam-ah')]){
     const upper=model.children.find(o=>o.geometry?.type==='ExtrudeGeometry'&&Math.abs(o.position.y-9.62)<.01)
     const p=upper.geometry.attributes.position
     let setback=Infinity
     for(let i=0;i<p.count;i++){
       const x=p.getX(i),z=p.getZ(i)
       if(x< -95)setback=Math.min(setback,z)
       const shared=-95.87+(z-9.3)*.8/(63.12-9.3)
       assert.ok(x>=shared-.0005,'terrace stays on the residential side of the office wall')
     }
     close(setback,12.93)
   }
 }finally{reverse.dispose()}
})

test('garden surfaces keep outward normals, bounded storage and fine detail only at street range',()=>{
 const table=group.getObjectByName('roma:garden:tableware')
 const {position,normal}=table.geometry.attributes
 let top=0
 for(let i=0;i<position.count;i++)if(position.getY(i)>1.23){
    assert.ok(normal.getY(i)>.4,'garnish must face up')
    top++
 }
 assert.ok(top>100)
 let triangles=0,bytes=0
 group.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||!o.name.startsWith('roma:garden:'))return
    const {index,attributes}=o.geometry,n=attributes.normal
    for(let i=0;i<n.count;i++)close(Math.hypot(n.getX(i),n.getY(i),n.getZ(i)),1,.01)
    triangles+=index.count/3
    bytes+=index.array.byteLength
    for(const a of Object.values(attributes))bytes+=a.array.byteLength
 })
 assert.ok(triangles<17000&&bytes<750000)
 visit(55,0)
 assert.equal(table.parent.visible,false)
 assert.equal(group.getObjectByName('roma:garden:arches').parent.visible,true)
 visit()
 assert.equal(table.parent.visible,true)
})

test('the food display has curved hanging pieces behind glass, no solid box placeholders',()=>{
 const samples=[]
 north.traverse(o=>{
   if(!o.isMesh||!o.geometry.attributes.color||!o.name.includes(':joinery:'))return
   const {position:p,normal:n}=o.geometry.attributes
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     if(x> -47&&x< -41&&y>2&&y<2.63&&z< -16.53&&z> -17.12&&Math.abs(n.getX(i))>.09&&Math.abs(n.getZ(i))>.09)samples.push(x)
   }
 })
 assert.ok(samples.length>200&&Math.max(...samples)-Math.min(...samples)>2.9)
})
