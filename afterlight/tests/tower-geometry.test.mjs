import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Mesh,Raycaster,Vector3} from 'three'
import {createMacauTower} from '../src/roma/macau-tower.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const x=-1900.23,z=366.24,aux=[848977875,848977878,848977879,848977880]
const geo=JSON.parse(readFileSync('public/GEODATA.txt','utf8').split('--- ODbL supplement / JSON ---\n')[1])
const on=(object)=>{
  const a=[]
  object.traverseVisible(m=>{if(m instanceof Mesh)a.push(m)})
  return a
}
function get(t){
  const tower=createMacauTower(scenery)
  t.after(()=>tower.dispose());tower.update(new Vector3(x+34,2,z),.9,0)
  tower.updateMatrixWorld(true)
  return tower
}
test('all four auxiliary lots validate the location without becoming part of the shaft',t=>{
  for(const id of aux){
    const buildings=scenery.buildings.map(b=>b.id===id?{...b,points:b.points.map(([x,z])=>[x+1,z])}:b)
    const o=createMacauTower({...scenery,buildings})
    assert.equal(o.children.length,0);assert.equal(o.colliders.length,0)
    o.update(new Vector3(),1,1);o.dispose()
  }
  assert.ok(get(t).children.length)
})
test('taper, deck and antenna are different cross sections with clear air around them',t=>{
  const o=get(t),meshes=on(o)
  const range=(deg,y)=>{
    const a=deg*Math.PI/180,d=new Vector3(Math.cos(a),0,Math.sin(a))
    const origin=new Vector3(x,y,z).addScaledVector(d,55)
    return 55-new Raycaster(origin,d.negate(),0,110).intersectObjects(meshes,false)[0]?.distance
  }
  for(const [y,low,high] of [[3,7.80,8.4],[104,6.99,7.45],[180,6.42,6.9],[223,16.55,17.8],[231,18,19.3],[232.92,22.25,22.94],[248,4.8,6.9]]){
    const radius=range(15,y)
    assert.ok(radius>low&&radius<high,[y,radius].join(' / '))
  }
  assert.ok(range(15,331)<1.6)
  assert.ok(Number.isNaN(range(15,338.02)))
  assert.ok(new Raycaster(new Vector3(x+3.6,303,z),new Vector3(0,1,0),0,37).intersectObjects(meshes,false).length===0)
})
test('foundation follows all mapped feet, leaves gaps and keeps the closest roadway free',t=>{
  const o=get(t),meshes=on(o)
  function covers(x,z){
    return o.colliders.some(b=>{
      const c=Math.cos(b.yaw),s=Math.sin(b.yaw),dx=x-b.x,dz=z-b.z
      return Math.abs(dx*c-dz*s)<b.width/2&&Math.abs(dx*s+dz*c)<b.depth/2
    })
  }
  assert.ok(covers(x,z))
  for(const id of [848977869,848977870,848977871,848977872,848977873,848977874,848977876,848977877]){
    const [a,b]=geo.ways[id].points.sort((p,q)=>Math.hypot(q[0]-x,q[1]-z)-Math.hypot(p[0]-x,p[1]-z))
    const u=(a[0]+b[0])/2,v=(a[1]+b[1])/2
    const dir=new Vector3(u-x,0,v-z).normalize()
    const test=new Vector3(u,.15,v).addScaledVector(dir,-.7)
    assert.ok(covers(test.x,test.z),id+' collider')
    assert.ok(new Raycaster(test,new Vector3(0,1,0),0,25).intersectObjects(meshes,false).length,id+' structure')
    const gap=new Vector3(x,0,z).addScaledVector(dir.applyAxisAngle(new Vector3(0,1,0),.39),15)
    assert.ok(!covers(gap.x,gap.z),'plugged foot gap '+id)
  }
  let probes=0
  for(const road of city.roads)for(let i=1;i<road.points.length;i++){
    const [a,b]=road.points[i-1],[c,d]=road.points[i],den=(c-a)**2+(d-b)**2
    if(den===0)continue
    const u=Math.max(0,Math.min(1,((x-a)*(c-a)+(z-b)*(d-b))/den))
    const xx=a+(c-a)*u,zz=b+(d-b)*u,r=Math.hypot(xx-x,zz-z)
    if(r>90)continue
    probes++
    for(const box of o.colliders)assert.ok(Math.hypot(box.x-xx,box.z-zz)>road.width/2+Math.hypot(box.width,box.depth)/2,road.id+' encroachment')
  }
  assert.ok(probes>5)
})
test('budget, non-degenerate triangles, rain, lighting and disposal at every scale',t=>{
  const o=get(t),all=on(o),resources=new Set(),a=new Vector3(),b=a.clone(),c=a.clone()
  for(const m of all){
    const {geometry:g,material:mat}=m
    assert.equal(mat.depthTest,true);assert.equal(mat.depthWrite,true)
    resources.add(g);resources.add(mat)
    const p=g.getAttribute('position'),ix=g.index
    assert.ok([...g.getAttribute('normal').array].every(Number.isFinite))
    for(let i=0;i<ix.count;i+=3){
      a.fromBufferAttribute(p,ix.getX(i));b.fromBufferAttribute(p,ix.getX(i+1));c.fromBufferAttribute(p,ix.getX(i+2))
      assert.ok(b.sub(a).cross(c.sub(a)).lengthSq()>1e-13,'flat triangle in '+m.name)
    }
  }
  const glass=all.find(m=>m.material.roughness<.32&&m.material.isMeshStandardMaterial)
  assert.ok(glass)
  const dry=glass.material.roughness
  o.update(new Vector3(x+25,1,z),1,1)
  assert.ok(glass.material.roughness<dry)
  let refs=0
  for(const v of resources)v.addEventListener('dispose',()=>refs++)
  for(const [d,draws,tris] of [[2000,3,12000],[425,4,38000],[43,5,46000],[2000,3,12000]]){
    o.update(new Vector3(x+d,2,z),.94,.6)
    const current=on(o),n=current.reduce((a,b)=>a+b.geometry.index.count/3,0)
    assert.ok(current.length<=draws&&n<tris&&n>2000,[d,current.length,n].join(' / '))
    assert.ok(current.every(m=>all.includes(m)))
  }
  o.dispose();o.dispose()
  assert.equal(refs,resources.size);assert.equal(o.children.length,0)
})
