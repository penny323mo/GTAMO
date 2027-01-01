import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {contains} from '../src/world/index.ts'
const plain=(x,z,p)=>{let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [ax,az]=p[i],[bx,bz]=p[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside}return inside}
const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const shapes=[...map.land,...map.water,...map.parks].map(f=>f.points).filter(p=>p.length>48)
test('a banded lookup gives the same answer as walking the whole shoreline',()=>{
  assert.ok(shapes.length>5);let yes=0,n=0
  for(const p of shapes){const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]),x0=Math.min(...xs)-5,x1=Math.max(...xs)+5,z0=Math.min(...zs)-5,z1=Math.max(...zs)+5
    for(let k=0;k<400;k++){const x=x0+(x1-x0)*(k*.6180339887%1),z=z0+(z1-z0)*(k*.7548776662%1),a=contains(x,z,p);assert.equal(a,plain(x,z,p));if(a)yes++;n++}
    // Exactly level with a corner is where a band could go wrong.
    for(let k=0;k<p.length;k+=Math.ceil(p.length/60))for(const dx of [-3,.01,3])assert.equal(contains(p[k][0]+dx,p[k][1],p),plain(p[k][0]+dx,p[k][1],p))}
  assert.ok(yes>n*.1&&yes<n*.95)
})
test('asking about the ground is cheap enough to do hundreds of times a tick',()=>{
  const coast=[...map.land].sort((a,b)=>b.points.length-a.points.length)[0].points;assert.ok(coast.length>500,String(coast.length))
  const time=f=>{let best=Infinity;for(let r=0;r<5;r++){const t=performance.now();for(let k=0;k<2000;k++)f(k%90-45,k%70-35,coast);best=Math.min(best,performance.now()-t)}return best}
  contains(0,0,coast);assert.ok(time(contains)*8<time(plain),time(contains)+' against '+time(plain))
})
