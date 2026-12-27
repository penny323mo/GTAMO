// Frustum probes use the same eye + aim rays as landmark-eyes.mjs. No renderer,
// time source, hit box or texture replacement participates in occlusion.
import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {ArrayCamera,Box3,Frustum,FrustumArray,Group,Matrix4,Mesh,OrthographicCamera,PerspectiveCamera,Raycaster,Texture,
  Vector3,WebGLCoordinateSystem,WebGPUCoordinateSystem} from 'three'
import {createRomaSection} from '../src/roma/section.ts'
import {createWestDistrict} from '../src/roma/west-district.ts'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {landmarkEyes} from '../tools/roma/landmark-eyes.mjs'

const map=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(map),gradedRoads(map.roads))
const [,eye,target]=landmarkEyes.find(x=>x[0]==='arts-door')
const origin=new Vector3(...eye),look=new Vector3(...target)
const texture=new Texture();texture.userData.sharedSurface=true
const mat={color:texture,normal:texture,arm:texture}
const roma=createRomaSection(scenery.buildings,{road:mat,slab:mat,walk:mat},true)
const west=createWestDistrict(scenery.buildings),world=new Group()
world.add(roma,west)
const star=west.getObjectByName('west:star')
const part=name=>star.getObjectByName('west:star:'+name)
const kits=[roma.hangKei,roma.school]
const camera=new PerspectiveCamera(57,1060/636,.055,6200)
const frame=c=>new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse),c.coordinateSystem,c.reversedDepth)
function update(p=origin,at=look,n=0,w=0){
 camera.position.copy(p);camera.lookAt(at);camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
 world.updateMatrixWorld(true);west.update(camera.position,n,w);roma.update(camera.position,n,w)
 return frame(camera)
}
const meshes=()=>{
 const a=[]
 for(const root of kits)root.traverseVisible(m=>{if(m.isMesh)a.push(m)})
 return a
}
function measure(f,all=meshes()){
 let original=0,kept=0,hits=0
 for(const m of all){
   const count=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1)
   if(f.intersectsObject(m))original+=count
   if(m.intersectsFrustum(f)){kept+=count;hits++}
 }
 return {original,kept,hits}
}
after(()=>{roma.dispose();west.dispose();texture.dispose()})

for(const cs of [WebGLCoordinateSystem,WebGPUCoordinateSystem]){
 test('verified StarWorld frontage hides both Roma assemblies without changing LOD or shadows · '+cs,()=>{
  camera.coordinateSystem=cs
  for(const [night,wet] of [[0,0],[.69,.36],[1,1]]){
   const f=update(origin,look,night,wet),ms=meshes()
   const before=ms.map(m=>[m.visible,m.count,m.castShadow,m.frustumCulled])
   const {original,kept}=measure(f,ms)
   console.log(cs,'Roma',original,'→',kept)
   // The two canvas-only lettering meshes do not exist in the headless fixture.
   assert.equal(original,200702)
   assert.equal(kept,0)
   const sun=new OrthographicCamera(-190,190,190,-190,.01,600)
   sun.coordinateSystem=cs;sun.updateProjectionMatrix()
   sun.position.set(70,205,-30);sun.lookAt(70,0,0);sun.updateMatrixWorld(true)
   const shadow=measure(frame(sun),ms.filter(m=>m.castShadow))
   assert.ok(shadow.original>83000)
   assert.equal(shadow.kept,shadow.original)
   assert.deepEqual(ms.map(m=>[m.visible,m.count,m.castShadow,m.frustumCulled]),before)
  }
 })
}

const focus=new Vector3(65,12,0)
const noCut=f=>{
 const {original,kept}=measure(f)
 assert.ok(original>170000)
 assert.equal(kept,original)
}

