import test from 'node:test'
import assert from 'node:assert/strict'
import {HarbourLight} from '../src/render/harbour-light.ts'
import {Props} from '../src/render/geometry.ts'
import {Group} from 'three'
test('cloud coverage has sub-degree detail and a wrapped horizon independent of dome triangle edges',()=>{
 const sky=new HarbourLight()
 const img=sky.clouds?.image
 assert.ok(img?.width>=768&&img.height>=128&&img.data)
 const W=img.width,H=img.height,a=(x,y)=>img.data[(x+y*W)*4+3]
 let pale=0,dense=0,fine=0
 for(let j=0;j<H;j++){
  assert.equal(a(0,j),a(W-1,j),'seam at '+j)
  for(let i=1;i<W;i++){
   if(j<2)assert.equal(a(i,j),0)
   if(a(i,j)<5)pale++
   if(a(i,j)>86)dense++
   if(Math.abs(a(i,j)-a(i-1,j))>6)fine++
  }
 }
 assert.ok(dense>.06*W*H&&pale>.25*W*H&&fine>.03*W*H)
 sky.geometry.dispose();sky.clouds.dispose()
})
test('paint is flush, two triangles, lit and weathered, and does not cast a false wall shadow',()=>{
 const props=new Props(),root=new Group()
 props.stripe(3,.013,2,4,.27,0xfffffa,Math.PI*.5)
 props.box(10,.34,7,1,.69,3,0x554433)
 props.emit(root)
 const layer=root.getObjectByName('furniture-stripe')
 assert.ok(layer?.receiveShadow&&!layer.castShadow)
 assert.equal(layer.geometry.index.count,6)
 assert.equal(layer.count,1)
 assert.equal(root.getObjectByName('furniture-box').castShadow,true)
})
