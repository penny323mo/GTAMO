import test from 'node:test'
import assert from 'node:assert/strict'
import {largoDoLilau,lilauSolids,banyans} from '../src/city/lilau.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'
import {inSenado,landmarks,lilau,OldTown} from '../src/city/old-landmarks.ts'
import {isLawn} from '../src/world/ground-cover.ts'
import {raiseHalls} from '../src/world/raise-halls.ts'

const hit=(x,z,r=.35)=>lilauSolids.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})
test('Lilau is a paved square under two banyans that people can cross',()=>{
  const q=largoDoLilau()
  assert.ok(!isLawn(231345560));assert.ok(inSenado(-1712,-590)&&!inSenado(-1716,-604))
  assert.equal(arcadeFloor(-1712,-592),arcadeLevel);assert.equal(banyans.length,2)
  for(const t of banyans)assert.ok(hit(t.x+2,t.z+2))
  // The way through from the street to the lane behind stays open.
  const a=[-1709.2,-600.5],b=[-1698.6,-576.5];let free=0,all=0
  for(let t=0;t<=1;t+=.02){all++;const x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t;if([-1,-.5,0,.5,1].some(k=>!hit(x+k,z)))free++}
  assert.equal(free,all)
  q.group.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),o.name)})
  q.dispose();assert.equal(arcadeFloor(-1712,-592),undefined);assert.ok(lilau.length>8)
})
test('the round gate of the Mandarin’s House lets people through and its walls do not',()=>{
  for(let x=-1763;x<-1757;x+=.2)assert.ok(!hit(x,-626.65),'blocked at '+x)
  assert.ok(hit(-1760.4,-629)&&hit(-1760.4,-624))
})
test('the houses round Lilau are as tall as their photographs, not as the hill under them',()=>{
  const ring=[[-1758.4,-642.9],[-1757.4,-637.4],[-1754.6,-637.8],[-1753.9,-632.6],[-1756.8,-632],[-1756.5,-629.8],[-1756.1,-626.4],[-1755.8,-623.8],[-1764.3,-623.3],[-1764.5,-625.8],[-1766,-641.6]]
  const data={roads:[],buildings:[848078997,848078999].map(id=>({id,height:24.9,base:0,kind:'yes',points:ring.map(p=>[...p])}))};raiseHalls(data)
  assert.ok(data.buildings[0].height<10&&data.buildings[0].points.length===11)
  const q=data.buildings[1].points;assert.ok(q.every(p=>p[1]<-629))
  let area=0;q.forEach((p,i)=>{const n=q[(i+1)%q.length];area+=p[0]*n[1]-n[0]*p[1]});assert.ok(Math.abs(area/2)>100,'outline crosses itself '+area/2)
  const old=new OldTown();old.add(848078997,[[-1813,-626],[-1813,-601],[-1762,-601],[-1762,-616],[-1726,-616],[-1726,-626]].reverse(),9.3,()=>0)
  assert.ok(old.stone.index.length>1000&&old.stone.at.every(Number.isFinite));assert.ok(landmarks.get(848078997).eave<10)
})
