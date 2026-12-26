import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Group,Vector3} from 'three'
import {Physics} from '../src/sim/physics.ts'
import {groundHeight} from '../src/roma/road-profile.ts'
import {furnishingPlan,romaCurb} from '../src/roma/furnish-layout.ts'
import {createThrowables} from '../src/life/throwable-street.ts'

const {buildings}=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const plan=furnishingPlan(buildings)
const player=(x=24,z=-10.56,yaw=Math.PI/2)=>({x,y:groundHeight(x,z)??0,z,yaw,speed:0})
await Physics.init()
function setup(t,options={},walls=[]){
 const physics=new Physics()
 physics.replace(walls)
 const s=createThrowables({physics,...options})
 t.after(()=>{s.dispose();physics.dispose()})
 return {s,physics}
}

test('street props line up with the three southern bin sites and remain reachable a few steps from spawn',t=>{
 const {s}=setup(t)
 assert.ok(s instanceof Group)
 const originals=plan.filter(p=>p.kind==='bin')
 assert.equal(originals.length,3)
 assert.equal(new Set(s.items.map(i=>i.id)).size,s.items.length)
 for(const p of originals){
   const b=s.items.find(i=>i.id===p.id);assert.ok(b);assert.equal(b.kind,'bin')
   assert.ok(Math.hypot(b.position.x-p.x,b.position.z-p.z)<.002)
 }
 const expected=['bin','crate','can']
 for(const k of expected)assert.ok(s.items.some(i=>i.kind===k&&Math.hypot(i.position.x-24,i.position.z+10.56)<3.7))
 for(const i of s.items){
   const {x,z}=i.position,side=z>0?'south':'north'
   assert.ok(s.getObjectByName(i.id))
   const box=new Box3().setFromObject(s.getObjectByName(i.id))
   const size=box.getSize(new Vector3())
   assert.ok(Math.abs(box.min.y-groundHeight(x,z))<.012,i.id+' must stand on the local pavement')
   assert.ok((z<0?-1:1)*(z-romaCurb(x,side))>size.z*.45+.08)
   assert.ok(box.max.z< -7.65||box.min.z>4.15)
   assert.ok(box.min.z> -9.89&&box.max.z<5.55)
   if(i.kind==='bin')assert.ok(size.y>.91&&size.y<1.2&&size.x>.49&&size.z>.52)
 }
 assert.equal(s.nearest(player())?.kind,'can')
 assert.equal(s.nearest(player(55,-10.56)),undefined)
})

function advance(s,p,seconds,hz=60,targets=[],hand){
 for(let k=0;k<Math.round(seconds*hz);k++)s.step(1/hz,p,targets,hand)
}
test('carry one item in the hands, drop it under gravity, pick it up again and reset without a stale hold',t=>{
 const {s}=setup(t),p=player(),can=s.nearest(p),start=can.position.clone()
 assert.equal(s.pickup(player(80,-10)),false)
 assert.equal(s.pickup(p),true);assert.equal(s.held?.id,can.id);assert.equal(s.pickup(p),false)
 assert.equal(s.nearest(p),undefined)
 const hand={x:24.59,y:1.38,z:-10.33}
 advance(s,p,.35,60,[],hand)
 assert.ok(can.position.distanceTo(new Vector3(hand.x,hand.y,hand.z))<.03)
 assert.equal(s.drop(),true);assert.equal(s.held,undefined)
 assert.equal(s.drop(),false);assert.equal(s.throw(p.yaw),false)
 s.step(.1,p);assert.ok(can.position.y<1.365&&can.position.y>1.1)
 advance(s,p,6)
 const box=new Box3().setFromObject(s.getObjectByName(can.id))
 assert.ok(Math.abs(box.min.y-.105)<.018,'settle on sidewalk, got '+box.min.y)
 assert.ok(can.velocity.length()<.045);assert.ok(s.pickup(p))
 s.reset();s.reset()
 assert.equal(s.held,undefined);assert.ok(can.position.distanceTo(start)<1e-6)
 const walls=[{x:24.27,z:-9.89,width:4,depth:.04,height:2.1,yaw:0}]
 const {s:blocked}=setup(t,{},walls)
 assert.equal(blocked.nearest(p),undefined);assert.equal(blocked.pickup(p),false)
})

