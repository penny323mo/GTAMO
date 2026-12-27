import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Vector3} from 'three'
import {createSightline} from '../src/roma/sightline.ts'
import {edges,locate} from '../src/roma/sightline-kit.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const find=id=>city.buildings.find(b=>b.id===id)
const sides=[
  {name:'tong-nam-ah',podium:328757047,home:328757044,avenue:2,street:1,reverse:true},
  {name:'kin-heng-long',podium:328757027,home:192179954,avenue:5,street:6,reverse:false},
]
function build(side){
  const source=[find(side.podium),find(side.home)],before=JSON.stringify(source)
  const g=createSightline([...source,...source],true)
  assert.equal(JSON.stringify(source),before)
  g.update(new Vector3(0,1.6,0),0,0);g.updateMatrixWorld(true)
  const group=g.getObjectByName('roma:'+side.name)
  function scan(face,metres,y) {
    const f=edges(source[0].points)[side[face]]
    const [x,z]=locate(f,(face==='avenue')===side.reverse?f.l-metres:metres,2)
    return new Raycaster(new Vector3(x,y,z),new Vector3(f.v,0,-f.u),.001,4)
      .intersectObject(group,true).filter(h=>h.object.parent.visible)
  }
  return {g,group,scan}
}

test('the two opposite podiums have different apertures, stepped canopies and solid stained spandrels',()=>{
  const a=build(sides[0]),b=build(sides[1])
  const glass=h=>h.some(r=>r.object.material.name.includes('-window-'))
  try{
    for(const face of ['avenue','street']){
      assert.ok(glass(a.scan(face,1.4,11.55)),'south corner has an operable third-storey window')
      assert.ok(!glass(b.scan(face,1.4,11.55)),'north corner is a blind recess, not a window')
      assert.ok(glass(b.scan(face,7.6,11.55)),'glazing follows the blind return')
      assert.ok(!glass(b.scan(face,2.1,5.1)),'weathered north breast under the clerestory')
      assert.ok(glass(b.scan(face,2.1,7.25)),'north clerestory')
    }
    const depth=(s,x,y)=>2-s.scan('avenue',x,y)[0].distance
    assert.ok(depth(a,7.3,3.75)>.79,'separate canopy at second dark storefront')
    assert.ok(depth(a,7.3,3.75)-depth(a,7.3,2)>.75)
    assert.ok(Math.abs(depth(a,2.5,2)-depth(a,7.3,2))<.41)
    assert.ok(depth(b,2.1,5.1)-depth(b,2.1,7.25)>.09)
  }finally{a.g.dispose();b.g.dispose()}
})

for(const side of sides)test(side.name+' has non-axial returns, projecting fittings and a clear carriageway',()=>{
  const {g,group,scan}=build(side)
  try{
    const bounds=new Box3().setFromObject(group)
    assert.ok(Math.abs(bounds.max.y-55.1)<.01)
    assert.equal(g.colliders.length,find(side.podium).points.length)
    const f=edges(find(side.podium).points)[side.avenue]
    let sloping=0,details=0
    group.traverse(o=>{
      if(!o.isMesh||o.isInstancedMesh)return
      const n=o.geometry.attributes.normal
      for(let i=0;i<n.count;i++){
        const cosine=Math.abs(n.getX(i)*f.u+n.getZ(i)*f.v)
        if(cosine>.29&&cosine<.94&&Math.abs(n.getY(i))<.01)sloping++
      }
      if(o.geometry.attributes.color)details+=n.count
    })
    assert.ok(sloping>150,'folded bay returns survive batching')
    assert.ok(details>3500,'merged finish and geometry have vertex colours')
    const depths=[]
    for(let i=1;i<99;i++)depths.push(2-scan('avenue',i*.25,15.15)[0].distance)
    assert.ok(Math.max(...depths)>.61&&Math.min(...depths)<.14)
    for(const z of [-3,0,3])assert.equal(new Raycaster(new Vector3(5,1.6,z),new Vector3(-1,0,0),.01,112).intersectObject(group,true).length,0)
    g.update(new Vector3(225,1.6,-3),1,1)
    assert.equal(group.getObjectByName(group.name+':detail').visible,false)
    assert.ok(scan('avenue',2.1,7.25).length)
    g.update(new Vector3(2,1.6,-3),0,0)
    assert.equal(group.getObjectByName(group.name+':detail').visible,true)
  }finally{g.dispose();g.dispose()}
})

test('only the mapped corners get the treatment, even with reversed ring order and unrelated footprints',()=>{
  for(const {name,podium,home} of sides){
    const models=[find(podium),find(home)]
    const reversed=createSightline(models.map(b=>({...b,points:b.points.toReversed()})),true)
    const shifted=createSightline(models.map(b=>({...b,points:b.points.map(([x,z])=>[x-9,z+5])})),true)
    try{
      assert.ok(reversed.getObjectByName('roma:'+name+':returns'))
      assert.equal(shifted.getObjectByName('roma:'+name+':returns'),undefined)
      assert.equal(shifted.colliders.length,find(podium).points.length)
      assert.equal(reversed.colliders.length,shifted.colliders.length)
    }finally{reversed.dispose();shifted.dispose()}
  }
})

test('all merged surface normals have unit length, retain weather response and stay within the static buffer budget',()=>{
  const g=createSightline(sides.flatMap(s=>[find(s.podium),find(s.home)]),true)
  try{
    let bytes=0,triangles=0
    const surfaces=[]
    g.traverse(o=>{
      if(!o.isMesh||!o.geometry.attributes.color)return
      const {attributes,index}=o.geometry,n=attributes.normal
      assert.ok(o.receiveShadow&&o.material.vertexColors)
      assert.equal(attributes.uv1,undefined)
      for(let i=0;i<n.count;i++){
        const len=Math.hypot(n.getX(i),n.getY(i),n.getZ(i))
        assert.ok(Math.abs(1-len)<.01)
      }
      bytes+=index.array.byteLength
      for(const a of Object.values(attributes))bytes+=a.array.byteLength
      triangles+=index.count/3;surfaces.push(o)
    })
    assert.equal(surfaces.length,6)
    assert.ok(bytes<4_000_000&&triangles<80_000)
    g.update(new Vector3(7,1,0),0,0)
    const dry=surfaces.map(o=>o.material.roughness)
    g.update(new Vector3(7,1,0),1,1)
    assert.ok(surfaces.every((o,i)=>o.material.roughness<dry[i]))
  }finally{g.dispose()}
})
