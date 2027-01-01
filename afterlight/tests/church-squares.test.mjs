import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import zlib from 'node:zlib'
import {dominicSolids,largoDaSe,largoDeSaoDomingos,seSolids} from '../src/city/church-squares.ts'
import {dominicSquare,inSenado,landmarks,seSquare} from '../src/city/old-landmarks.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'

const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const solids=[...dominicSolids,...seSolids]
const hit=(x,z,r=.35)=>solids.some(b=>{const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z;return b.height>.3&&b.base<1.8&&Math.abs(dx*c-dz*s)<b.width/2+r&&Math.abs(dx*s+dz*c)<b.depth/2+r})
const within=(p,x,z)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[e,f]=p[j];if((b>z)!==(f>z)&&x<(e-a)*(z-b)/(f-b)+a)c=!c}return c}
const off=(x,z)=>{let m=Infinity;for(const r of city.roads)for(let i=1;i<r.points.length;i++){const a=r.points[i-1],b=r.points[i],l=(b[0]-a[0])**2+(b[1]-a[1])**2||1,t=Math.max(0,Math.min(1,((x-a[0])*(b[0]-a[0])+(z-a[1])*(b[1]-a[1]))/l));m=Math.min(m,Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)-r.width/2)}return m}

test('both churches have their own fronts and stand higher than their roofs',()=>{
  assert.ok(landmarks.has(192573688)&&landmarks.has(330368426))
  for(const [lay,name,top] of [[largoDeSaoDomingos,'St Dominic’s Church',22],[largoDaSe,'Sé Cathedral',20]]){
    const q=lay();let y=0,found=false
    q.group.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position.array;assert.ok(p.every(Number.isFinite),o.name);if(o.name===name){found=true;for(let i=1;i<p.length;i+=3)y=Math.max(y,p[i])}})
    assert.ok(found&&y>top,name+' '+y);assert.ok(y<30);q.dispose()
  }
})
test('the squares are paved up to the kerb, and nothing on them stands in a lane or a house',()=>{
  const a=largoDeSaoDomingos(),b=largoDaSe()
  assert.ok(inSenado(-941,-990)&&inSenado(-908,-896)&&!inSenado(-908,-874));assert.equal(arcadeFloor(-912,-900),arcadeLevel);assert.equal(arcadeFloor(-941,-990),arcadeLevel)
  for(const [x,z] of [...dominicSquare,...seSquare])assert.ok(off(x,z)>-.35,'paving on the lane at '+x+','+z+' '+off(x,z))
  for(const s of solids){assert.ok(off(s.x,s.z)>.3,'in the lane '+s.x+','+s.z);if(s.height>.3)for(const h of city.buildings)assert.ok(!within(h.points,s.x,s.z),'in a house '+s.x+','+s.z)}
  a.dispose();b.dispose();assert.equal(arcadeFloor(-912,-900),undefined)
})
test('one walks from Senado Square to the church doors, and across Largo da Sé to the cathedral',()=>{
  const walk=(...w)=>{for(let i=1;i<w.length;i++){const [a,b]=w[i-1],[c,d]=w[i],n=Math.ceil(Math.hypot(c-a,d-b)*5);for(let k=0;k<=n;k++){const x=a+(c-a)*k/n,z=b+(d-b)*k/n;assert.ok(!hit(x,z),'blocked at '+x.toFixed(1)+','+z.toFixed(1))}}}
  walk([-961,-971],[-942,-988],[-940,-1007]);walk([-924,-907],[-912,-900],[-899,-893.5],[-895.3,-892],[-880,-885])
})