function throwCase(t,kind,hz,options={},walls=[],people=[]){
 const {s}=setup(t,options,walls)
 const item=s.items.find(i=>i.kind===kind&&i.position.z<0)
 const p=player(item.position.x-.51,item.position.z-.14)
 assert.equal(s.nearest(p).id,item.id);assert.ok(s.pickup(p))
 assert.equal(s.throw(NaN),false);assert.equal(s.held.id,item.id)
 assert.equal(s.throw(p.yaw),true);assert.equal(s.throw(p.yaw),false)
 const origin=item.position.clone(),q0=s.getObjectByName(item.id).quaternion.clone()
 const path=[]
 for(let i=0;i<8*hz;i++){
  s.step(1/hz,p,people)
  const xyz=item.position.clone(),q=s.getObjectByName(item.id).quaternion.clone()
  path.push({p:xyz,v:item.velocity.clone(),q,angle:q.angleTo(q0),state:item.state})
 }
 return {s,item,p,path,origin}
}
test('mass changes launch, impact, rolling and recovery. Fixed steps agree at 30, 60 and 120 Hz',t=>{
 const range=[]
 for(const kind of ['bin','crate','can']){
   const a=throwCase(t,kind,60),path=a.path
   const impact=path.findIndex((v,i)=>i>4&&v.v.y>.2&&path[i-1].v.y<-.6)
   assert.ok(impact>5,kind+' needs one real bounce')
   assert.ok(path.some(v=>v.angle>.95)&&path.some(v=>v.state==='rolling'))
   assert.ok(path.at(-1).v.length()<.09,kind+' must settle')
   assert.ok(path.at(-1).p.x>path[impact].p.x+.14,'must slide or roll')
   range.push(path[impact].p.x-a.origin.x)
   const q=player(a.item.position.x-.66,a.item.position.z)
   assert.equal(a.s.nearest(q)?.id,a.item.id);assert.equal(a.s.pickup(q),true)
   for(const hz of [30,120]){
     const b=throwCase(t,kind,hz)
     for(const sec of [.2,.6,1,2,4,8]){
       const u=path[Math.round(sec*60)-1],v=b.path[Math.round(sec*hz)-1]
       assert.ok(u.p.distanceTo(v.p)<.018,kind+' differs at '+hz+'Hz '+sec+'s')
       assert.ok(u.q.angleTo(v.q)<.015)
     }
   }
 }
 assert.ok(range[0]+1.5<range[1]&&range[1]+1.5<range[2],JSON.stringify(range))
})

test('the full rotating body is swept against a 16 mm district wall while a low rail can be cleared',t=>{
 const wall={x:27.62,z:-8.94,width:.016,depth:9,base:0,height:3.8,yaw:0}
 for(const kind of ['can','crate','bin']){
   const {s,path,item}=throwCase(t,kind,30,{},[wall])
   const mesh=s.getObjectByName(item.id)
   for(const row of path){
     mesh.position.copy(row.p);mesh.quaternion.copy(row.q)
     const bounds=new Box3().setFromObject(mesh)
     assert.ok(bounds.max.x<27.66,kind+' penetrated to '+bounds.max.x)
   }
   assert.ok(path.some(row=>row.v.x<-.25),kind+' must rebound')
   assert.ok(path.at(-1).v.length()<.12)
 }
 const low=throwCase(t,'can',60,{},[{...wall,height:.61}])
 assert.ok(low.path.some(row=>row.p.x>30))
})

test('real NPC identity is delivered once, in impact order, and no hit travels through a wall or another storey',t=>{
 const events=[]
 const person={id:734,x:27.13,z:-8.56,y:.105}
 const high={...person,id:744,y:3.6}
 const rear={...person,id:924,x:28.31}
 const p=throwCase(t,'bin',30,{onHit:q=>events.push(q)},[],[rear,high,person])
 assert.deepEqual(events.map(h=>h.id),[734])
 const [h]=events
 assert.equal(h.item,p.item.id);assert.equal(h.kind,'bin')
 assert.ok(Number.isFinite(h.x+h.y+h.z)&&h.speed>2.15&&h.impulse>12)
 assert.ok(h.x>=26.66&&h.x<27.14)
 assert.ok(p.path.some(r=>r.v.x<-.2),'object must respond to impact')
 const wall={x:26.35,z:-8.56,width:.022,depth:3,base:0,height:4,yaw:0}
 const hidden=[]
 throwCase(t,'bin',120,{onHit:q=>hidden.push(q)},[wall],[person])
 assert.deepEqual(hidden,[])
 const dropped=[]
 const {s}=setup(t,{onHit:q=>dropped.push(q)})
 const walker=player()
 s.pickup(walker);s.drop()
 advance(s,walker,2,60,[{id:813,x:24.52,z:-10.56,y:.105}])
 assert.deepEqual(dropped,[])
})

