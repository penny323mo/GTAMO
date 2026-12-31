import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Vector3,Raycaster,LinearMipmapLinearFilter,NoColorSpace} from 'three'
import {createSchool} from '../src/roma/school.ts'
import {Face} from '../src/roma/hang-kei-kit.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const building=city.buildings.find(b=>b.id===192179930)

test('Kao Yip ceramic finish distinguishes low gloss mortar from glaze and releases its own maps',()=>{
 const kit=createSchool([building])
 try{
  const m=kit.getObjectByName('school-tile').material
  const rough=m.roughnessMap
  assert.ok(rough?.isDataTexture,'missing independent ceramic roughness')
  assert.notEqual(rough,m.map);assert.notEqual(rough,m.normalMap)
  assert.equal(rough.colorSpace,NoColorSpace)
  assert.equal(rough.generateMipmaps,true)
  assert.equal(rough.minFilter,LinearMipmapLinearFilter)
  const {width:w,height:h,data}=rough.image
  assert.equal(w,m.map.image.width);assert.equal(h,m.map.image.height)
  const tile=w/24,glaze=[],mortar=[],albedo=[]
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const p=(j*w+i)*4
   if(i%tile===0||j%tile===0)mortar.push(data[p+1])
   if(i%tile===tile/2&&j%tile===tile/2){glaze.push(data[p+1]);albedo.push(m.map.image.data[p])}
  }
  const mean=a=>a.reduce((n,x)=>n+x,0)/a.length
  assert.ok(mean(mortar)-mean(glaze)>30,'matte grout, reflective pieces')
  assert.ok(Math.max(...glaze)-Math.min(...glaze)>20,'vary the kiln finish')
  const sigma=Math.sqrt(mean(albedo.map(n=>(n-mean(albedo))**2)))
  assert.ok(sigma>3&&sigma<13,'avoid high-contrast checkerboard or flat tint')
  let disposed=0;rough.addEventListener('dispose',()=>disposed++)
  kit.dispose();kit.dispose()
  assert.equal(disposed,1)
 }finally{kit.dispose()}
})

function study(){
 const kit=createSchool([building])
 kit.update(new Vector3(16,1.7,-2),0,0);kit.updateMatrixWorld(true)
 const [, , ,sw,nw,ne]=building.points
 const street=new Face(kit,ne,nw),west=new Face(kit,nw,sw)
 const solid=kit.children.filter(m=>!m.material.transparent)
 function depth(f,u,y){
   const eye=new Vector3(...f.point(u,y,2))
   const hit=new Raycaster(eye,new Vector3(f.s,0,-f.c),0,5).intersectObjects(solid)[0]
   assert.ok(hit,'expected closed surface at '+[u,y])
   return 2-hit.distance
 }
 return {street,west,depth,kit}
}

test('all eight street and side windows have a bevel, a solid reveal and independent glass depth',()=>{
 const {street,west,depth,kit}=study()
 try{
   for(let i=0;i<4;i++){
     for(const [f,from,y,rim,minDepth] of [[street,street.length-6.313+.25,8.12,.055,.205],
        [west,west.length-5.017,8.11,.684,.249]]){
       const h=y+i*4.125
       const nose=depth(f,from-.053,h),pane=depth(f,from+.246,h)
       assert.ok(nose>rim,'exposed frame lip '+[i,nose,rim])
       assert.ok(nose-pane>minDepth,'recess '+[i,nose,pane])
     }
   }
   const trim=kit.getObjectByName('school-trim').geometry.attributes
   let cuts=0
   for(let i=0;i<trim.position.count;i++){
     const x=trim.position.getX(i),z=trim.position.getZ(i)
     const ny=Math.abs(trim.normal.getY(i))
     if(x<18&&z<22&&trim.position.getY(i)>6&&ny>.2&&ny<.95)cuts++
   }
   assert.ok(cuts>=8*8,'raking light on sloped heads and sills')
 }finally{kit.dispose()}
})

