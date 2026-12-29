import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Bone,BufferGeometry,Float32BufferAttribute,Group,MeshStandardMaterial,Skeleton,SkinnedMesh,Texture,Triangle,Uint16BufferAttribute,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {fitLead} from '../src/actors/lead.ts'
import {baseLook} from '../src/actors/appearance.ts'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {BloodSpray} from '../src/render/blood-spray.ts'
import {ClothContact} from '../src/render/cloth-contact.ts'

async function natural(){
 const loader=new GLTFLoader()
 loader.register(()=>({name:'geometryTest',loadTexture:()=>Promise.resolve(new Texture())}))
 const read=async name=>{
   const b=await readFile(new URL('../public/assets/'+name+'.glb',import.meta.url))
   return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
 }
 const lead=await read('long'),cuts=await read('cuts')
 return fitLead(lead.scene,cuts.scenes,baseLook,'natural')
}
const hit={kind:'kick',id:7,toHero:false,x:0,y:0,z:0,dx:0,dz:1,amount:22,down:false,bodyHook:false,offhand:false}
function scene(t){
 const actor=createPerson({variant:2}),group=new Group()
 const registry=new Map([[7,actor]])
 group.add(actor.root)
 const mark=new ClothContact(group,id=>registry.get(id))
 actor.pose({action:'idle',time:0,speed:0});group.updateMatrixWorld(true)
 const at=actor.joints.chest.getWorldPosition(new Vector3()).add(new Vector3(0,-.02,.155))
 t.after(()=>{mark.dispose();actor.dispose()})
 return {group,actor,mark,registry,at}
}
// Independent oracle: closest point on fully transformed final triangles,
// including morph targets. Do not use the effect's own binding metadata.
function distance(body,p){
 const tri=new Triangle(),q=new Vector3()
 let d=Infinity
 body.root.traverseVisible(o=>{
   if(!o.isSkinnedMesh||o.material.transparent)return
   const g=o.geometry,count=g.index?.count??g.attributes.position.count
   const vertices=Array.from({length:g.attributes.position.count},(_,i)=>o.getVertexPosition(i,new Vector3()).applyMatrix4(o.matrixWorld))
   for(let i=0;i<count;i+=3){
     const v=k=>vertices[g.index?g.index.getX(i+k):i+k]
     tri.set(v(0),v(1),v(2))
     d=Math.min(d,tri.closestPointToPoint(p,q).distanceToSquared(p))
   }
 })
 return Math.sqrt(d)
}
function centre(mark){
 const g=mark.mesh.geometry,p=g.attributes.position
 assert.ok(g.drawRange.count>=3&&g.drawRange.count%3===0)
 return new Vector3().fromBufferAttribute(p,0).add(new Vector3().fromBufferAttribute(p,1))
  .add(new Vector3().fromBufferAttribute(p,2)).multiplyScalar(1/3).applyMatrix4(mark.mesh.matrixWorld)
}

