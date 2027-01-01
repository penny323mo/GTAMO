import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Group,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,Scene} from 'three'
import {StillCasters,keepStill} from '../src/render/still-shade.ts'
const box=new BoxGeometry(),paint=new MeshBasicMaterial()
const thing=(name,parent)=>{const m=new Mesh(box,paint);m.name=name;m.castShadow=true;parent.add(m);return m}
const names=l=>l.map(m=>m.name)
test('a wall stays in the kept shadow; a car is a mover until it has rested',()=>{
  const s=new Scene(),c=new StillCasters();thing('wall',s);const car=thing('car',s)
  const step=()=>{s.updateMatrixWorld(true);return c.sort(s)}
  assert.equal(step(),true);assert.equal(step(),false)
  let redrawn=0
  for(let i=0;i<20;i++){car.position.x+=.1;if(step())redrawn++}
  assert.ok(redrawn<=3,'redrawn '+redrawn);assert.deepEqual(names(c.movers),['car'])
  redrawn=0;for(let i=0;i<120;i++)if(step())redrawn++
  assert.equal(redrawn,1);assert.deepEqual(names(c.still),['wall','car'])
})
test('a tree that swaps its model redraws the shadow once and is not called a mover',()=>{
  const s=new Scene(),c=new StillCasters(),trees=new InstancedMesh(box,paint,4);trees.castShadow=true;s.add(trees);s.updateMatrixWorld(true)
  c.sort(s);let redrawn=0
  for(let i=0;i<200;i++){if(i%25===0){trees.count=1+i/25%4;trees.setMatrixAt(0,new Matrix4());trees.instanceMatrix.needsUpdate=true}if(c.sort(s))redrawn++}
  assert.equal(redrawn,8);assert.equal(c.movers.length,0)
})
test('taking a wall away, hiding it or bringing it back redraws the kept shadow',()=>{
  const s=new Scene(),c=new StillCasters(),a=thing('a',s),b=thing('b',s);s.updateMatrixWorld(true);c.sort(s);assert.equal(c.sort(s),false)
  a.visible=false;assert.equal(c.sort(s),true);assert.equal(c.sort(s),false)
  a.visible=true;b.visible=false;assert.equal(c.sort(s),true,'one for one');assert.equal(c.sort(s),false)
  s.remove(a);assert.equal(c.sort(s),true)
})
test('each picture starts from the kept walls, and every caster is handed back as it was',()=>{
  const s=new Scene(),road=new Group();s.add(road);const wall=thing('wall',road),car=thing('car',s),log=[]
  const target=id=>({id,width:1,depthTexture:id+'-depth',clone:()=>target('kept'),dispose(){}})
  let into='map';const renderer={autoClear:true,setRenderTarget(t){into=t.id},copyTextureToTexture(a,b){log.push(a+'>'+b)}}
  const node={shadowMap:target('map'),shadow:{},renderShadow(){const l=[];s.traverseVisible(o=>{if(o.castShadow)l.push(o.name)});log.push(into+(renderer.autoClear?' wiped:':' kept:')+l)}}
  const light={position:{x:0,y:9,z:0},target:{position:{x:0,y:0,z:0}}};keepStill(node,light)
  const step=()=>{log.length=0;car.position.x+=1;s.updateMatrixWorld(true);node.renderShadow({renderer,scene:s})}
  for(let i=0;i<6;i++)step()
  assert.deepEqual(log,['kept-depth>map-depth','map kept:car'])
  light.position.x=1;step();assert.deepEqual(log,['kept wiped:wall','kept-depth>map-depth','map kept:car'])
  assert.ok(wall.castShadow&&car.castShadow&&road.visible&&renderer.autoClear)
})