test('a recessed toe, jointed stone course and water-shedding cap leave the pavement and old colliders intact',()=>{
 const {kit,west,depth}=study()
 try{
  assert.equal(kit.colliders.length,50)
  const record=JSON.stringify(kit.colliders)
  assert.equal(createHash('sha256').update(record).digest('hex'),'b0e4d07a24b35cafd3ab2895c013b06398fb95fe090cf4c72b5e7bf06f505f07')
  for(const u of [1.82,4.33,7.13,10.91]){
   const toe=depth(west,u,.137),slab=depth(west,u,.221),slope=depth(west,u,.296),face=depth(west,u,.388)
   assert.ok(slab-toe>.018&&slab>.04&&slab<.065,'plinth relief '+[u,toe,slab])
   assert.ok(slope<slab&&slope>face+.01,'physical weathering slope '+[u,face,slope,slab])
   assert.ok(Math.abs(face)<.001)
  }
 }finally{kit.dispose()}
})

test('street-facing pupil windows are inset behind shaped heads and reveal-shadowed, pitched aluminium',()=>{
 const {kit,street,depth}=study()
 try{
  const orange=street.length-8.86,finish=127.32-44.42
  const bay=(orange-finish)/3,left=finish+bay*.121
  const glass=depth(street,left+.218,2.065)
  const jamb=depth(street,left-.052,2.065)
  const sill=depth(street,left+.217,1.776)
  assert.ok(jamb>.04&&jamb-glass>.198,'stone return and glass depth '+[jamb,glass])
  assert.ok(sill>.085,'projected underside of the drip '+sill)
  const blades=kit.getObjectByName('school-metal')
  assert.equal(blades.castShadow,true)
  assert.equal(blades.receiveShadow,true)
  const wall=kit.getObjectByName('school-tile').geometry.attributes
  const zone=[]
  for(let i=0;i<wall.position.count;i++){
    const p=wall.position
    if(p.getX(i)<11.42&&p.getZ(i)>6.8&&p.getZ(i)<16.8&&p.getY(i)<5.2)
     zone.push([p.getY(i),wall.color.getX(i)])
  }
  const distinct=new Set(zone.map(x=>x[0]))
  assert.ok(distinct.size>=5,'wall glazing needs gradual ground-to-sky falloff')
  const col=zone.map(v=>v[1])
  assert.ok(Math.max(...col)-Math.min(...col)>.15,'wall lower bounce and splash depth')
 }finally{kit.dispose()}
})

test('clear street glass is separated from backing to retain interior parallax along the pavement',()=>{
 const {kit,street}=study()
 try{
   const left=127.32-44.42,bay=(street.length-8.86-left)/3
   for(const u of [left+bay*.309,left+bay*.561,left+bay*.672]){
     const cast=new Raycaster(new Vector3(...street.point(u,2.081,2)),new Vector3(street.s,0,-street.c),0,5)
     const first=cast.intersectObject(kit.getObjectByName('school-clear'))[0]
     const back=cast.intersectObject(kit.getObjectByName('school-pane'))[0]
     assert.ok(first&&back,'both the window glass and its backing are present')
     const recess=back.distance-first.distance
     assert.ok(recess>.18&&recess<.49,'interior depth '+recess)
   }
 }finally{kit.dispose()}
})
test('the end wall shows its joints and weather in the game, and stays as it was elsewhere',()=>{
 const count=worn=>{const kit=createSchool([building],worn);let n=0;kit.traverse(m=>{if(m.isMesh)n+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.isInstancedMesh?m.count:1)});kit.dispose();return n}
 const extra=count(true)-count(false);assert.ok(extra>=18&&extra<400,'extra triangles '+extra)
})
test('weather and notices lie on the school wall in one sheet, clear of the corner windows',async()=>{
 const {schoolWall}=await import('../src/roma/school-wall.ts'),grad={addColorStop(){}},words=[]
 const ctx=new Proxy({createLinearGradient:()=>grad,fillText:t=>words.push(t)},{get:(o,k)=>o[k]??(()=>{}),set:()=>true}),doc=globalThis.document
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 try{const m=schoolWall((u,y,d)=>[11-d,y,6+u],10.9,24),p=m.geometry.attributes.position
  assert.equal(m.geometry.index.count,6);assert.equal(m.material.depthWrite,false)
  for(let i=0;i<4;i++){assert.ok(p.getX(i)<11&&p.getX(i)>10.95);assert.ok(p.getZ(i)<=16.91&&p.getY(i)>=.19)}
  assert.ok(words.includes('學生作品')&&words.length>=4)
 }finally{if(doc)globalThis.document=doc;else delete globalThis.document}
})