test('idle and rejected damage keep zero draw range, with one real warm-up pass and exception cleanup',t=>{
 const {actor,mark,at}=scene(t)
 const g=mark.mesh.geometry
 assert.equal(mark.mesh.visible,false);assert.equal(g.drawRange.count,0)
 for(const e of [{...hit,amount:0},{...hit,amount:NaN},{...hit,dx:NaN}])assert.equal(mark.place(e,actor,at),false)
 assert.equal(mark.place(hit,undefined,at),false)
 assert.equal(mark.place(hit,actor,new Vector3(0,10,3)),false)
 let pass=0
 assert.throws(()=>mark.prepare(()=>{
   pass++
   assert.ok(mark.mesh.visible&&g.drawRange.count===3&&g.attributes.normal&&g.attributes.uv)
   assert.equal(mark.stats.active,0)
   throw Error('probe')
 }),/probe/)
 assert.equal(pass,1);assert.ok(!mark.mesh.visible);assert.equal(g.drawRange.count,0)
 const old=g.attributes.position.version
 mark.draw(1)
 assert.equal(old,g.attributes.position.version)
})
test('a shirt mark follows real deformation, survives rotation, disappears on LOD or identity change and expires',t=>{
 const {actor,mark,registry,at,group}=scene(t)
 const shared=createPerson({variant:2})
 t.after(()=>shared.dispose())
 const surface=actor.root.children.find(o=>o.isSkinnedMesh)
 assert.equal(shared.root.children.find(o=>o.isSkinnedMesh).geometry,surface.geometry)
 const material=surface.material,geometry=surface.geometry,prior=geometry.attributes.position.array.slice()
 const apply=()=>assert.ok(mark.place({...hit,dz:-1},actor,at))
 apply();mark.draw(0)
 assert.ok(mark.mesh.visible&&mark.mesh.material.depthTest&&!mark.mesh.material.depthWrite)
 assert.ok(mark.mesh.material.isMeshStandardMaterial&&mark.mesh.material.map?.isDataTexture)
 const g=mark.mesh.geometry,count=g.drawRange.count
 const first=centre(mark),alpha=g.attributes.color.getW(0)
 assert.ok(distance(actor,first)<.0012)
 for(let i=0;i<22;i++){
   actor.root.position.x=.016*i;actor.root.rotation.y=.057*i
   actor.pose({time:i/60,speed:4.9,action:'run'})
   group.updateMatrixWorld(true)
   mark.draw(1/60)
   assert.equal(g.drawRange.count,count)
   if(i%7===0)assert.ok(distance(actor,centre(mark))<.0012)
 }
 assert.ok(first.distanceTo(centre(mark))>.15)
 assert.equal(surface.material,material);assert.equal(surface.geometry,geometry)
 assert.deepEqual(geometry.attributes.position.array,prior)
 mark.draw(2.7)
 assert.ok(mark.mesh.visible&&g.attributes.color.getW(0)<alpha)
 mark.draw(4)
 assert.equal(mark.stats.active,0);assert.equal(g.drawRange.count,0);assert.ok(!mark.mesh.visible)
 actor.root.position.x=0;actor.root.rotation.y=0;actor.pose({time:0,speed:0,action:'idle'})
 group.updateMatrixWorld(true)
 apply();mark.draw(0);actor.setLod('low');mark.draw(0)
 assert.equal(g.drawRange.count,0)
 actor.setLod('high');apply();mark.draw(0);registry.set(7,shared);mark.draw(0)
 assert.equal(g.drawRange.count,0)
})
test('one bounded batch cannot leak marks into a second owner or resurrect disposed GPU resources',t=>{
 const {actor,mark,group,at}=scene(t)
 const untouched=new ClothContact(group,()=>actor)
 t.after(()=>untouched.dispose())
 for(let i=0;i<24;i++)assert.ok(mark.place({...hit,dz:-1},actor,at))
 mark.draw(0)
 assert.ok(mark.stats.active>0&&mark.stats.active<=6&&mark.mesh.geometry.drawRange.count<=6*96*3)
 assert.ok(!untouched.mesh.visible)
 let disposed=0
 for(const resource of [mark.mesh.geometry,mark.mesh.material,mark.mesh.material.map])resource.addEventListener('dispose',()=>disposed++)
 mark.reset();mark.draw(.1);assert.equal(mark.mesh.geometry.drawRange.count,0)
 mark.dispose();mark.dispose();assert.equal(disposed,3);assert.equal(mark.mesh.parent,null)
 assert.equal(mark.place(hit,actor,at),false)
})
test('real attack and reply bind to the posed NPC and natural GLB, then follow the recipient for 200 ms',async t=>{
 const hero=await natural(),npc=createPerson({variant:1})
 const group=new Group();group.add(hero.root,npc.root)
 const physics={sight:()=>100},resolve=id=>id===7?npc:undefined
 const spray=new BloodSpray(group,hero,resolve,physics,()=>0)
 const cloth=new ClothContact(group,resolve),hits=[]
 const game=createEncounters({physics,kickScale:()=>hero.root.scale.y,onDamage:e=>{hits.push(e);spray.emit(e)}})
 const a=createEncounterPose(hero),b=createNpcEncounterPose(npc)
 t.after(()=>{cloth.dispose();spray.dispose();hero.dispose();npc.dispose()})
 const p={x:0,y:0,z:0,yaw:0},n={id:7,x:0,y:0,z:1.15,yaw:Math.PI,variant:1,visible:true}
 const samples=[]
 let target,tick
 for(let i=0;i<72;i++){
   game.step(1/60,p,[n],{punch:i===0})
   const cmd=game.playerPose,other=game.npcPose(n.id)
   hero.root.position.set(p.x,p.y,p.z);hero.root.rotation.y=game.turns.hero??cmd?.yaw??p.yaw
   npc.root.position.set(n.x,n.y,n.z);npc.root.rotation.y=game.turns.other(n)??other?.yaw??n.yaw
   const state={action:'idle',time:i/60,speed:0}
   hero.pose(state);npc.pose(state);a.apply(1/60,cmd);b.apply(1/60,other)
   group.updateMatrixWorld(true);spray.draw(1/60)
   for(const event of hits.splice(0)){
     cloth.reset();tick=i;target=event.toHero?hero:npc
     assert.ok(cloth.place(event,target,new Vector3().fromArray(spray.stats.point)))
   }
   cloth.draw(1/60)
   if(i===tick||i===tick+12){
     const gap=distance(target,centre(cloth))
     samples.push({tick:i,target:target===hero?'natural':'NPC',gap,triangles:cloth.mesh.geometry.drawRange.count/3})
     assert.ok(gap<.0012)
   }
 }
 t.diagnostic(JSON.stringify(samples))
 assert.deepEqual(samples.map(s=>s.target),['NPC','NPC','natural','natural'])
})
test('permanent removal, hidden parent or disposed host quietly drops bindings without an extra draw',t=>{
 const {actor,mark,group,at}=scene(t)
 const wrapper=new Group()
 group.add(wrapper);wrapper.add(actor.root)
 const apply=()=>{assert.ok(mark.place({...hit,dz:-1},actor,at));mark.draw(0);assert.equal(mark.stats.active,1)}
 apply()
 wrapper.visible=false;mark.draw(1/60)
 assert.ok(!mark.mesh.visible&&mark.stats.active===0)
 assert.equal(mark.place({...hit,dz:-1},actor,at),false)
 wrapper.visible=true;apply();mark.mesh.removeFromParent()
 assert.doesNotThrow(()=>mark.draw(1/60))
 assert.ok(!mark.mesh.visible&&mark.stats.active===0)
 assert.equal(mark.place({...hit,dz:-1},actor,at),false)
 let n=0
 mark.prepare(()=>{assert.equal(mark.mesh.visible,false);n++})
 mark.dispose();mark.prepare(()=>n++)
 assert.equal(n,2)
})
test('a sleeve crossing the shirt cannot copy its stain onto the second cloth layer as they separate',t=>{
 const group=new Group(),root=new Group(),sleeve=new Bone(),shirt=new Bone()
 const body={root,joints:{}},skeleton=new Skeleton([sleeve,shirt])
 const g=new BufferGeometry(),material=new MeshStandardMaterial()
 const m=new SkinnedMesh(g,material)
 const positions=[],weights=[],bones=[]
 for(const j of [0,1]){
   for(const [x,y] of [[-.2,-.2],[.2,-.2],[0,.2]]){
     positions.push(x,y,-j*.013);weights.push(1,0,0,0);bones.push(j,0,0,0)
   }
 }
 g.setAttribute('position',new Float32BufferAttribute(positions,3))
 g.setAttribute('skinIndex',new Uint16BufferAttribute(bones,4))
 g.setAttribute('skinWeight',new Float32BufferAttribute(weights,4))
 group.add(root);root.add(m);m.add(sleeve,shirt);m.bind(skeleton)
 const mark=new ClothContact(group,()=>body)
 t.after(()=>{mark.dispose();material.dispose();skeleton.dispose();g.dispose()})
 assert.ok(mark.place({...hit,dz:-1},body,new Vector3()))
 sleeve.position.x=.24;mark.draw(1/60)
 const geo=mark.mesh.geometry
 assert.ok(geo.drawRange.count>0)
 for(let i=0;i<geo.drawRange.count;i++)assert.ok(geo.attributes.position.getX(i)>.18,'detached sleeve left a second print')
})

