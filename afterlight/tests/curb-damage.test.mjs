import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Color,Matrix4,Mesh,Vector3} from 'three'
import {createParked} from '../src/roma/parked.ts'
import {romaParking} from '../src/roma/parked-layout.ts'
import {romaCurb} from '../src/roma/furnish-layout.ts'

const source=romaParking(romaCurb),owner=source.find(v=>v.seed===6601)
const eye=new Vector3(owner.x,owner.y+1,owner.z)
const fixed={x:owner.x,y:owner.y,z:owner.z,yaw:owner.yaw}
const moving=d=>d.root.children.find(m=>m.name.endsWith('.coat'))
function parked(f,vehicle=owner){
 const matrix=new Matrix4(),colour=new Color()
 for(const b of f.children)if(b.visible&&b.name.endsWith('.coat')){
  for(let i=0;i<b.count;i++){
   b.getMatrixAt(i,matrix)
   if(Math.abs(matrix.elements[12]-vehicle.x)>.0001||Math.abs(matrix.elements[14]-vehicle.z)>.0001)continue
   b.getColorAt(i,colour)
   assert.equal(colour.getHex(),vehicle.color)
   const m=new Mesh(b.geometry,b.material)
   if(b.morphTexture)b.getMorphAt(i,m)
   return m
  }
 }
 assert.fail('parked car missing '+vehicle.seed)
}
function measure(m){
 const g=m.geometry,p=g.attributes.position,n=g.attributes.normal
 const v=new Vector3(),base=new Vector3(),normal=new Vector3()
 let front=0,rear=0,tilt=0
 const deform=[]
 for(let i=0;i<p.count;i++){
  m.getVertexPosition(i,v)
  base.fromBufferAttribute(p,i)
  const d=base.y-v.y
  assert.equal(v.x,base.x);assert.equal(v.z,base.z)
  assert.ok(d>=0&&d<.13)
  if(d>0){
    assert.ok(Math.abs(base.z)>1.36&&Math.abs(base.z)<2.26&&Math.abs(base.x)<.56&&base.y>.73)
    if(base.z>0)front=Math.max(front,d)
    else rear=Math.max(rear,d)
    deform.push([base.x,base.y,base.z,Math.round(d*1e6)])
  }
  if(g.morphAttributes.normal){
   const damaged=normal.fromBufferAttribute(g.morphAttributes.normal[0],i)
   assert.ok(Math.abs(damaged.length()-1)<.001)
   tilt=Math.max(tilt,damaged.distanceTo(base.fromBufferAttribute(n,i))*m.morphTargetInfluences[0])
  }
 }
 return {front,rear,tilt,deform}
}
function damaged(m,amount=1){
 const d=measure(m)
 assert.ok(d.front>.035*amount&&d.rear>.018*amount&&d.tilt>.10*amount,JSON.stringify([d.front,d.rear,d.tilt]))
 return d.deform
}
function clean(m){assert.deepEqual(measure(m),{front:0,rear:0,tilt:0,deform:[]})}
const light=d=>Object.fromEntries(d.root.children.find(m=>Array.isArray(m.material)).material.slice(1).map(m=>[m.name,m.emissiveIntensity]))

test('B1 owner panels follow synchronized damage through park, reboard and a repair without repainting',t=>{
 const f=createParked(source)
 t.after(()=>f.dispose())
 f.update(eye,1,.95)
 const stock=parked(f)
 clean(stock)
 const a=f.take(owner.seed)
 const body=moving(a),original=body.material.color.getHex()
 assert.equal(original,owner.color)
 clean(body)
 a.sync({...fixed,damage:1,speed:-.5,signal:-1},true)
 const full=damaged(body)
 const lights=light(a)
 assert.ok(lights.tail>1&&lights.right>1&&lights.reverse>1)
 a.sync({...fixed,damage:.5})
 const half=damaged(body,.5)
 assert.equal(full.length,half.length)
 for(let i=0;i<full.length;i++)assert.ok(Math.abs(full[i][3]-half[i][3]*2)<=1)
 assert.equal(body.material.color.getHex(),original)
 a.sync({...fixed,damage:0,x:NaN})
 assert.deepEqual(damaged(body,.5),half)
 a.sync(fixed)
 f.update(eye,0,.4)
 assert.deepEqual(damaged(body,.5),half)
 assert.ok(f.park(fixed))
 assert.deepEqual(damaged(parked(f),.5),half)
 const b=f.take(owner.seed)
 assert.equal(b.target.damage,.5)
 assert.equal(b.target.plate,a.target.plate)
 assert.deepEqual(damaged(moving(b),.5),half)
 b.sync({...fixed,damage:0})
 clean(moving(b))
 assert.ok(f.park(fixed))
 clean(parked(f))
 const c=f.take(owner.seed)
 assert.equal(c.target.damage,0)
 clean(moving(c))
 assert.equal(moving(c).material.color.getHex(),original)
})

