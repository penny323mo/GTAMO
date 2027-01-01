import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Texture} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {attachCrossingTags} from '../src/world/crossing-tags.ts'
import {selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel} from '../src/world/street.ts'
import {Avenue} from '../src/render/avenue.ts'

const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
attachCrossingTags(map)
const city=new CityIndex(map),alt=gradedRoads(map.roads)

test('no street lamp stands up through the book shops\' canopy, and the rest of the avenue keeps its own',async()=>{
 const view=selectView(city,alt,{id:1,x:-13,z:60}),kernel=await makeKernel(readFileSync('public/ribbon.wasm')),tex=new Texture();tex.userData.sharedSurface=true
 const f={color:tex,normal:tex,arm:tex},street=new Avenue(view,kernel,{road:f,slab:f,walk:f}),poles=street.dressing.plan.poles
 assert.ok(!poles.some(p=>p.x>-15.5&&p.x<-13.4&&p.z>46&&p.z<68));assert.ok(poles.filter(p=>Math.hypot(p.x+13,p.z-60)<90).length>=4,String(poles.length))
})
