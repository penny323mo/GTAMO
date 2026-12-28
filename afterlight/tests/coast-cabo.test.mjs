import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createCoastDistrict} from '../src/roma/coast-district.ts'

test('the market entrance displays 海角星岸 and its municipal Portuguese name on the same board',()=>{
 const text=[]
 const ctx={fillRect(){},save(){},scale(){},restore(){},fillText(s,x,y){text.push([s,y])}}
 const previous=globalThis.document
 try{
   globalThis.document={createElement:()=>({getContext:()=>ctx})}
   const district=createCoastDistrict([])
   try{
     const mesh=district.getObjectByName('coast:direction-boards').children[0]
     const {position,uv}=mesh.geometry.attributes
     const atlas=mesh.material.map.image
     const rows=[]
     for(let i=0;i<position.count;i++)if(position.getX(i)>200)rows.push((1-uv.getY(i))*atlas.height)
     const labels=text.filter(([,y])=>y>=Math.min(...rows)&&y<=Math.max(...rows)).map(([name])=>name)
     assert.deepEqual(labels,['海角星岸','Cabo da Estrela'])
   }finally{district.dispose()}
 }finally{
   if(previous===undefined)delete globalThis.document
   else globalThis.document=previous
 }
})

// Measure only the submitted geometry. The outline keeps unused slices in its index buffer.
function roof(group,z){
 let highest=0
 group.traverseVisible(m=>{
   if(!m.isMesh)return
   const {index,attributes:{position},drawRange}=m.geometry
   const end=Math.min(index.count,drawRange.start+drawRange.count)
   for(let j=drawRange.start;j<end;j++){
     const i=index.getX(j)
     if(Math.abs(position.getX(i)-223.7)<1.9&&Math.abs(position.getZ(i)-z)<2.9)
       highest=Math.max(highest,position.getY(i))
   }
 })
 return highest
}
test('a low chameleon canopy and a two-deck bus remain distinct across the 172 m waterfront switch',()=>{
 const c=createCoastDistrict([])
 try{
   const heights=[]
   for(const x of [51,49]){
     c.update(new Vector3(x,1.7,372),0,0)
     const chameleon=roof(c,311),bus=roof(c,326)
     assert.ok(chameleon>2.7&&chameleon<3.8,'low canopy '+chameleon)
     assert.ok(bus>4&&bus<4.55,'two decks '+bus)
     assert.ok(bus-chameleon>.6,'different profiles')
     heights.push([chameleon,bus])
   }
   assert.ok(heights[0].every((height,i)=>Math.abs(heights[1][i]-height)<.25),'no sudden height changes')
   for(const [i,z] of [311,326,398].entries()){
     const colliders=c.colliders.filter(q=>Math.abs(q.x-223.7)<.01&&Math.abs(q.z-z)<.01)
     assert.equal(colliders.length,1)
     const [q]=colliders
     assert.deepEqual([q.width,q.depth,q.yaw],[3.6,5.68,0],'same promenade clearance')
     if(i<2)assert.ok(Math.abs(q.height-heights[0][i])<.1,'new canopy matches collision height')
   }
 }finally{c.dispose()}
})

test('the two themed stalls keep the previous indexed geometry and draw budgets',()=>{
 const c=createCoastDistrict([])
 try{
   for(const [name,calls,maxTriangles,maxBytes] of [
     ['star',2,18180,838888],['shoreline-outline',1,1203,78014]
   ]){
     const group=c.getObjectByName('coast:'+name)
     let triangles=0,bytes=0,draws=0,shadow=0
     group.traverse(m=>{
       if(!m.isMesh)return
       const g=m.geometry
       draws++
       triangles+=g.index.count/3
       if(m.castShadow)shadow+=g.index.count/3
       bytes+=g.index.array.byteLength
       for(const a of Object.values(g.attributes))bytes+=a.array.byteLength
     })
     if(name==='star')assert.ok(shadow<=14076,'shadow casters '+shadow)
     assert.ok(draws>0&&draws<=calls&&triangles<=maxTriangles&&bytes<=maxBytes,
       JSON.stringify({name,draws,triangles,bytes}))
   }
 }finally{c.dispose()}
})
