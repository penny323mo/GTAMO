import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {readFile} from 'node:fs/promises'
import {Texture,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '../src/actors/lead.ts'
import {baseLook} from '../src/actors/appearance.ts'

async function figure(surface){
 const loader=new GLTFLoader()
 loader.register(()=>({name:'geometryTest',loadTexture:()=>Promise.resolve(new Texture())}))
 const load=async name=>{
  const b=await readFile(new URL('../public/assets/'+name+'.glb',import.meta.url))
  return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 }
 const [man,cuts]=await Promise.all([load('long'),load('cuts')])
 return fitLead(man.scene,cuts.scenes,baseLook,surface)
}

test('natural study uses actual lit skin, preserves features and eliminates the duplicate contour pass',async()=>{
 const hero=await figure('natural'),classic=await figure('ink')
 try{
  const outlines=lead=>{
   let n=0;lead.root.traverse(o=>{if(o.name.startsWith('Contour-'))n++});return n
  }
  assert.ok(outlines(classic)>=7)
  assert.equal(outlines(hero),0)
  for(const skin of [0,2,4]){
   const look={...baseLook,eyes:2,mouth:1,build:-33,skin,hair:2,height:167}
   hero.dress(look);classic.dress(look)
   assert.deepEqual(hero.look,classic.look)
   assert.equal(hero.visibleCuts,1)
   for(const part of ['BodySkin','Skin','Ears','Nape','Iris','Sclera']){
    const o=hero.root.getObjectByName(part)
    assert.ok(o.material.isMeshStandardMaterial,part)
    assert.equal(o.material.emissive.getHex(),0)
    assert.ok(o.material.toneMapped)
    assert.equal(o.receiveShadow,true)
   }
   for(const lead of [hero,classic]){
    lead.pose({action:'run',time:.25+skin,speed:4.8});lead.root.updateMatrixWorld(true)
   }
   for(const key of ['pelvis','head','foot.L','hand.R']){
    const p=lead=>lead.joints[key].getWorldPosition(new Vector3())
    assert.ok(p(hero).distanceTo(p(classic))<.00001,key)
   }
  }
 }finally{hero.dispose();classic.dispose()}
})

async function studio(name){
 const loader=new GLTFLoader()
 loader.register(()=>({name:'geometryTest',loadTexture:()=>Promise.resolve(new Texture())}))
 const b=await readFile(new URL('../public/assets/'+name+'.glb',import.meta.url))
 return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
}
for(const kind of ['tee','casual'])test(kind+' replaces the visible figure with real skin and no double draw',async()=>{
 const [{scene:primary},cuts,{scene:model}]=await Promise.all(['long','cuts',kind].map(studio))
 const hero=fitLead(primary,cuts.scenes,baseLook,kind,model)
 try{
  const active=()=>{
   const names=[]
   hero.root.traverseVisible(o=>{if(o.isMesh)names.push(o.name)})
   return names
  }
  assert.deepEqual(active(),['StreetBody'])
  const body=hero.root.getObjectByName('StreetBody')
  assert.ok(body.material.isMeshStandardMaterial&&body.material.normalMap&&body.material.roughnessMap)
  assert.equal(body.skeleton.bones.find(b=>b.name==='Hips'),hero.joints.pelvis)
  const testVertices=[]
  const attr=body.geometry.attributes
  for(let i=0;i<attr.position.count;i++){
   if(attr.position.getY(i)<.018)testVertices.push(i)
  }
  assert.ok(testVertices.length>6)
  const point=()=>{hero.root.updateMatrixWorld(true);return body.getVertexPosition(testVertices[0],new Vector3())}
  hero.pose({time:1,speed:5,action:'run'})
  const before=point()
  hero.pose({time:1.15,speed:5,action:'run'})
  assert.ok(before.distanceTo(point())>.05)
  hero.editing(true)
  assert.ok(active().includes('Polo')&&!active().includes('StreetBody'))
  hero.dress({...baseLook,eyes:2,hair:4,height:168})
  assert.equal(hero.visibleCuts,1)
  hero.editing(false)
  assert.deepEqual(active(),['StreetBody'])
  assert.equal(hero.look.eyes,2)
  assert.equal(hero.hasFingers,kind==='casual')
 }finally{hero.dispose()}
})
test('unavailable guest, mislabeled asset or damaged bone is a hard error, never a classic disguise',async()=>{
 const a=await studio('long'),other=await studio('tee')
 assert.throws(()=>fitLead(a.scene,[],baseLook,'casual'),/figure/)
 assert.throws(()=>fitLead(a.scene,[],baseLook,'casual',other.scene),/figure/)
 other.scene.getObjectByName('Spine1').name='Broken'
 assert.throws(()=>fitLead(a.scene,[],baseLook,'tee',other.scene),/bone/)
})