test('contact shade moves with the prop, releases during a lift, and every shared resource is released once',t=>{
 const {s}=setup(t),p=player(),can=s.nearest(p)
 let calls=0,faces=0
 const resources=new Set()
 s.traverse(o=>{
   if(!o.isMesh)return
   calls++;faces+=(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3
   assert.ok(o.geometry.getAttribute('position').array.every(Number.isFinite))
   resources.add(o.geometry);resources.add(o.material)
   if(o.material.bumpMap)resources.add(o.material.bumpMap)
   if(o.material.roughnessMap)resources.add(o.material.roughnessMap)
   if(o.material.isMeshStandardMaterial)assert.ok(o.geometry.getAttribute('normal').array.every(Number.isFinite))
 })
 assert.ok(calls<=7&&faces<23000,JSON.stringify({calls,faces}))
 const shadow=s.getObjectByName('throwable:contact')
 assert.ok(shadow?.isMesh)
 const a=shadow.geometry.getAttribute('color'),xyz=shadow.geometry.getAttribute('position')
 const nearby=()=>Array.from({length:a.count},(_,i)=>i).filter(i=>
   Math.hypot(xyz.getX(i)-24.48,xyz.getZ(i)+9.2)<.35&&a.getW(i)>.04)
 assert.ok(nearby().length>3)
 assert.ok(nearby().every(i=>Math.abs(xyz.getY(i)-.105)<.03))
 s.pickup(p);s.step(1/60,p)
 assert.equal(nearby().length,0)
 s.drop();advance(s,p,4)
 assert.ok(can.position.y<.26)
 const released=new Map()
 for(const r of resources)r.addEventListener('dispose',()=>released.set(r,(released.get(r)??0)+1))
 const parent=new Group();parent.add(s)
 s.dispose();s.dispose();s.reset();s.step(1/60,p);assert.equal(s.pickup(p),false)
 assert.equal(parent.children.length,0);assert.equal(s.children.length,0)
 for(const r of resources)assert.equal(released.get(r),1)
})

test('turning with the wide end of a bin near a facade keeps the hands and all corners in front of it',t=>{
 const wall={x:26.112,z:-8.56,width:.04,depth:5.8,height:3.3,yaw:0}
 const {s}=setup(t,{},[wall]),p=player(25.36,-9.23,Math.PI/2)
 assert.ok(s.pickup(p));assert.equal(s.held.kind,'bin')
 let min=100,max=-100
 for(let i=0;i<121;i++){
   p.yaw=2*Math.PI*i/120
   s.step(1/60,p)
   const b=new Box3().setFromObject(s.getObjectByName(s.held.id))
   assert.ok(b.max.x<26.099,'bin intersects facade '+b.max.x)
   min=Math.min(min,b.min.x);max=Math.max(max,b.max.x)
 }
 assert.ok(max>25.99&&min<24.52)
 s.step(1/60,p,[],{x:26.32,y:1.05,z:-9.36})
 assert.ok(new Box3().setFromObject(s.getObjectByName(s.held.id)).max.x<26.099)
})

test('the drink artwork follows the 76 mm barrel, with a real rolled rim and opening',t=>{
 const {s}=setup(t),can=s.items.find(i=>i.kind==='can')
 const g=s.getObjectByName(can.id).geometry,p=g.getAttribute('position')
 let radius=0,badge=0,top=0
 for(let i=0;i<p.count;i++){
   const y=p.getY(i)+can.half.y,r=Math.hypot(p.getX(i),p.getZ(i))
   if(y>.02&&y<.15){
     radius=Math.max(radius,r)
     if(y>.10&&y<.14&&r>.0381)badge++
   }
   if(y>.168&&r<.019)top++
 }
 assert.ok(radius<.0389&&radius>.0379,'protruding label at '+radius)
 assert.ok(badge>=80&&top>=36)
})
