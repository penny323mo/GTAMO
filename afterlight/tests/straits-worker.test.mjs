import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Texture,Vector3} from 'three'
import {Waterfront,Zone} from '../src/render/zone.ts'
import {crossings,isMarineRoad} from '../src/world/marine-roads.ts'
import {makeKernel} from '../src/world/street.ts'

test('the shipping map worker keeps all four decks in the backdrop, with the same nodes on the drivable approach',async t=>{
 const old=globalThis.self,messages=[]
 globalThis.self={postMessage:data=>messages.push(structuredClone(data))}
 t.after(()=>{if(old===undefined)delete globalThis.self;else globalThis.self=old})
 t.mock.method(globalThis,'fetch',async url=>{
   assert.equal(url,'map')
   return new Response(readFileSync('public/macao.json.gz'))
 })
 await import('../src/world/worker.ts')
 const ask=async data=>{
   await self.onmessage({data})
   assert.equal(messages.length,1)
   const msg=messages.pop()
   assert.notEqual(msg.event,'failure',msg.message)
   return msg
 }
 const {scenery,resident}=await ask({event:'start',url:'map',preloadStreet:true})
 const filtered=scenery.roads.filter(isMarineRoad)
 assert.equal(scenery.marine.length,new Set(filtered.map(r=>r.id)).size)
 assert.equal(filtered.length,scenery.marine.length)
 for(const r of filtered)for(const n of r.nodes)assert.ok(Number.isFinite(scenery.altitude.get(n)),r.id+' '+n)
 const kernel=await makeKernel(readFileSync('public/ribbon.wasm')),texture=new Texture()
 texture.userData.sharedSurface=true
 const mat={color:texture,arm:texture,normal:texture},mats={road:mat,slab:mat,walk:mat}
 const street=new Waterfront(scenery,kernel,mats)
 let live
 try{
   const structures=new Map()
   for(const [id,o] of Object.entries(crossings)){
     const span=street.straits.getObjectByName(id+' / structure')
     assert.ok(span?.isMesh)
     structures.set(id,span)
     const r=filtered.find(r=>r.id===o.main[0])
     assert.ok(r.nodes.some(n=>n<0),id+' needs a graded interior')
     const i=Math.floor(r.nodes.length/2),[x,z]=r.points[i]
     const view=await ask({event:'view',x,z,id:i})
     const local=view.district.roads.find(q=>q.id===r.id)
     assert.deepEqual(local.nodes,r.nodes)
     assert.equal(view.altitude.get(r.nodes[i]),scenery.altitude.get(r.nodes[i]))
     const next=new Zone(view,kernel,mats,true,resident,street)
     live?.dispose();live=next
     const barriers=street.motion.near(x,z)
     assert.ok(barriers.length>0&&barriers.length<=240,id+' barriers')
     assert.ok(barriers.every(b=>next.obstacles.includes(b)),id+' colliders shared with game and camera')
     const lamps=next.street.lamps.filter(l=>l.deck)
     assert.ok(lamps.length>0 && lamps.length<=18,id+' only keeps nearby bridge lights')
     assert.ok(lamps.every(l=>street.straits.lamps.includes(l)&&l.deck.id===id))
     street.update(new Vector3(x,view.altitude.get(r.nodes[i])+1.6,z),.24,.1)
     assert.equal(street.horizon.visibleRoad(r.id),false)
     assert.equal(street.straits.getObjectByName(id+' / structure'),span)
   }
   assert.ok(street.claimed.has(605485398),'open drop-off canopy must not receive a generic facade')
   assert.equal(structures.size,4)
 }finally{live?.dispose();street.dispose();texture.dispose()}
 assert.equal(street.straits.children.length,0)
})
