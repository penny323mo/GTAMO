import test from 'node:test'
import assert from 'node:assert/strict'
import {baseLook,originalLook,readLook,limits,shapes,palette,colourChoices,builds,randomLook,proportions} from '../src/actors/appearance.ts'
import {Physics} from '../src/sim/physics.ts'

test('each feature and outfit choice is independent, serializable and bounded',()=>{
  for(const key of ['face','eyes','nose','mouth','ears','hair']){
    assert.ok(new Set(shapes[key]).size>=3,key)
    for(let i=0;i<shapes[key].length;i++){
      assert.deepEqual(readLook({...baseLook,[key]:i}),{...baseLook,[key]:i})
    }
    assert.equal(readLook({...baseLook,[key]:-1})[key],baseLook[key])
    assert.equal(readLook({...baseLook,[key]:shapes[key].length})[key],baseLook[key])
    assert.equal(readLook({...baseLook,[key]:'1'})[key],baseLook[key])
  }
  assert.notEqual(baseLook.face,originalLook.face)
  assert.notEqual(baseLook.hair,originalLook.hair)
  for(const key of ['shirt','pants','shoes','bag','hairColor','skin']){
    const options=palette[colourChoices[key]]
    assert.ok(new Set(options.map(o=>o[1])).size>=6,key)
    for(const [i,[name,hex]] of options.entries()){
      assert.ok(name)
      assert.match(hex,/^#[a-fA-F0-9]{6}$/)
      assert.deepEqual(readLook({...originalLook,[key]:i}),{...originalLook,[key]:i})
    }
  }
  assert.ok(builds.length>=4)
  assert.ok(new Set(builds.map(b=>b.build)).size>=4)
})
test('a damaged, foreign or stale look cannot supply arbitrary scene data',()=>{
  for(const value of [null, {},[],true,9,'abc',{...originalLook,version:100},{...originalLook,version:0}])
    assert.deepEqual(readLook(value),baseLook)
  assert.deepEqual(readLook({...baseLook,constructor:'abc',nested:{},hair:7.5,skin:NaN,build:Infinity,shirt:true}),baseLook)
  assert.deepEqual(limits,{height:[155,198],build:[-100,100],shoulders:[-100,100],muscle:[0,100]})
  for(const [k,[a,b]] of Object.entries(limits)){
    assert.equal(readLook({...baseLook,[k]:a-1})[k],a)
    assert.equal(readLook({...baseLook,[k]:b+1})[k],b)
    assert.equal(readLook({...baseLook,[k]:null})[k],baseLook[k])
  }
  for(let i=0;i<120;i++){
    const x=randomLook()
    assert.deepEqual(readLook(JSON.parse(JSON.stringify(x))),x)
    assert.notDeepEqual(x,baseLook)
  }
})
test('scaled bodies distinguish the same lintel and narrow passage, even after driving',async()=>{
  await Physics.init()
  const physics=new Physics()
  try{
    physics.replace([{x:0,z:0,width:3,depth:3,yaw:0,height:.12,base:1.76},
      ...[-.43,.43].map(x=>({x,z:5,width:.20,depth:3,height:2.3,yaw:0}))])
    for(let i=0;i<2;i++)for(const tall of [false,true]){
      const p=proportions({...baseLook,height:tall?198:155,build:tall?100:-100,shoulders:tall?100:-100,muscle:tall?100:0})
      assert.ok(Math.abs(p.height-(tall?1.98:1.55))<1e-6)
      physics.sizePerson(p.height,p.radius)
      assert.equal(physics.isClear(0,0,0),!tall)
      assert.equal(physics.isClear(0,0,5),!tall)
      physics.move({x:7,y:0,z:8},{x:.02,y:0,z:0},undefined,{width:2,length:4,yaw:0})
      const moved=physics.move({x:0,y:0,z:-2.1},{x:0,y:0,z:1.7})
      assert.equal(moved.z>1.5,!tall)
    }
  }finally{physics.dispose()}
})