test('a corner, a side view and the reverse return keep the same component meshes',()=>{
 const sides=[[-483.43,1.74,-292],[-483.43,1.74,-182],[-451,1.47,-225],[-490,111,-222],[282.8,2,19]]
 for(const v of sides){
  const f=update(new Vector3(...v),focus)
  noCut(f)
 }
 const atHome=update(new Vector3(18,1.67,-8),new Vector3(127,2,6))
 const close=measure(atHome)
 assert.ok(close.original>60000&&close.original===close.kept)
 assert.equal(measure(update()).kept,0)
 // A stale worker camera / different eye cannot inherit a player-side decision.
 const other=new PerspectiveCamera(57,1060/636,.055,6200)
 other.position.set(-435,1.67,-230);other.lookAt(focus);other.updateMatrixWorld(true)
 noCut(frame(other))
 camera.near=62;camera.updateProjectionMatrix()
 try{noCut(frame(camera))}
 finally{camera.near=.055;camera.updateProjectionMatrix()}
 assert.equal(measure(update()).kept,0)
})

test('unmounted, clipped, custom-shaded or non-opaque frontage cannot be used as cover',()=>{
 const f=update(),wall=part('silhouette:stone'),glass=part('silhouette:glass'),middle=part('elevation:stone')
 try{
  for(const [object,key,value] of [
   [star,'visible',false],[west,'visible',false],[middle.parent,'visible',false],
   [wall,'visible',false],[glass.material,'transparent',true],[glass.material,'opacity',.9],
   [wall.material,'wireframe',true],[wall.material,'alphaTest',.1],[wall.material,'alphaHash',true],
   [wall.material,'depthWrite',false],[wall.material,'colorWrite',false],
   [wall.material,'depthFunc',0],[wall.material,'stencilWrite',true],[wall.material,'alphaToCoverage',true],
   [glass.material,'clippingPlanes',[]],[middle.material,'displacementMap',texture],[wall.layers,'mask',2],[wall.geometry.drawRange,'count',9],
   [wall.material,'alphaMap',texture],[glass.material,'polygonOffsetUnits',1200],
   [wall.material,'onBeforeCompile',()=>{}],[wall,'intersectsFrustum',()=>false],
  ]){
   const before=object[key]
   try{object[key]=value;noCut(f)}
   finally{object[key]=before}
  }
  wall.position.z=5;wall.updateMatrixWorld(true);noCut(f)
  wall.position.z=0;wall.updateMatrixWorld(true)
  const parent=middle.parent
  parent.remove(middle);noCut(f);parent.add(middle)
  west.remove(star);noCut(f);west.add(star)
  world.remove(west);noCut(f);noCut(update());world.add(west)
  const near=update();assert.equal(measure(near).kept,0)
  west.update(new Vector3(-1100,0,-200),0,0)
  assert.equal(star.mid.visible,false);noCut(near)
  assert.equal(measure(update()).kept,0)
  const target=roma.school.getObjectByName('school-tile')
  const old=target.material.depthTest
  try{
   target.material.depthTest=false
   assert.ok(target.intersectsFrustum(f))
  }finally{target.material.depthTest=old}
 }finally{world.add(west);west.add(star);wall.position.z=0;world.updateMatrixWorld(true)}
})
function measuredBox(m){
 const b=new Box3(),matrix=new Matrix4()
 if(!m.isInstancedMesh)return b.setFromBufferAttribute(m.geometry.attributes.position)
 const local=new Box3().setFromBufferAttribute(m.geometry.attributes.position)
 for(let j=0;j<m.count;j++){
  m.getMatrixAt(j,matrix)
  b.union(local.clone().applyMatrix4(matrix))
 }
 return b
}

