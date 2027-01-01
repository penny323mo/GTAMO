import test from 'node:test'
import assert from 'node:assert/strict'
import {agostinhoSolids,largoDeSantoAgostinho} from '../src/city/santo-agostinho.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'
import {agostinho,inSenado,seminaryGate} from '../src/city/old-landmarks.ts'
import {isLawn} from '../src/world/ground-cover.ts'

const hit=(x,z,r=.35)=>agostinhoSolids.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return b.base<1.8&&Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})
const road=[[-1229,-872.6],[-1259.8,-865.5],[-1262.5,-863.8],[-1264.5,-861.4],[-1265.6,-858.5],[-1265.8,-855.2],[-1264.8,-852],[-1257.1,-841.9],[-1233.5,-810.5]]
const off=(x,z)=>Math.min(...road.slice(1).map((b,i)=>{const a=road[i],t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/((b[0]-a[0])**2+(b[1]-a[1])**2)));return Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)}))
test('Santo Agostinho is paved up to the kerb and nothing in it stands on the road',()=>{
  const q=largoDeSantoAgostinho()
  assert.ok(!isLawn(823303474)&&inSenado(-1252,-858)&&!inSenado(-1266,-856));assert.equal(arcadeFloor(-1250,-860),arcadeLevel)
  for(const [x,z] of agostinho)assert.ok(off(x,z)>3.1,'paving on the road at '+x)
  for(const b of agostinhoSolids)if(b.x>-1268)assert.ok(off(b.x,b.z)>3.3,'in the road '+b.x+','+b.z)
  q.group.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),o.name)})
  q.dispose();assert.equal(arcadeFloor(-1250,-860),undefined)
})
test('one walks along the church and in by the seminary gate, not through its wall',()=>{
  for(let u=2;u<31;u+=.25){const x=-1252.7+.684*u-.729*2.2,z=-844.2-.729*u-.684*2.2;assert.ok(!hit(x,z),'blocked beside the church at '+u)}
  const {a,b,at}=seminaryGate,l=Math.hypot(b[0]-a[0],b[1]-a[1]),p=(t,v)=>[a[0]+(b[0]-a[0])*t/l+(b[1]-a[1])/l*v,a[1]+(b[1]-a[1])*t/l-(b[0]-a[0])/l*v]
  for(let v=-3;v<=3;v+=.2)assert.ok(!hit(...p(at,v)),'gate shut at '+v)
  assert.ok(hit(...p(4,0))&&hit(...p(l-.6,0)))
})
