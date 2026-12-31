import test from 'node:test'
import assert from 'node:assert/strict'
import {BufferAttribute,BufferGeometry} from 'three'
import {glaze} from '../src/roma/frontages.ts'
/** Two panes of one wall sharing their middle corners, facing south. */
function wall(cuts,low,top){
 const at=[],n=[],c=[],index=[]
 for(const x of cuts)for(const y of [low,top]){at.push(x*100,y*100,0,0);n.push(0,0,127,0);c.push(90,120,130,255)}
 for(let i=0;i+1<cuts.length;i++){const a=i*2;index.push(a,a+2,a+3,a,a+3,a+1)}
 const g=new BufferGeometry()
 g.setAttribute('position',new BufferAttribute(new Int16Array(at),4));g.setAttribute('normal',new BufferAttribute(new Int8Array(n),4,true));g.setAttribute('color',new BufferAttribute(new Uint8Array(c),4,true))
 return [g,new Uint16Array(index)]
}
const span=(uv,from)=>{const u=[],v=[];for(let i=from*2;i<from*2+12;i+=2){u.push(uv[i]*8);v.push(uv[i+1]*8)}return {u0:Math.min(...u),u1:Math.max(...u),v0:Math.min(...v),v1:Math.max(...v)}}
test('each pane of a baked street front shows whole windows, one to about two metres and a storey',()=>{
 const [g,index]=wall([0,2,8],6,13),order=glaze([40,0,-20],g,index),uv=g.attributes.uv.array
 assert.equal(order.length,index.length);assert.equal(g.attributes.position.count,index.length)
 const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-4,a+' not '+b)
 for(const [i,bays] of [[0,1],[6,3]]){const q=span(uv,i);near(q.u1-q.u0,bays);near(q.v1-q.v0,2);near(q.u0,Math.round(q.u0));near(q.v0,Math.round(q.v0));assert.ok(q.v0>=1,'curtains row')}
 // The wall itself has not moved.
 const p=g.attributes.position.array;assert.equal(Math.max(...p.filter((_,i)=>i%4===0)),800);assert.equal(Math.min(...p.filter((_,i)=>i%4===1)),600)
})
test('glass at street level is never curtained',()=>{
 const [g,index]=wall([0,1],0,2.4);glaze([3,0,9],g,index);assert.ok(Math.abs(span(g.attributes.uv.array,0).v0)<1e-6)
})