test('all omitted boxes lie behind real indexed triangles through both ends of the occluding facade',()=>{
 const walls=['silhouette:stone','silhouette:glass','elevation:stone'].map(part)
 const ray=new Raycaster(),point=new Vector3(),v=new Vector3(),cache=new Map()
 let casts=0,hidden=0,full=0,partial=0,exposed=0
 for(const z of [-301,-292,-287,-284,-282,-278,-267,-251.17,-212,-203,-197,-192,-187,-182,-171]){
  const p=new Vector3(-483.43,1.74,z),f=update(p,focus)
  const {original,kept}=measure(f)
  if(!kept)full++
  else if(kept<original)partial++
  else exposed++
  for(const group of [...kits,roma.sightline,roma.paint])group.traverseVisible(m=>{
   if(!m.isMesh||!f.intersectsObject(m)||m.intersectsFrustum(f))return
   hidden++
   if(!cache.has(m))cache.set(m,measuredBox(m))
   const {min,max}=cache.get(m)
   for(const x of [min.x,max.x])for(const z of [min.z,max.z])for(const y of [min.y,max.y]){
    point.set(x,y,z)
    ray.set(p,v.subVectors(point,p).normalize())
    ray.far=p.distanceTo(point)-1
    const hit=ray.intersectObjects(walls,false)[0]
    assert.ok(hit&&hit.distance>camera.near,'false positive '+[m.name,p.z,x,y,z])
    casts++
   }
  })
 }
 console.log('independent cover probes',casts,'hidden',hidden,'full',full,'partial',partial,'open',exposed)
 assert.ok(casts>3000&&full>=3&&partial>=3&&exposed>=3)
})

test('changed blocker geometry or target material, other-eye and invalid frusta fail open',()=>{
 const wall=part('silhouette:stone'),tile=roma.school.getObjectByName('school-tile')
 const f=update()
 assert.equal(measure(f).kept,0)
 const p=wall.geometry.attributes.position
 try{
   wall.geometry.setAttribute('position',p.clone())
   noCut(f)
 }finally{wall.geometry.setAttribute('position',p)}
 assert.equal(measure(f).kept,0)
 for(const [field,value] of [['depthTest',false],['depthFunc',1],['displacementMap',texture],
      ['polygonOffset',true],['stencilWrite',true],['onBeforeCompile',()=>{}]]){
   const old=tile.material[field]
   try{tile.material[field]=value;assert.equal(tile.intersectsFrustum(f),f.intersectsObject(tile),field)}
   finally{tile.material[field]=old}
 }
 const near=f.planes[5].constant
 try{f.planes[5].constant=Number.NaN;noCut(f)}
 finally{f.planes[5].constant=near}
 const originX=tile.position.x
 try{
   tile.position.x+=2;tile.updateMatrixWorld(true)
   assert.equal(tile.intersectsFrustum(f),f.intersectsObject(tile))
 }finally{tile.position.x=originX;tile.updateMatrixWorld(true)}
 assert.equal(measure(f).kept,0)
})

test('the section restores every local frustum hook and leaves external replacements alone',()=>{
 const local=createRomaSection(scenery.buildings,{road:mat,slab:mat,walk:mat},true)
 world.add(local)
 const old=[],obs=local.school.getObjectByName('school-tile')
 const external=()=>false
 try{
   for(const root of [local.school,local.sightline,local.hangKei,local.paint])root.traverse(m=>{
     if(!m.isMesh)return
     assert.notEqual(m.intersectsFrustum,Mesh.prototype.intersectsFrustum)
     old.push(m)
   })
   assert.ok(old.length>35)
   obs.intersectsFrustum=external
   local.update(origin,0,0)
 }finally{local.dispose();local.dispose()}
 for(const m of old)assert.equal(m.intersectsFrustum,m===obs?external:Mesh.prototype.intersectsFrustum,m.name)
 assert.equal(local.parent,null)
})

test('rays to box face centres hit actual wall triangles across different eye heights and camera turns',()=>{
 const walls=['silhouette:stone','silhouette:glass','elevation:stone'].map(part)
 const ray=new Raycaster(),target=new Vector3(),direction=new Vector3(),seen=new Map()
 let tested=0,miss=0,visible=0
 for(const p of [new Vector3(-483.43,1.34,-251.17),new Vector3(-483.43,2.7,-251.17),
      new Vector3(-503,3.6,-242),new Vector3(-453.12,2.22,-219.4),new Vector3(-562,8,-256)]){
  for(const angle of [-.29,0,.27]){
   const at=focus.clone().sub(p).applyAxisAngle(new Vector3(0,1,0),angle).add(p)
   const f=update(p,at)
   for(const m of meshes()){
    if(!f.intersectsObject(m))continue
    if(m.intersectsFrustum(f)){visible++;continue}
    if(!seen.has(m))seen.set(m,measuredBox(m))
    const b=seen.get(m)
    for(const axis of ['x','y','z'])for(const pos of [b.min[axis],b.max[axis]]){
      b.getCenter(target)[axis]=pos
      ray.set(p,direction.subVectors(target,p).normalize())
      ray.far=p.distanceTo(target)-1
      const hit=ray.intersectObjects(walls,false)[0]
      if(!hit||hit.distance<=camera.near)miss++
      tested++
    }
   }
  }
 }
 console.log('Interior probes',tested,'hits',tested-miss,'visible',visible)
 assert.ok(tested>1000&&visible>0)
 assert.equal(miss,0)
})

