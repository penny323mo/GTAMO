import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3} from 'three'
import {createSightline} from '../src/roma/sightline.ts'
import {finishRooms} from '../src/roma/west-panes.ts'
import {roomCell} from '../src/roma/shop-rooms.ts'

const ids=[328757047,328757044,192179943,328757027,192179954,334133641,192179976,192179982]
const data=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings.filter(b=>ids.includes(b.id))
const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),measureText:t=>({width:t.length*20})},{get:(o,k)=>o[k]??(k==='roundRect'?undefined:()=>{}),set:()=>true})
function street(run){
 const was=globalThis.document;globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>ctx})}
 let g;try{g=createSightline(data,true);g.update(new Vector3(-66,1.64,0),0,0);const rooms=[];g.traverse(o=>{if(o.name.endsWith(':rooms'))rooms.push(o)});run(rooms,g)}
 finally{g?.dispose();if(was===undefined)delete globalThis.document;else globalThis.document=was}
}
test('the shops of Rua de Roma have lit rooms, varied, never the same as next door on one wall (a corner shop turns the corner), on one sheet, even without roundRect',()=>street(rooms=>{
 assert.equal(rooms.length,2);assert.equal(rooms[0].material,rooms[1].material)
 const seen=new Set();let total=0
 for(const m of rooms){
  const uv=m.geometry.attributes.uv,p=m.geometry.attributes.position,list=[]
  for(let i=0;i<uv.count;i+=4){
   const u=(uv.getX(i)+uv.getX(i+1))/2,v=1-(uv.getY(i)+uv.getY(i+2))/2,kind=Math.floor(u*3)+3*Math.floor(v*5)
   seen.add(kind);list.push({kind,x:(p.getX(i)+p.getX(i+1))/2,z:(p.getZ(i)+p.getZ(i+1))/2});total++
   assert.ok(p.getY(i)<.4&&p.getY(i+2)>3&&p.getY(i+2)<4.4)
  }
  for(const a of list)for(const b of list)if(a!==b&&Math.hypot(a.x-b.x,a.z-b.z)<7&&Math.min(Math.abs(a.x-b.x),Math.abs(a.z-b.z))<.5)assert.notEqual(a.kind,b.kind,`${a.x.toFixed(0)},${a.z.toFixed(0)} repeats next door`)
 }
 console.log('# rooms',total,'kinds',seen.size)
 assert.ok(total>=20,'rooms '+total);assert.ok(seen.size>=12,'kinds '+seen.size)
}))
test('shop lamps burn by day and a second finish adds nothing',()=>street((rooms,g)=>{
 const m=rooms[0];m.material.emissiveIntensity=.02;m.onBeforeRender();m.onBeforeRender();assert.equal(m.material.emissiveIntensity,.32)
 const n=g.children.length;finishRooms({lib:{},group:g});assert.equal(g.children.length,n);assert.equal(roomCell(4)[0],684)
}))
