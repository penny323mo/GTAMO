import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {haClimb,haRing,haSolids,haSteps,haTop,mongHa} from '../src/city/mong-ha.ts'
import {hillHeight,hillTrees,raiseHills,readHills} from '../src/world/hills.ts'
import {arcadeFloor} from '../src/world/arcade-floor.ts'
import {surface} from '../src/world/street.ts'

raiseHills(readHills(new Uint8Array(zlib.gunzipSync(fs.readFileSync(new URL('../public/assets/hills.bin',import.meta.url)))).buffer))
const within=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c}
const hit=(list,x,z,y,r=.35)=>list.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return b.height>y+.3&&b.base<y+1.7&&Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})

test('the fort lies over the top of a real hill, no ground and no tree coming through its terrace',()=>{
  for(let x=284;x<328;x++)for(let z=-2118;z<-2083;z++)if(within(haRing,x,z))assert.ok(hillHeight(x,z)<haTop-.6&&hillHeight(x,z)>30,x+','+z+' '+hillHeight(x,z).toFixed(1))
  for(const t of hillTrees(305,-2100,40))assert.ok(!within(haRing,t.x,t.z),'a tree on the terrace')
  const q=mongHa();let n=0;q.group.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);n+=(o.geometry.index?.count??p.length/3)/3})
  assert.ok(n>8000&&n<48000,'triangles '+n);assert.equal(arcadeFloor(315,-2100),haTop);q.dispose();assert.equal(arcadeFloor(315,-2100),undefined)
})
test('one walks from the ramp up the hillside, through the door and out on top, no step above a stride',()=>{
  const q=mongHa(),solids=haSolids();let last=hillHeight(303,-2071.5),n=0
  const go=(x,z)=>{const y=arcadeFloor(x,z)??hillHeight(x,z);assert.ok(y-last<.2&&y-last>-.05,`a jump of ${(y-last).toFixed(2)} at ${x.toFixed(1)},${z.toFixed(1)}`);assert.ok(!hit(solids,x,z,y),`shut at ${x.toFixed(1)},${z.toFixed(1)}`);for(const k of [-1.2,0,1.2])if(z<-2077)assert.ok(hillHeight(x+k,z)<y+.02,`hill over the steps at ${z.toFixed(1)}`);last=y;n++}
  const way=[[303,-2071.5],[301.1,-2080],[300.5,-2086],[300.5,-2102]]
  for(let i=1;i<way.length;i++){const [a,b]=way[i-1],[c,d]=way[i],m=Math.ceil(Math.hypot(c-a,d-b)/.04);for(let k=1;k<=m;k++)go(a+(c-a)*k/m,b+(d-b)*k/m)}
  assert.equal(last,haTop)
  // The hero's own floor: on the terrace, and on the hill again for somebody far under it.
  const none={roads:[],land:[],water:[],parks:[]};assert.equal(surface(none,new Map(),315,-2100,haTop).y,haTop);assert.equal(surface(none,new Map(),315,-2100,30).y,hillHeight(315,-2100));assert.ok(haSteps.length>50&&haClimb().length>40);assert.ok(hit(solids,290,-2087.6,37),'the wall holds');q.dispose()
})