test('portrait, landscape and asymmetric perspective views keep the adjacent street visible',()=>{
 const aspect=camera.aspect,cs=camera.coordinateSystem
 try{
  for(const system of [WebGLCoordinateSystem,WebGPUCoordinateSystem])for(const [width,height] of [[390,844],[844,390]]){
   camera.coordinateSystem=system
   camera.setViewOffset(width,height,width*.03,height*.01,width*.95,height*.96)
   assert.deepEqual(measure(update(origin,focus)),{original:200702,kept:0,hits:0})
   noCut(update(new Vector3(-483.43,1.74,-292),focus))
   const f=update(origin,focus)
   const reverse=new Matrix4().makePerspective(-.05,.05,.05,-.05,camera.near,camera.far,system,true)
   const reverseFrustum=new Frustum().setFromProjectionMatrix(reverse.multiply(camera.matrixWorldInverse),system,true)
   assert.deepEqual(measure(reverseFrustum),measure(f))
   const side=camera.clone()
   side.position.z=-292;side.lookAt(focus);side.updateMatrixWorld(true)
   noCut(new FrustumArray().setFromArrayCamera(new ArrayCamera([camera,side])))
  }
 }finally{camera.clearViewOffset();camera.aspect=aspect;camera.coordinateSystem=cs;update()}
})

test('replacing an instance attribute at the same revision invalidates the covered extent',()=>{
 const f=update(),m=roma.hangKei.getObjectByName('hang-kei-enamel')
 assert.ok(m?.isInstancedMesh&&f.intersectsObject(m)&&!m.intersectsFrustum(f))
 const original=m.instanceMatrix
 const copy=original.clone()
 while(copy.version<original.version)copy.needsUpdate=true
 assert.equal(copy.version,original.version)
 try{
  m.instanceMatrix=copy
  const first=new Matrix4();m.getMatrixAt(0,first)
  m.setMatrixAt(0,new Matrix4().makeTranslation(-462,2,-198))
  assert.ok(m.intersectsFrustum(f))
  m.setMatrixAt(0,first);copy.needsUpdate=true
  assert.equal(m.intersectsFrustum(f),false)
 }finally{m.instanceMatrix=original}
 assert.equal(m.intersectsFrustum(f),false)
})

test('the four target groups skip distant submissions only while covered, then recover on the open approach',()=>{
 const current=()=>{
  const list=[]
  for(const group of [...kits,roma.sightline,roma.paint])group.traverseVisible(m=>{if(m.isMesh)list.push(m)})
  return list
 }
 const saved=camera.coordinateSystem
 try{
  for(const system of [WebGLCoordinateSystem,WebGPUCoordinateSystem]){
   camera.coordinateSystem=system
   const first=measure(update(origin,look,.69,.36),current())
   assert.ok(first.original>320000&&first.original-first.kept>325000)
   const side=measure(update(new Vector3(-451,1.47,-225),focus,.69,.36),current())
   assert.ok(side.original>320000&&side.original===side.kept)
   const second=measure(update(origin,look,.69,.36),current())
   assert.deepEqual(second,first)
   console.log('Main-view target triangles',system,first.original,'→',first.kept,'door approach',side.kept)
  }
 }finally{camera.coordinateSystem=saved;update()}
})
