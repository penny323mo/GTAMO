import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {parkedSedan,plateMounts,readSedan,readVan,reshape} from '../src/actors/sedan.ts'
import {createParked} from '../src/roma/parked.ts'
import {createVehicle} from '../src/actors/vehicle.ts'
const load=name=>{const b=readFileSync(new URL('../public/assets/'+name+'.bin',import.meta.url));return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)}
readSedan(load('sedan'))
const before=plateMounts('mpv'),pack=readVan(load('van'))
const tris=g=>g.index.count/3
test('the van is a box on wheels of its own, not a stretched saloon',()=>{
  const g=parkedSedan(2,'mpv').coat;g.computeBoundingBox();const {min,max}=g.boundingBox
  assert.ok(max.y>1.88&&max.y<1.97,'as tall as a van: '+max.y);assert.ok(max.z-min.z<4.81&&max.z-min.z>4.4);assert.ok(max.x<.9)
  assert.notDeepEqual(plateMounts('mpv'),before);assert.deepEqual(reshape('mpv',[.5,1.3,0]),[.5,1.3,0])
  // The roof holds its height right to the tail.
  const p=g.getAttribute('position');let tail=0;for(let i=0;i<p.count;i++)if(p.getZ(i)<-2.1)tail=Math.max(tail,p.getY(i));assert.ok(tail>1.8,'tail '+tail)
})
test('every face of the van looks outward, and each tier is lighter',()=>{
  const sizes=pack.map(level=>level.reduce((n,s)=>n+s.index.length/3*(s.part==='wheel'?4:1),0));assert.ok(sizes[0]<18000&&sizes[1]<7000&&sizes[2]<2600,sizes.join())
  for(const level of pack)for(const s of level){let bad=0;for(let i=0;i<s.index.length;i+=3){const [a,b,c]=[0,1,2].map(k=>s.index[i+k]*3),u=[0,1,2].map(k=>s.p[b+k]-s.p[a+k]),v=[0,1,2].map(k=>s.p[c+k]-s.p[a+k])
    const f=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],l=Math.hypot(...f);if(l>1e-5&&[0,1,2].reduce((t,k)=>t+f[k]*(s.n[a+k]+s.n[b+k]+s.n[c+k]),0)<-.2*l)bad++}
    assert.ok(bad<=s.index.length/3*.01,`${s.part}:${s.kind} ${bad} of ${s.index.length/3} face inward`)}
})
test('a parked van keeps its place and opens its own door to the driver',()=>{
  const parked=createParked([{kind:'van',seed:5,x:0,z:0,yaw:0}]);parked.update({x:3,y:1.6,z:0},0,0)
  assert.ok(parked.colliders[0].height>1.85&&parked.colliders[0].height<1.97)
  const drive=parked.take(5);assert.equal(drive.seat.userData.hingedSaloon,true);assert.ok(!parked.children.some(m=>m.name.includes('van')&&m.name.includes('coat')&&m.visible));parked.dispose()
  const car=createVehicle('car',0xffffff,'mpv');const g=car.root.getObjectByName('body').geometry;assert.ok(tris(g)>3000);car.dispose()
})
test('road dirt lies along the sill and behind the wheels, not on the doors or the roof',async()=>{
  const {grime}=await import('../src/actors/sedan.ts'),mean=f=>{let s=0;for(let i=0;i<200;i++)s+=f(i/200);return s/200}
  const sill=mean(t=>grime([.85,.33,-1+1.8*t])),door=mean(t=>grime([.85,.9,-.4+1.2*t])),roof=mean(t=>grime([0,1.8,-1.5+2*t])),arch=mean(t=>grime([.85,.316+.42*Math.sin(t*Math.PI),1.35+.42*Math.cos(t*Math.PI)]))
  assert.ok(sill>.4&&arch>.2&&door<.06&&roof===0,JSON.stringify({sill,door,roof,arch}))
})
