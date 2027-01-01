import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Color,Matrix4,Texture} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {Avenue} from '../src/render/avenue.ts'
const map=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))));attachCrossingTags(map)
const city=new CityIndex(map),alt=gradedRoads(map.roads),view=selectView(city,alt,{id:1,x:0,z:0}),kernel=await makeKernel(readFileSync(new URL('../public/ribbon.wasm',import.meta.url)))
const tex=new Texture();tex.userData.sharedSurface=true
const f={color:tex,normal:tex,arm:tex}
test('no kerb of an avenue stands across either end of Rua de Roma',()=>{
  const street=new Avenue(view,kernel,{road:f,slab:f,walk:f,pavers:f},170528195,false,[],true);street.updateMatrixWorld(true)
  const m=new Matrix4(),c=new Color(),at=[]
  for(const o of street.children)if(o.name==='furniture-box')for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);o.getColorAt(i,c);if(c.getHex()===0xb0ada5){const e=m.elements,l=Math.hypot(e[0],e[1],e[2])/2;for(let t=-1;t<=1;t+=.05)at.push([e[12]+e[0]/l/2*t*l,e[14]+e[2]/l/2*t*l])}}
  assert.ok(at.length>200)
  const across=at.filter(([x,z])=>Math.abs(z)<3.1&&(Math.abs(x-3.55)<.6||Math.abs(x+13.6)<.9))
  assert.deepEqual(across,[]);assert.ok(at.some(([x,z])=>Math.abs(x-3.5)<2&&Math.abs(z)>8&&Math.abs(z)<14),'the kerb goes on beyond the mouth')
  street.dispose()
})
