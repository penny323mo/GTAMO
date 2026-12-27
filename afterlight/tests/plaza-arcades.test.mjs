import {after,before,test} from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Group,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {Form} from '../src/roma/furnish-form.ts'
import {freeGroup} from '../src/render/geometry.ts'
import {Physics} from '../src/sim/physics.ts'
import {plazaWays} from '../src/roma/plaza-data.ts'
import {plazaArcades} from '../src/roma/plaza-arcades.ts'

// Independent projected OSM point checks, in node order 13621898554…61.
const seats=[[-195.14,43.24],[-192.90,45.56],[-180.13,44.89],[-176.93,42.02],
 [-177.78,30.91],[-180.39,27.95],[-191.95,27.70],[-194.71,30.14]]
const [cx,cz]=plazaWays[405596066][1]
const diagonals=[405596066,405596067].flatMap(id=>[plazaWays[id][0],plazaWays[id][2]])
const root=new Group(),metal=new Form(),lens=new Form(),obstacles=[]
let frame,glass
before(()=>{
 plazaArcades(root,metal,lens,obstacles)
 const draw=f=>new Mesh(f.geometry(),new MeshBasicMaterial({side:DoubleSide,vertexColors:true}))
 frame=draw(metal);glass=draw(lens)
 root.add(frame,glass);root.updateMatrixWorld(true)
})
after(()=>freeGroup(root))

test('all eight surveyed seats have a slatted sitting surface and a low physical obstacle at their pin',()=>{
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.42)
 for(const [x,z] of seats){
  const bench=obstacles.filter(b=>Math.hypot(b.x-x,b.z-z)<.05)
  assert.equal(bench.length,1,[x,z].join())
  const [b]=bench
  assert.ok(b.height>=.78&&b.height<1.04&&Math.max(b.width,b.depth)>=1.58)
  const westEast=Math.abs(z-cz)>Math.abs(x-cx)
  for(const q of [-.68,0,.68]){
   ray.ray.origin.set(x+(westEast?q:0),.74,z+(westEast?0:q))
   const seat=ray.intersectObject(frame)[0]
   assert.ok(seat&&seat.point.y>.41&&seat.point.y<.53,'seat missing at '+[x,z,q])
  }
 }
 assert.ok(obstacles.some(b=>Math.hypot(b.x+189.64,b.z-38.57)<.03&&b.height>1),'mapped water point')
})

test('open metalwork behind each pair has real holes at eye level, with masonry at its foot',()=>{
 const ray=new Raycaster(new Vector3(),new Vector3(),0,1)
 for(const [x,z] of seats){
  const xWall=Math.abs(x-cx)>Math.abs(z-cz),dx=xWall?Math.sign(x-cx):0,dz=xWall?0:Math.sign(z-cz)
  ray.ray.direction.set(dx,0,dz)
  let hits=0
  for(let i=0;i<11;i++)for(let j=0;j<8;j++){
   ray.ray.origin.set(x+dz*(i-5)*.148,1.077+j*.146,z+dx*(i-5)*.148)
   if(ray.intersectObject(frame).length)hits++
  }
  assert.ok(hits>=8&&hits<=54,'screen opacity at '+[x,z]+' is '+hits+'/88')
  ray.ray.origin.set(x+dx*.33,.174,z+dz*.33)
  assert.ok(ray.intersectObject(frame).length,'missing masonry')
 }
})

test('four open overhead trellises give shade and headroom, with distinct lamp covers',()=>{
 const cast=new Raycaster(new Vector3(),new Vector3(0,1,0),0,4.8)
 for(const [x,z] of diagonals){
  const len=Math.hypot(x-cx,z-cz),u=(x-cx)/len,v=(z-cz)/len
  let covered=0
  for(let j=0;j<42;j++){
   cast.ray.origin.set(cx+u*(7.75+j*.137)-v*.243,1.7,cz+v*(7.75+j*.137)+u*.243)
   const ceiling=cast.intersectObject(frame)[0]
   if(ceiling){covered++;assert.ok(ceiling.point.y>=2.36)}
  }
  assert.ok(covered>=4&&covered<=31,'open canopy '+[x,z,covered])
  const pos=glass.geometry.attributes.position
  assert.ok(Array.from({length:pos.count},(_,i)=>i).some(i=>
   Math.sign(pos.getX(i)-cx)===Math.sign(u)&&Math.sign(pos.getZ(i)-cz)===Math.sign(v)&&pos.getY(i)>2.62))
 }
})

test('a wide Rapier player passes through the four diagonal openings and both main walks',async()=>{
 await Physics.init()
 const p=new Physics()
 try{
  p.sizePerson(1.98,.37);p.replace(obstacles)
  for(const [x,z] of [...diagonals,[cx-20,cz],[cx+20,cz],[cx,cz-20],[cx,cz+20]]){
   const len=Math.hypot(x-cx,z-cz),u=(x-cx)/len,v=(z-cz)/len
   for(const side of [-.15,0,.15])for(let n=0;n<=150;n++){
    const px=cx+u*n/10-v*side,pz=cz+v*n/10+u*side
    assert.ok(p.isClear(px,0,pz,.38),'blocked at '+[px,pz])
   }
  }
  for(const [x,z] of seats)assert.ok(!p.isClear(x,0,z,.38),'seat has no collision')
 }finally{p.dispose()}
})

test('blue structure, leaf colour and lighting fit shared batches with finite normals',()=>{
 let faces=0,batches=0,blue=0,green=0
 root.traverse(m=>{
  if(!m.isMesh)return
  const {position:p,color:c,normal:n}=m.geometry.attributes
  faces+=m.geometry.index.count/3;batches++
  assert.equal(p.count,n.count)
  for(let i=0;i<p.count;i++){
   assert.ok(Number.isFinite(p.getY(i)+n.getX(i)+n.getY(i)+n.getZ(i)))
   if(c.getZ(i)>c.getX(i)*2&&c.getZ(i)>c.getY(i)*1.3)blue++
   if(c.getY(i)>c.getX(i)*1.38&&c.getY(i)>c.getZ(i)*1.3)green++
  }
 })
 assert.ok(faces<=24000&&batches<=3,JSON.stringify({faces,batches}))
 assert.ok(blue>260&&green>320,JSON.stringify({blue,green}))
})
