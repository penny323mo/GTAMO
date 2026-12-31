import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {shade,wallShade} from '../src/render/wall-shade.ts'
const box=(x,z,w,d,turn=false)=>{const p=[[x,z],[x+w,z],[x+w,z+d],[x,z+d]];return turn?p.reverse():p}
/** How dark the ground is at a point: the band's own alpha there. */
function dark(m,x,z){
 const r=new Raycaster(new Vector3(x,5,z),new Vector3(0,-1,0)),hit=r.intersectObject(m)[0];if(!hit)return 0
 const {a,b,c}=hit.face,p=m.geometry.attributes.position,k=m.geometry.attributes.color,v=i=>new Vector3().fromBufferAttribute(p,i),q=new Vector3()
 const A=v(a),B=v(b),C=v(c),n=(p,q,r)=>(q.x-p.x)*(r.z-p.z)-(r.x-p.x)*(q.z-p.z),t=n(A,B,C)
 return (n(hit.point,B,C)*k.getW(a)+n(A,hit.point,C)*k.getW(b)+n(A,B,hit.point)*k.getW(c))/t
}
test('the pavement darkens towards a wall on every side, whichever way the outline runs',()=>{
 for(const turn of [false,true]){
  const m=wallShade([{points:box(0,0,20,12,turn),height:30,base:0}],()=>0);m.updateMatrixWorld()
  for(const [x,z,u,v] of [[10,0,0,-1],[10,12,0,1],[0,6,-1,0],[20,6,1,0],[0,0,-.7,-.7]]){
   const at=d=>dark(m,x+u*d,z+v*d);assert.ok(at(.05)>shade.dark*.8,`${turn} ${x},${z}: ${at(.05)}`);assert.ok(at(.05)>at(.5)&&at(.5)>at(1.2)&&at(1.2)>0);assert.equal(at(2.3),0)
  }
  assert.ok(m.geometry.index.count/3<120)
 }
})
test('the band lies on the raised pavement and skips buildings that begin above the street',()=>{
 const m=wallShade([{points:box(0,0,9,9),height:12,base:0}],x=>x>4?.115:0),p=m.geometry.attributes.position
 for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getY(i)-shade.over-(p.getX(i)>4?.115:0))<1e-6)
 assert.equal(wallShade([{points:box(0,0,9,9),height:40,base:8}],()=>0),undefined)
})
test('in the finished game day shade is warm and well below the sun, and night is left alone',async()=>{
 const {Scene,FogExp2,Vector3}=await import('three'),{Sky}=await import('../src/render/sky.ts')
 const read=(finish,hour,rain=0)=>{const scene=new Scene();scene.fog=new FogExp2(0xffffff,.001);let s;const doc=globalThis.document,grad={addColorStop(){}},ctx=new Proxy({createLinearGradient:()=>grad,createRadialGradient:()=>grad},{get:(o,k)=>o[k]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>ctx})};try{s=new Sky(scene,finish)}finally{if(doc)globalThis.document=doc;else delete globalThis.document}
  s.update(new Vector3(),new Vector3(),hour,rain,.016);return {sky:s.sky.intensity,warm:s.sky.color.r-s.sky.color.b,sun:s.key.intensity,env:scene.environmentIntensity}}
 const finish={post:true,fill:1,shade(){},aim(){}},plain=read(undefined,16),done=read(finish,16)
 assert.ok(done.sky/done.sun<plain.sky/plain.sun*.75);assert.ok(done.env<plain.env*.9);assert.ok(plain.warm<0&&done.warm>.05)
 const wet=read(finish,14,1),dry=read(finish,14);assert.ok(wet.warm<dry.warm*.5,'rain keeps the warmth '+wet.warm+' '+dry.warm)
 const a=read(undefined,22),b=read(finish,22);assert.ok(Math.abs(a.sky-b.sky)<1e-6&&Math.abs(a.sun-b.sun)<1e-6)
})
