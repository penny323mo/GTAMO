import test from 'node:test'
import assert from 'node:assert/strict'
import {footFittings,murals} from '../src/roma/school-foot.ts'
test('the murals hang clear of the strip windows, and their fittings face the street whichever way the wall runs',()=>{
 for(const m of murals(0,19.8)){assert.ok(m.y-.1>2.9);assert.ok(m.y+m.h<5.9);assert.ok(m.u>=0&&m.u+m.w<=19.8)}
 for(const flip of [1,-1]){
  const m=footFittings((u,y,d)=>[flip*u,y,d],0,19.8),p=m.geometry.getAttribute('position')
  assert.ok(p.count/3<2000)
  let out=0,back=0
  for(let i=0;i<p.count;i+=3){const a=[0,1,2].map(k=>[p.getX(i+k),p.getY(i+k),p.getZ(i+k)])
   const n=(a[1][0]-a[0][0])*(a[2][1]-a[0][1])-(a[1][1]-a[0][1])*(a[2][0]-a[0][0]),z=Math.max(...a.map(q=>q[2]))
   if(Math.abs(n)>1e-5&&a.every(q=>Math.abs(q[2]-z)<1e-6)&&z>.12)n>0?out++:back++}
  assert.ok(out>back,`${out} ${back}`)
 }
})
