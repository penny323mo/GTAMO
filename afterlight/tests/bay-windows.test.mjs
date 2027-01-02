import test from 'node:test'
import assert from 'node:assert/strict'
import {KindSheets,bayDepth,bayFoot,inBay,inWell} from '../src/city/facade-kinds.ts'
const front=(seed,rows,top)=>{const f={x:0,z:0,c:1,s:0,width:33.6,top,y:0,seed,street:true,yaw:0},s=new KindSheets();s.panel(f,4,10,rows,2,5);return {f,...s.arrays}}
const styled=k=>[...Array(40).keys()].map(i=>k*2048+i*51)
test('every tower has stacks of bay windows, and never in a well',()=>{
  for(const k of [0,1,2])for(const seed of styled(k)){const c=[...Array(10).keys()].filter(c=>inBay({seed},c,10,30));assert.ok(c.length>=2,seed+': '+c);assert.ok(c.every(c=>!inWell({seed},c,10,30)))}
})
test('they begin above what is modelled on the wall, and close on every side, facing outwards',()=>{
  const {position:p,index}=front(2048,30,99),at=i=>p.slice(i*3,i*3+3);let out=0,sides=[0,0],ends=[0,0]
  for(let i=0;i<index.length;i+=3){const [a,b,c]=[0,1,2].map(k=>at(index[i+k]));if(![a,b,c].some(v=>v[2]===bayDepth))continue
    assert.ok(Math.min(a[1],b[1],c[1])>=bayFoot-.01);const u=b.map((v,k)=>v-a[k]),v=c.map((w,k)=>w-a[k]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
    if(Math.abs(n[2])>1e-6){assert.ok(n[2]>0);out++}else if(Math.abs(n[0])>1e-6)sides[n[0]>0?1:0]++;else ends[n[1]>0?1:0]++}
  assert.ok(out>4);assert.equal(sides[0],out);assert.equal(sides[1],out);assert.equal(ends[0],out);assert.equal(ends[1],out)
})
test('a low block has none',()=>{const {position:p}=front(2048,8,30);assert.ok(!p.some((v,i)=>i%3===2&&v>0))})