test('live damage resolves the shirt once, keeps the same airborne pattern and never strands a stain on disable',t=>{
 const {actor,group,mark}=scene(t)
 const look=id=>id===7?actor:undefined
 const sight={sight:(a,b)=>a.distanceTo(b)}
 const spray=new BloodSpray(group,actor,look,sight,()=>0,mark)
 const control=new BloodSpray(group,actor,look,sight,()=>0)
 t.after(()=>{spray.dispose();control.dispose()})
 let passes=0
 spray.prepare(()=>{
   assert.equal(mark.mesh.visible,true)
   assert.equal(mark.stats.active,0)
   passes++
 })
 assert.equal(passes,1)
 assert.equal(mark.mesh.visible,false)
 const event={...hit,dz:-1,point:actor.joints.chest.getWorldPosition(new Vector3())}
 for(const batch of [spray,control]){batch.emit(event);batch.draw(0);batch.draw(.12)}
 assert.equal(mark.stats.hits,1);assert.equal(mark.stats.active,1)
 assert.ok(mark.mesh.visible)
 assert.equal(spray.stats.attached,0);assert.equal(control.stats.attached,1)
 const [a,b]=group.children.filter(c=>c.name==='combat:blood')
 assert.equal(a.count,b.count-1)
 assert.deepEqual(a.instanceMatrix.array.slice(0,16*a.count),b.instanceMatrix.array.slice(16,16*b.count))
 spray.draw(.8)
 assert.equal(mark.stats.hits,1)
 assert.ok(mark.mesh.visible)
 spray.enabled=false;spray.draw(0)
 assert.equal(mark.stats.active,0)
 assert.equal(mark.mesh.visible,false)
 spray.dispose()
 assert.equal(mark.mesh.parent,null)
})

test('street mode emits every airborne droplet from the same final triangle as its print',t=>{
 const {actor,group,mark}=scene(t)
 const look=id=>id===7?actor:undefined
 const spray=new BloodSpray(group,actor,look,{sight:(a,b)=>a.distanceTo(b)},()=>0,mark,'surface')
 t.after(()=>spray.dispose())
 const event={...hit,dz:-1,point:actor.joints.chest.getWorldPosition(new Vector3())}
 spray.emit(event);spray.draw(0)
 assert.equal(mark.stats.hits,1)
 assert.ok(mark.stats.correction>.01)
 const mesh=group.getObjectByName('combat:blood')
 const where=new Vector3().fromArray(mark.stats.point)
 assert.ok(mesh.count>=6)
 for(let i=0;i<mesh.count;i++)assert.ok(new Vector3().fromArray(mesh.instanceMatrix.array,i*16+12).distanceTo(where)<.0001)
 assert.deepEqual(spray.stats.point,mark.stats.point)
 spray.reset()
 spray.emit({...event,amount:0});spray.draw(0)
 assert.equal(mesh.count,0);assert.equal(mark.stats.active,0)
})
