import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {createEp6} from '../src/roma/ep6.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const site=data.buildings.find(b=>b.id===544119837)
const adjacent=data.buildings.find(b=>b.id===544119838)
const meshes=g=>{const m=[];g.traverseVisible(a=>{if(a.isMesh)m.push(a)});return m}
function build(t){
  const g=createEp6([site,adjacent]);t.after(()=>g.dispose())
  g.update(new Vector3(-1009,1.7,-248),0,0);g.updateMatrixWorld(true);return g
}
test('the named industrial building, once, leaves adjacent unmapped uses alone',t=>{
  const g=build(t)
  assert.deepEqual([...g.claimed],[544119837]);assert.ok(g.colliders.length)
  const moved=site.points.map(([x,z],j)=>[x+(j===3?.012:0),z])
  for(const patch of [{height:8.9},{heightSource:'unknown'},{points:moved},{kind:'yes'},{zh:''},{base:3.1},{id:544119838}]){
    const b=createEp6([site,{...site,...patch}].filter(r=>r.id!==544119837||!('id' in patch)))
    assert.equal(b.claimed.size,0);assert.equal(b.colliders.length,0);assert.equal(meshes(b).length,0)
    b.dispose()
  }
})
test('roof vents, recessed clerestories, stone joints and climbing green screens have real depth',t=>{
  const g=build(t),all=meshes(g)
  assert.ok(all.length<=6)
  let top=-Infinity,low=Infinity,triangles=0,outside=0,degenerate=0
  const v=new Vector3(),a=new Vector3(),b=new Vector3(),c=new Vector3()
  for(const mesh of all){
    const {index,attributes:{position:p,normal:n}}=mesh.geometry
    assert.ok(p.count>0&&n.count===p.count)
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld)
      top=Math.max(top,v.y);low=Math.min(low,v.y)
      for(let j=0;j<site.points.length;j++){
        const [x,z]=site.points[j],[xx,zz]=site.points[(j+1)%4]
        if((v.z-z)*(xx-x)-(v.x-x)*(zz-z)<-.005)outside++
      }
    }
    for(let i=0;i<index.count;i+=3){
      const pt=(r,j)=>r.fromBufferAttribute(p,index.getX(i+j))
      pt(a,0);pt(b,1);pt(c,2)
      if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-14)degenerate++
      triangles++
    }
  }
  t.diagnostic(JSON.stringify({top,low,triangles,outside,degenerate}))
  assert.ok(Math.abs(top-8.8)<.002&&low<.05)
  assert.ok(triangles>700&&triangles<16000)
  assert.equal(outside,0);assert.equal(degenerate,0)
  const above=(x,z)=>new Raycaster(new Vector3(x,14,z),new Vector3(0,-1,0)).intersectObjects(all,false)[0]?.point.y
  const rooftop=new Set()
  for(let i=0;i<18;i++)for(let j=0;j<12;j++)rooftop.add(Math.round(10*above(i-1019.5,j-260.5)))
  assert.ok(rooftop.size>=3)
  const south=(x,h)=>new Raycaster(new Vector3(x,h,-243),new Vector3(0,0,-1)).intersectObjects(all,false)[0]?.point.z
  let recessed=0
  for(let x=-1019;x<-1002;x+=.16)if(south(x,5.4)-south(x,4.1)>.075)recessed++
  assert.ok(recessed>9,'paired high windows need a reveal')
})

test('separate stone, glass and grille finishes respond to distance, sky and rain and release once',t=>{
  const g=build(t),near=new Vector3(-1008,1.7,-240),far=new Vector3(40,4,-110)
  const all=meshes(g),disposed=new Set()
  const dry=all.map(m=>m.material.roughness),bright=all.map(m=>m.material.envMapIntensity)
  assert.ok(all.length>=4)
  for(const m of all)for(const asset of [m.geometry,m.material])
    asset.addEventListener('dispose',()=>{assert.ok(!disposed.has(asset));disposed.add(asset)})
  g.update(near,1,1)
  for(const [i,m] of all.entries()){
    assert.ok(m.material.roughness<dry[i])
    assert.ok(m.material.envMapIntensity<bright[i])
  }
  g.update(far,1,1)
  assert.ok(meshes(g).length<all.length&&meshes(g).length>=1)
  g.update(near,0,0)
  assert.ok(meshes(g).length===all.length)
  assert.deepEqual(all.map(m=>m.material.roughness),dry)
  g.dispose();g.dispose()
  assert.equal(disposed.size,all.length*2)
  assert.equal(g.children.length+g.colliders.length,0)
})
