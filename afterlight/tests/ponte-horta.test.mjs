import test from 'node:test'
import assert from 'node:assert/strict'
import {levels,ponteHorta,ponteSolids} from '../src/city/ponte-horta.ts'
import {arcadeFloor,arcadeLevel} from '../src/world/arcade-floor.ts'
import {inSenado} from '../src/city/old-landmarks.ts'
import {isLawn} from '../src/world/ground-cover.ts'

test('司打口 is a stone terrace climbed by steps nobody has to jump',()=>{
  const q=ponteHorta(),y=(u,v=0)=>arcadeFloor(-1446+u*.65-v*.76,-1120.3+u*.76+v*.65)
  let last=arcadeLevel
  for(let u=2;u<33;u+=.1){const h=y(u);assert.ok(h!==undefined,'no floor '+u);assert.ok(h>=last-1e-6&&h-last<.2,'step of '+(h-last)+' at '+u);last=h}
  assert.ok(last>1);assert.ok(y(38)>last)
  // The wall stands along the sides, and the foot of the steps is open to walkers, not to cars.
  for(const v of [-6.93,6.93])assert.ok(ponteSolids.some(b=>b.height>1&&b.width>60&&Math.abs((b.x+1446)*-.76+(b.z+1120.3)*.65-v)<.3))
  const posts=ponteSolids.filter(b=>b.height===.85).map(b=>[(b.x+1446)*.65+(b.z+1120.3)*.76,(b.x+1446)*-.76+(b.z+1120.3)*.65]).filter(p=>p[0]<2).map(p=>p[1]).sort((a,b)=>a-b)
  for(let i=1;i<posts.length;i++){assert.ok(posts[i]-posts[i-1]<2.2);assert.ok(posts[i]-posts[i-1]>1.2)}
  q.group.traverse(o=>{if(o.isMesh)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite),o.name)})
  q.dispose();assert.equal(y(20),undefined)
  assert.ok(!isLawn(168020944));assert.ok(inSenado(-1420,-1090)&&!inSenado(-1470,-1050));assert.equal(levels.length,9)
})