test('omitting optional handoff damage after repair cannot recover the old damage or stale lamps',t=>{
 const f=createParked([owner])
 t.after(()=>f.dispose())
 f.update(eye,1,1)
 const first=f.take(owner.seed)
 const night=light(first)
 first.sync({...fixed,speed:-.25,signal:1},true)
 assert.ok(light(first).left>1)
 assert.ok(f.park({...fixed,damage:.77}))
 const repaired=f.take(owner.seed)
 assert.deepEqual(light(repaired),night)
 assert.equal(repaired.target.damage,.77)
 repaired.sync({...fixed,damage:0})
 assert.deepEqual(light(repaired),night)
 assert.ok(f.park(fixed))
 const again=f.take(owner.seed)
 assert.equal(again.target.damage,0)
 assert.deepEqual(light(again),night)
 f.update(eye,0,0)
 const day=light(again)
 assert.equal(day.tail+day.reverse+day.left+day.right,0)
 assert.ok(day.dipped<night.dipped)
})

test('startup restore and ordinary parking give the same shape across LOD, reindex, weather and hidden state',t=>{
 const near={...owner,x:owner.x-3,seed:777,color:0x19293a}
 const other={...owner,x:owner.x+3,seed:778,color:0x735241,style:1}
 const fleet=[near,owner,other],f=createParked(fleet),ref=createParked(fleet)
 t.after(()=>{f.dispose();ref.dispose()})
 assert.ok(f.restoreDamage(owner.seed,.625))
 assert.equal(ref.take(owner.seed).target.damage,0)
 assert.ok(ref.park({...fixed,damage:.625}))
 for(const dist of [0,9,45,100,0]){
  const at=eye.clone();at.z+=dist
  f.update(at,dist?0:1,.6);ref.update(at,0,0)
  if(dist===100){
   assert.ok(!f.children.some(m=>m.visible))
   assert.ok(f.restoreDamage(owner.seed,.5));assert.ok(f.restoreDamage(owner.seed,.625))
   continue
  }
  assert.deepEqual(damaged(parked(f),.625),damaged(parked(ref),.625))
  clean(parked(f,near));clean(parked(f,other))
 }
 const a=f.take(near.seed)
 clean(moving(a))
 damaged(parked(f),.625)
 assert.ok(f.park({...a.target,damage:.91}))
 damaged(parked(f,near),.91)
 assert.ok(f.restoreDamage(other.seed,1))
 damaged(parked(f,other))
 assert.ok(f.restoreDamage(owner.seed,0))
 clean(parked(f));damaged(parked(f,near),.91);damaged(parked(f,other))
})

test('restore is idempotent, finite and bounded, disabled during a drive or after disposal',t=>{
 const f=createParked([owner])
 t.after(()=>f.dispose())
 f.update(eye,.35,.4)
 assert.ok(f.restoreDamage(owner.seed,.64))
 const before=f.children.map(m=>[m.instanceMatrix?.version,m.morphTexture?.version])
 for(const z of [NaN,Infinity,-Infinity,.1,-1,99999,String(owner.seed),null])assert.equal(f.restoreDamage(z,0),false)
 for(const z of [NaN,Infinity,-Infinity,-.01,1.01,'0',null,undefined])assert.equal(f.restoreDamage(owner.seed,z),false)
 assert.ok(f.restoreDamage(owner.seed,.64))
 assert.deepEqual(f.children.map(m=>[m.instanceMatrix?.version,m.morphTexture?.version]),before)
 const a=f.take(owner.seed)
 assert.equal(a.target.damage,.64)
 assert.equal(f.restoreDamage(owner.seed,0),false)
 damaged(moving(a),.64)
 assert.ok(f.park({...fixed,damage:0}))
 clean(parked(f))
 const released=[]
 for(const b of f.children)if(b.morphTexture)b.morphTexture.addEventListener('dispose',()=>released.push(b.name))
 f.dispose();f.dispose()
 assert.ok(released.length>=3);assert.equal(released.length,new Set(released).size)
 assert.equal(f.restoreDamage(owner.seed,0),false)
})
