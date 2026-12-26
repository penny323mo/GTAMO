import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {walks,walkFloor} from '../src/world/walks.ts'
import {createThrowables} from '../src/life/throwable-street.ts'
await Physics.init()

function setup(t,options={}){
  const physics=new Physics()
  const props=createThrowables({physics,city:true,...options})
  t.after(()=>{props.dispose();physics.dispose()})
  return {physics,props}
}
function origin(id){
  const {point:[x,z],yaw}=walks.find(w=>w.id===id)
  return {x,y:walkFloor(x,z)??0,z,yaw,speed:0}
}

test('city is opt-in and adds exactly one unique, reachable object per other walk with shared model resources',t=>{
  const {props,physics}=setup(t)
  const old=createThrowables({physics})
  t.after(()=>old.dispose())
  assert.equal(old.items.length,6)
  assert.equal(props.items.length,6+walks.length-1)
  assert.equal(new Set(props.items.map(i=>i.id)).size,props.items.length)
  assert.equal(new Set(props.items.map(i=>i.mesh.geometry)).size,3)
  assert.equal(new Set(props.items.map(i=>i.mesh.material)).size,3)
  for(const [index,item] of old.items.entries()){
    const twin=props.items[index]
    assert.equal(twin.id,item.id)
    assert.ok(twin.position.equals(item.position))
    assert.ok(twin.mesh.quaternion.equals(item.mesh.quaternion))
  }
  for(const w of walks.slice(1)){
    const p=origin(w.id),i=props.nearest(p)
    assert.ok(i,w.id)
    assert.equal(i.id,'walk-'+w.id+'-'+i.kind)
    assert.ok(props.pickup(p));assert.equal(props.held.id,i.id)
    assert.ok(i.mesh.visible)
    assert.ok(props.drop())
    for(let k=0;k<360;k++)props.step(1/60,p)
    assert.equal(i.state,'rest',w.id+' '+i.state)
    assert.ok(props.pickup(p),w.id)
    props.reset()
    assert.equal(props.held,undefined)
  }
})

test('every collision mask accepts all props, the kerb and exactly its own terrain',async()=>{
  const {propLayers}=await import('../src/life/throwable-city.ts')
  const matches=(a,b)=>Boolean((a>>>16)&b)&&Boolean((b>>>16)&a)
  const kerb=(0x40<<16)|0x3f
  for(let a=0;a<48;a++){
    const {body,floor}=propLayers(a)
    assert.ok(matches(body,kerb));assert.ok(!matches(floor,kerb))
    for(let b=0;b<48;b++){
      const other=propLayers(b)
      assert.equal(matches(body,other.floor),a===b,'terrain '+a+'/'+b)
      assert.ok(matches(body,other.body))
      assert.ok(!matches(floor,other.floor))
    }
  }
  for(const i of [-1,1.3,48,NaN])assert.throws(()=>propLayers(i),RangeError)
})

test('visible contact indices follow streaming, dormant bodies stay asleep and remote flights resume once',t=>{
  let probes=0
  const {props,physics}=setup(t,{ground:(x,z)=>{probes++;return walkFloor(x,z)}})
  const s=props.getObjectByName('throwable:contact')
  let casts=0
  const sight=physics.sight.bind(physics)
  physics.sight=(a,b)=>{casts++;return sight(a,b)}
  const p=origin('mgm'),far=origin('wynn')
  const alone={x:2300,y:0,z:-2300,yaw:0}
  const visible=()=>props.items.filter(i=>i.mesh.visible)
  const first=props.nearest(p)
  assert.ok(first)
  props.step(1/60,p)
  assert.deepEqual(visible().map(i=>i.id),[first.id])
  assert.equal(s.geometry.drawRange.count,252)
  const version=s.geometry.attributes.position.version
  probes=casts=0
  for(let k=0;k<1200;k++)props.step(1/60,p)
  assert.equal(probes,0);assert.equal(casts,0)
  assert.equal(s.geometry.attributes.position.version,version)
  assert.ok(props.pickup(p));assert.ok(props.throw(p.yaw))
  props.step(1/60,p)
  const flight=first.position.clone(),velocity=first.velocity.clone()
  props.step(1/60,far)
  assert.equal(first.mesh.visible,false)
  assert.deepEqual(visible().map(i=>i.id),['walk-wynn-bin'])
  assert.ok(props.pickup(far));assert.ok(props.drop())
  for(let k=0;k<360;k++)props.step(1/60,far)
  assert.ok(first.position.equals(flight));assert.ok(first.velocity.equals(velocity))
  props.step(1/60,alone)
  assert.equal(s.visible,false);assert.equal(s.geometry.drawRange.count,0)
  assert.equal(visible().length,0)
  probes=casts=0
  for(let k=0;k<900;k++)props.step(1/60,alone)
  assert.equal(probes,0);assert.equal(casts,0)
  props.step(1/60,p)
  assert.ok(first.mesh.visible);assert.ok(first.position.distanceTo(flight)>.08)
  props.reset()
  assert.ok(props.pickup(p))
  props.step(1/60,far)
  assert.equal(props.held,first)
  assert.ok(first.mesh.visible);assert.ok(first.position.distanceTo(far)<1.5)
  assert.equal(s.geometry.drawRange.count,504)
  props.reset()
  assert.equal(s.geometry.drawRange.count,252)
  assert.equal(props.held,undefined);assert.ok(!first.mesh.visible)
})

test('NPC contact updates the visible pose and reversed velocity on the actual hit tick',t=>{
  const hits=[]
  const {props}=setup(t,{onHit:h=>hits.push(h)})
  const p=origin('art'),item=props.nearest(p),target={id:731,x:p.x+2.1,y:p.y,z:p.z}
  p.yaw=Math.PI/2
  assert.ok(props.pickup(p));assert.ok(props.throw(p.yaw,-.3))
  for(let tick=0;tick<120&&!hits.length;tick++)props.step(1/120,p,[target])
  assert.equal(hits.length,1);assert.equal(hits[0].id,target.id)
  assert.ok(item.velocity.x<0,'stale pre-impact velocity '+item.velocity.x)
  assert.ok(item.position.x<target.x-.302-Math.max(item.half.x,item.half.z))
})
