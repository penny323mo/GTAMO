import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {clearHotel} from '../src/world/hotel-street.ts'
import {StreetNetwork,drivable} from '../src/world/network.ts'
import {driveRoute} from '../src/world/errand.ts'
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))),hotel=city.buildings.find(b=>b.id===422413329).points
const inside=(x,z,r=hotel)=>{let k=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [a,b]=r[i],[d,e]=r[j];if((b>z)!==(e>z)&&x<(d-a)*(z-b)/(e-b)+a)k=!k}return k}
/** Points of a car's sides, all along a line of its middle. */
const clash=line=>{let n=0;for(let i=1;i<line.length;i++){const [a,b]=[line[i-1],line[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.01)continue
 const u=(b[0]-a[0])/l,v=(b[1]-a[1])/l;for(let s=0;s<=l;s+=.5)for(const w of [-1.15,1.15])if(inside(a[0]+u*s-v*w,a[1]+v*s+u*w))n++}return n}
/** Metres of a road that lie indoors. */
const within=r=>{let n=0;for(let i=1;i<r.points.length;i++){const [a,b]=[r.points[i-1],r.points[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let s=.5;s<l;s++)if(inside(a[0]+(b[0]-a[0])*s/l,a[1]+(b[1]-a[1])*s/l))n++}return n}
const roads=clearHotel(city.roads)
test('the kerb of the street beside the StarWorld stays outside the hotel',()=>{
 const edge=list=>{let n=0;for(const r of list){if(r.id!==753347554&&r.id!==753347549)continue
  for(let i=1;i<r.points.length;i++){const [a,b]=[r.points[i-1],r.points[i]],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l;for(let s=0;s<l;s+=.5)for(const w of [-1,1])if(inside(a[0]+u*s-v*w*(r.width/2+.6),a[1]+v*s+u*w*(r.width/2+.6)))n++}}return n}
 assert.ok(edge(city.roads)>50);assert.equal(edge(roads),0)
})
test('neither the traffic nor the car that drives itself is sent through the wall',()=>{
 for(const r of roads)if(drivable(r)&&!r.tunnel&&!r.bridge&&r.layer===0&&r.points.some(p=>Math.hypot(p[0]+410,p[1]+230)<120))assert.ok(within(r)<3,r.id+' '+r.zh+' '+within(r))
 const go=list=>clash(driveRoute(new StreetNetwork({...city,roads:list}),[-300,-246],-1.57,[-462.2,-267.2]))
 assert.ok(go(city.roads)>10);assert.equal(go(roads),0)
})
