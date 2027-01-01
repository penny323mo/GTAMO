import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BufferGeometry,Group,MeshStandardMaterial,Sphere,Vector3} from 'three'
import {unpack} from '../src/actors/figure-pack.ts'
import {buildFigure,writeGait} from '../src/actors/figures.ts'
import {FigureGait,readMotions} from '../src/actors/figure-gait.ts'
import {FootGround} from '../src/actors/foot-ground.ts'
const asset=n=>{const b=readFileSync('public/assets/'+n);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)}
const {meta}=unpack(asset('person-male-10.bin')),shape=new BufferGeometry();shape.boundingSphere=new Sphere()
const walk=readMotions(asset('people-motion.bin')),kerb=.13,edge=(x,z)=>z>0?kerb:0
/** Lowest clearance of either shoe over the ground below it, tick by tick, for somebody at z under a speed. */
function go(from,speed,ticks,adapt,ground=edge,yaw=0,scale=1){
  const f=buildFigure({id:'male-10',sex:'m',bones:meta.bones,height:meta.height,levels:[shape,shape,shape],material:new MeshStandardMaterial()})
  const gait=new FigureGait(walk,'m'),feet=new FootGround(f),root=new Group(),dt=1/60,out=[];root.add(f.root);f.root.scale.setScalar(scale);root.rotation.y=yaw
  const bone=n=>f.bones.find(b=>b.name===n),parts=['LeftFoot','LeftToeBase','RightFoot','RightToeBase'],rest=parts.map(n=>f.at[f.rest.findIndex(b=>b[0]===n)].y*scale)
  let z=from
  for(let i=0;i<ticks;i++){
    z+=speed*dt;root.position.set(0,ground(0,z),z);gait.update({time:i*dt,speed,yaw});writeGait(f,gait);if(adapt)feet.apply(root,ground,dt)
    root.updateMatrixWorld(true)
    const p=parts.map(n=>bone(n).getWorldPosition(new Vector3()))
    out.push({gap:p.map((v,k)=>v.y-rest[k]-ground(v.x,v.z)),leg:['Left','Right'].map(s=>bone(s+'UpLeg').getWorldPosition(new Vector3()).distanceTo(bone(s+'Foot').getWorldPosition(new Vector3()))),hips:bone('Hips').getWorldPosition(new Vector3()).y,turn:f.bones.map(b=>b.quaternion.clone())})
  }
  return out
}
test('somebody astride a kerb has one shoe on it and one in the road',()=>{
  // Across the line, so that one foot is on either side of it.
  const at=-.01,side=(x,z)=>x>0?kerb:0,low=r=>Math.min(...r.at(-1).gap),high=r=>Math.max(Math.min(...r.at(-1).gap.slice(0,2)),Math.min(...r.at(-1).gap.slice(2)))
  for(const scale of [1,.9]){
    const plain=go(at,0,90,false,side,0,scale),now=go(at,0,90,true,side,0,scale)
    assert.ok(low(plain)<-.1||high(plain)>.1,'the fixture shows the fault')
    assert.ok(low(now)>-.02&&high(now)<.03,`scale ${scale}: lowest ${low(now).toFixed(3)}, highest ${high(now).toFixed(3)}`)
  }
})
test('no shoe goes through a kerb on the way up or down it',()=>{
  for(const [from,speed,yaw] of [[-1.4,1.5,0],[-3,3.4,0]]){
    const sunk=r=>r.slice(20).reduce((n,o)=>n+Math.max(0,-Math.min(...o.gap)-.03),0)
    const a=sunk(go(from,speed,110,false)),b=sunk(go(from,speed,110,true))
    assert.ok(b<=a*.6+.02,`${speed} m/s: ${b.toFixed(2)} against ${a.toFixed(2)}`)
  }
})
test('the hips do not snap up or down with the simulation at a kerb',()=>{
  const most=r=>Math.max(...r.slice(20).map((o,i)=>Math.abs(o.hips-r[19+i].hips)))
  for(const ground of [edge,(x,z)=>z>0?0:kerb])for(const speed of [1.5,3.4]){
    const a=most(go(-1.4,speed,80,false,ground)),b=most(go(-1.4,speed,80,true,ground))
    assert.ok(a>.1&&b<.05,`${speed} m/s: ${b.toFixed(3)} against ${a.toFixed(3)}`)
  }
})
test('on level ground nothing changes, and a leg never overstretches',()=>{
  const flat=()=>0,a=go(0,1.5,60,false,flat),b=go(0,1.5,60,true,flat)
  for(let i=0;i<60;i++)for(let j=0;j<a[i].turn.length;j++)assert.ok(Math.abs(a[i].turn[j].w-b[i].turn[j].w)+Math.abs(a[i].turn[j].x-b[i].turn[j].x)<1e-6)
  const r=go(-1.4,1.5,110,true);for(const o of r)for(const l of o.leg)assert.ok(Number.isFinite(l)&&l<.84,'leg '+l)
})
