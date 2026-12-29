import test from 'node:test'
import assert from 'node:assert/strict'
import {Bone,Matrix4,Object3D,Vector3} from 'three'
import {BloodSpray} from '../src/render/blood-spray.ts'

const sample={id:26,kind:'strike',dx:1,dz:0,amount:14,toHero:false,down:false,bodyHook:false,offhand:false,x:1,y:.1,z:0}
function body(x,y,z){
 const root=new Object3D(),joints={}
 root.position.set(x,y,z)
 for(const [name,height,offset] of [['head',1.53,0],['chest',1.16,0],['hand.R',1.5,.9],['foot.R',.91,.78]]){
  const b=new Bone()
  b.position.set(offset,height,0);root.add(b);joints[name]=b
 }
 return {root,joints}
}
function make(wall=5){
 const group=new Object3D(),hero=body(0,.1,0),npc=body(1,.1,0)
 group.add(hero.root,npc.root)
 const physics={sight:(a,b)=>a.distanceTo(b)*Math.min(1,b.x>wall?(wall-a.x)/(b.x-a.x):1)}
 const spray=new BloodSpray(group,hero,id=>id===26?npc:undefined,physics,()=>.1)
 const cells=()=>{
  const m=new Matrix4(),v=new Vector3()
  const mesh=group.getObjectByName('combat:blood')
  return Array.from({length:mesh?.count||0},(_,i)=>{mesh.getMatrixAt(i,m);return v.setFromMatrixPosition(m).clone()})
 }
 return {group,spray,hero,npc,cells}
}
test('droplets come from the visible contact, leave the moving actor and settle with gravity',()=>{
 const {spray,cells,npc,group}=make()
 spray.emit({...sample})
 assert.equal(spray.stats.hits,0)
 spray.draw(0)
 const mesh=group.getObjectByName('combat:blood'),points=cells()
 assert.ok(mesh.isInstancedMesh&&mesh.visible)
 assert.ok(points.length>=6&&points.length<=16)
 assert.ok(points.every(p=>Math.abs(p.y-1.6)<.14&&Math.abs(p.x-.9)<.18))
 const copy=points.map(p=>p.toArray())
 spray.draw(0)
 assert.deepEqual(cells().map(p=>p.toArray()),copy)
 npc.root.position.x+=4
 spray.draw(.2)
 const moved=cells()
 assert.ok(moved.some(p=>p.z>.06)&&moved.some(p=>p.z<-.06))
 assert.ok(moved.every(p=>p.x<2.2))
 assert.ok(moved.some(p=>p.y<1.5))
 spray.draw(.87)
 assert.ok(cells().length>=1)
 assert.ok(cells().every(p=>p.y>=.1&&p.y<=.112))
 spray.draw(7)
 assert.ok(!mesh.visible&&mesh.count===0&&spray.stats.hits===1)
 let disposed=0
 for(const r of [mesh,mesh.material,mesh.geometry])r.addEventListener('dispose',()=>disposed++)
 spray.dispose()
 assert.equal(disposed,3)
 assert.ok(!mesh.parent)
})
test('a strong kick sprays more than a jab, starts below the face, and cannot bleed through a wall',()=>{
 const {spray,cells}=make(1.18)
 spray.emit(sample);spray.draw(0);const n=cells().length
 spray.reset()
 spray.emit({...sample,kind:'kick',amount:22})
 spray.draw(0)
 assert.ok(cells().length>n&&cells().every(p=>p.y<1.4))
 for(let i=0;i<70;i++){spray.draw(1/60);assert.ok(cells().every(p=>p.x<=1.18))}
 spray.dispose()
})
test('finite pool, multiple targets, pause, reset and disabled mode',()=>{
 const {spray,cells}=make()
 spray.enabled=false
 spray.emit(sample);spray.draw(.1);assert.equal(cells().length,0)
 spray.enabled=true
 spray.emit({...sample,amount:0});spray.emit({...sample,x:NaN});spray.draw(.05)
 assert.equal(cells().length,0)
 for(let i=0;i<32;i++)spray.emit({...sample,amount:25,toHero:i%2===1,dx:i%2?-1:1,x:i%2?0:1})
 spray.draw(0)
 assert.ok(cells().length===96&&cells().every(p=>Number.isFinite(p.length())))
 assert.equal(spray.stats.hero,16);assert.equal(spray.stats.npc,16)
 spray.reset()
 assert.equal(cells().length,0)
 spray.emit(sample);spray.reset();spray.draw(.1)
 assert.equal(cells().length,0)
 spray.dispose()
})

test('projected droplets keep a rounded leading edge instead of long vertical red rods',()=>{
 const {spray,group}=make()
 const m=new Matrix4(),s=new Vector3()
 spray.emit({...sample,amount:30,kind:'counter'})
 spray.draw(0)
 const mesh=group.getObjectByName('combat:blood')
 let longest=0,widest=0,small=0
 for(let i=0;i<18;i++){
  spray.draw(1/60)
  for(let k=0;k<mesh.count;k++){
   mesh.getMatrixAt(k,m);s.setFromMatrixScale(m)
   if(s.y<.004)continue
   longest=Math.max(longest,s.y*2);widest=Math.max(widest,s.y/s.x)
   if(s.x<.008)small++
  }
 }
 assert.ok(longest<.103&&widest<3.4&&small>10,JSON.stringify({longest,widest,small}))
 spray.dispose()
})

test('first hit shares the real loading pass without making an early wound or leaking a visible instance',()=>{
 const {group,spray,cells}=make()
 const mesh=group.getObjectByName('combat:blood')
 const warm=()=>{
  assert.equal(mesh.visible,true);assert.equal(mesh.count,1)
  assert.equal(spray.stats.hits,0)
  assert.equal(mesh.geometry.getAttribute('color').count,mesh.geometry.getAttribute('position').count)
  throw Error('context interrupted')
 }
 assert.throws(()=>spray.prepare(warm),/context interrupted/)
 assert.equal(cells().length,0);assert.equal(mesh.visible,false)
 spray.emit(sample);spray.draw(0)
 const before=cells().map(v=>v.toArray())
 spray.prepare(()=>assert.deepEqual(cells().map(v=>v.toArray()),before))
 assert.equal(spray.stats.hits,1)
 spray.reset();spray.enabled=false
 let drawn=0
 spray.prepare(()=>{drawn++;assert.ok(!mesh.visible)})
 assert.equal(drawn,1)
 spray.dispose()
})
