import test from 'node:test'
import assert from 'node:assert/strict'
import {laneArrows,busBays,clearOf,cells} from '../src/render/road-wear.ts'
const road=(id,points,nodes,o={})=>({id,points,nodes,width:10.5,lanes:3,oneway:true,kind:'primary',...o})
const main=road(1,[[0,0],[80,0]],[1,2]),on=road(2,[[80,0],[160,0]],[2,3]),north=road(3,[[80,0],[80,-60]],[2,4]),south=road(4,[[80,0],[80,60]],[2,5])
test('each lane points where it may go, the left turn on the kerb side',()=>{
 const m=laneArrows(main,[main,on,north,south]).filter(m=>m.x>60).sort((a,b)=>a.z-b.z)
 // Eastbound: north is on the left.
 assert.deepEqual(m.map(m=>m.cell),['left','ahead','right']);assert.ok(m.every(m=>Math.abs(m.z)<5.25&&m.x<74))
})
test('no arrow points into a one-way street against its traffic, nor where a road merely continues',()=>{
 const against=road(3,[[80,-60],[80,0]],[4,2])
 assert.ok(laneArrows(main,[main,on,against,south]).every(m=>m.cell!=='left'));assert.equal(laneArrows(main,[main,on]).length,0)
 assert.equal(laneArrows({...main,lanes:2,width:7,oneway:false},[main,on,north]).length,0,'one lane each way needs none')
})
test('both directions of a wide street keep to their own left',()=>{
 const two={...main,oneway:false,lanes:4,width:13.2},m=laneArrows(two,[two,on,north,south])
 assert.ok(m.length);assert.ok(m.every(m=>Math.sin(m.yaw)>0?m.z<0:m.z>0))
})
test('painted cells do not overlap in the atlas',()=>{
 const l=Object.entries(cells);for(const [i,[a,p]] of l.entries())for(const [b,q] of l.slice(i+1))assert.ok(p[0]+p[2]<=q[0]||q[0]+q[2]<=p[0]||p[1]+p[3]<=q[1]||q[1]+q[3]<=p[1],a+' '+b)
 assert.equal(busBays([{cell:'bus',x:0,z:0,yaw:0,across:2.5,along:5}]).length,3)
})
test('an arrow gives way to bus paint in its own lane only',()=>{
 const bus={cell:'zigzag',x:0,z:0,yaw:Math.PI/2,across:2.3,along:3.4},a={cell:'ahead',x:2,z:0,yaw:Math.PI/2,across:.95,along:4.8}
 assert.equal(clearOf(a,[bus]),false);assert.ok(clearOf({...a,z:3.4},[bus]));assert.ok(clearOf({...a,x:9},[bus]))
})
