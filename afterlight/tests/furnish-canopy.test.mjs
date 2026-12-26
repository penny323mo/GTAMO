import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3,Matrix4} from 'three'
import {treeModel,sprayTexture} from '../src/roma/furnish-trees.ts'
import {createFurnishings} from '../src/roma/furnish.ts'

test('mature crowns retain a dense layered silhouette without any of the two near tiers',()=>{
  const map=sprayTexture(),{data,width,height}=map.image
  const mat=new MeshBasicMaterial({side:DoubleSide}),ray=new Raycaster(new Vector3(),new Vector3(0,0,-1))
  const samples=[]
  for(let i=0;i<3;i++){
    const tree=treeModel(i,false),mesh=new Mesh(tree.inner,mat)
    let area=0,core=0,total=0
    for(let x=-6.95;x<7;x+=.1)for(let y=2.55;y<10;y+=.1){
      ray.ray.origin.set(x,y,12)
      const hit=ray.intersectObject(mesh,false).some(({uv})=>{
        const u=Math.floor(uv.x*width),v=Math.floor(uv.y*height)
        return data[(v*width+u)*4+1]/255>=.396
      })
      if(hit)area+=.01
      if(Math.abs(x)<2&&y>4.6&&y<6.5){total++;if(hit)core++}
    }
    samples.push({i,area:+area.toFixed(2),cover:+(core/total).toFixed(3)})
    for(const g of Object.values(tree))g.dispose()
  }
  mat.dispose();map.dispose()
  console.log({matureFar:samples})
  assert.ok(samples.every(s=>s.area>=20&&s.cover>=.9),JSON.stringify(samples))
})

test('all foliage tiers clear the 2.55 m chase camera even at the smallest installed tree',()=>{
  const buildings=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings
  const g=createFurnishings(buildings),m=new Matrix4(),point=new Vector3(),checked=new Set()
  let min=Infinity
  for(const z of [-9,5])for(let x=5;x<139;x+=6){
    g.update(point.set(x,1.65,z),0,0)
    for(const o of g.children.filter(o=>o.visible&&o.name.includes('foliage:'))){
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,m)
        const key=o.name+'@'+m.elements[12]
        if(checked.has(key))continue
        checked.add(key)
        min=Math.min(min,o.geometry.boundingBox.clone().applyMatrix4(m).min.y)
      }
    }
  }
  g.dispose()
  assert.ok(checked.size>50&&min>2.55,JSON.stringify({tiers:checked.size,min}))
})

function longBoughs(geo){
  const parents=Array.from({length:geo.attributes.position.count},(_,i)=>i)
  function root(i){while(parents[i]!==i)i=parents[i];return i}
  const idx=geo.index.array
  for(let j=0;j<idx.length;j+=3){
    const a=root(idx[j])
    parents[root(idx[j+1])]=a
    parents[root(idx[j+2])]=a
  }
  const size=new Map()
  for(let i=0;i<parents.length;i++)size.set(root(i),(size.get(root(i))??0)+1)
  return [...size.values()].filter(n=>n>=5*6).length
}

test('five or more broad limbs are smoothly swept beyond the main stem',()=>{
  for(let i=0;i<3;i++){
    const tree=treeModel(i,false)
    const limbsAndStem=longBoughs(tree.trunk)
    for(const g of Object.values(tree))g.dispose()
    assert.ok(limbsAndStem>=6,'tree '+i+' has only '+limbsAndStem+' continuous stem or limb sections')
  }
})

test('per-leaf normals follow the occupancy mask, use real angles and release exactly once',()=>{
  const buildings=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url)))).buildings
  const group=createFurnishings(buildings)
  try{
    const spray=group.getObjectByName('roma:foliage:inner:2').material
    const {normalMap,alphaMap,aoMap}=spray
    assert.ok(normalMap?.isDataTexture&&alphaMap?.isDataTexture&&aoMap?.isDataTexture)
    assert.equal(group.getObjectByName('roma:foliage:middle:0').material.normalMap,normalMap)
    const a=alphaMap.image.data,n=normalMap.image.data,h=aoMap.image.data
    assert.equal(n.length,a.length);assert.equal(h.length,a.length)
    let changed=0,covered=0
    for(let i=0;i<n.length;i+=4){
      assert.equal(n[i+3],a[i+3]);assert.equal(h[i+3],a[i+3])
      if(a[i+3]<=200)continue
      const x=n[i]-128,y=n[i+1]-128,z=n[i+2]-128
      assert.ok(Math.abs(Math.hypot(x,y,z)-127)<1)
      if(Math.abs(x)+Math.abs(y)>65)changed++
      covered++
    }
    assert.ok(covered>0&&changed>covered*.35)
    let released=0
    for(const tex of [normalMap,alphaMap,aoMap])tex.addEventListener('dispose',()=>released++)
    group.dispose();group.dispose()
    assert.equal(released,3)
  }finally{group.dispose()}
})
