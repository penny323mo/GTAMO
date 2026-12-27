import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {pose} from '../src/life/encounters-pose.ts'
import {StreetLife} from '../src/life/street-life.ts'

const active=110,recovery=60
const fall=i=>pose('down',.73,i,0,active,recovery)
const point=(a,name)=>a.root.worldToLocal(a.joints[name].getWorldPosition(new Vector3()))
function frame(a,o,i,p,dt=1/60){
  a.pose({time:i/60,action:'idle',speed:0})
  o.apply(dt,p)
  a.root.updateMatrixWorld(true)
}
function surface(a){
  const m=a.root.children[0],g=m.geometry,x=new Vector3()
  const index=g.attributes.skinIndex,bones=m.skeleton.bones
  let floor=Infinity,palm=Infinity,back=Infinity,top=-Infinity,radius=0
  for(let i=0;i<g.attributes.position.count;i++){
    m.getVertexPosition(i,x)
    radius=Math.max(radius,x.distanceTo(m.boundingSphere.center))
    const y=x.y*m.scale.y,k=bones[index.getX(i)].name
    floor=Math.min(floor,y);top=Math.max(top,y)
    if(k.startsWith('hand')||k.startsWith('grip'))palm=Math.min(palm,y)
    if(k==='pelvis'||k==='spine'||k==='chest')back=Math.min(back,y)
  }
  return {floor,palm,back,top,overflow:radius-m.boundingSphere.radius}
}

test('down reaches the pavement, settles, then shoulders lift on planted palms before hips rise',()=>{
  const a=createPerson({variant:3}),o=createNpcEncounterPose(a)
  try{
    const at=i=>{frame(a,o,i,fall(i));return {head:point(a,'head'),hip:point(a,'pelvis'),hand:point(a,'hand.L'),...surface(a)}}
    const seat=at(39),lying=at(76),held=at(109),support=at(121),rising=at(142),up=at(170)
    assert.ok(lying.head.y<.27&&lying.head.z<-.82&&lying.hip.y<.18,'must fall onto the back, not remain in a squat')
    assert.ok(seat.head.y>lying.head.y+.19&&seat.hip.y<.21,'seat takes the initial impact')
    assert.ok(lying.back<.02&&held.back<.02&&held.top<.59,'body rests on pavement')
    assert.ok(held.head.distanceTo(lying.head)<.022&&held.hand.distanceTo(lying.hand)<.006,'no sliding on ground')
    assert.ok(support.palm<.014&&support.hand.distanceTo(held.hand)<.006,'palms support the initial push')
    assert.ok(support.head.y>held.head.y+.14&&Math.abs(support.hip.y-held.hip.y)<.032,'head and chest lead recovery')
    assert.ok(rising.hip.y>support.hip.y+.13&&rising.head.z>-.16,'transfer weight over planted feet')
    assert.ok(up.head.y>1.36&&up.hip.y>.84)
  }finally{a.dispose()}
})

test('all resident builds and both LODs keep the skin, knees and support feet on the correct side of the floor',()=>{
  for(const lod of ['high','low'])for(let variant=0;variant<8;variant++){
    const a=createPerson({variant,lod}),o=createNpcEncounterPose(a)
    try{
      a.root.position.set(-3,.105,27);a.root.rotation.y=.73
      frame(a,o,-1)
      const root=a.root.matrix.clone(),mesh=a.root.children[0],scale=mesh.scale.clone()
      const feet=['L','R'].map(s=>point(a,'foot.'+s)),previous=new Map()
      for(let i=0;i<=active+recovery;i++){
        frame(a,o,i,fall(i))
        assert.ok(root.equals(a.root.matrix)&&scale.equals(mesh.scale),'never move or scale the actor')
        for(const [j,s] of ['L','R'].entries()){
          const foot=point(a,'foot.'+s),knee=point(a,'knee.'+s)
          assert.ok(foot.distanceTo(feet[j])<.003,'planted foot drift '+i)
          assert.ok(knee.y>foot.y+.11&&knee.x*(j?-1:1)>.055,'knees fold upward and out')
        }
        for(const k of ['pelvis','head','hand.L','hand.R','elbow.L','elbow.R','knee.L','knee.R']){
          const p=point(a,k),last=previous.get(k)
          if(last)assert.ok(p.distanceTo(last)<.132,k+' discontinuity '+i+' '+p.distanceTo(last))
          previous.set(k,p)
        }
        {
          const b=surface(a),where=lod+' '+variant+' frame '+i+' '+JSON.stringify(b)
          assert.ok(b.floor>=-.0001&&b.floor<.003,'floor '+where)
          assert.ok(b.overflow<.0001,'outside culling sphere '+where)
          if(i>=70&&i<=110)assert.ok(b.back<.026&&b.palm<.016,'unsupported back or hand '+where)
        }
      }
    }finally{a.dispose()}
  }
})

test('a glancing hit drives the upper body back, keeps the soles planted and returns without a snap',()=>{
  const a=createPerson({variant:1}),o=createNpcEncounterPose(a)
  try{
    frame(a,o,-1)
    const rest=point(a,'head'),shoe=point(a,'foot.L')
    let prior=rest
    for(let i=0;i<=17;i++){
      const p=pose('hit',0,i,0,6,11)
      frame(a,o,i,p)
      const head=point(a,'head')
      assert.ok(head.distanceTo(prior)<.128,'impact discontinuity')
      if(i===6)assert.ok(rest.z-head.z>.235&&Math.abs(head.x-rest.x)>.045,'visible impact')
      assert.ok(point(a,'foot.L').distanceTo(shoe)<.003)
      o.apply(0,p);assert.ok(point(a,'head').distanceTo(head)<1e-7,'redraw drift')
      prior=head
    }
    assert.ok(prior.distanceTo(rest)<.018)
  }finally{a.dispose()}
})

test('talk, guard, reply, walking and riding retain the original rig and reset after a cancelled fall',()=>{
  const a=createPerson({variant:4}),b=createPerson({variant:4})
  const o=createNpcEncounterPose(a),reference=createEncounterPose(b)
  try{
    frame(a,o,80,fall(80));o.reset()
    for(const [action,vehicle,cmd] of [['walk'],['drive','bike'],['drive','car'],['idle',null,'talk'],['idle',null,'guard'],['idle',null,'strike']]){
      for(let i=0;i<36;i++){
        const state={action,vehicle,speed:action==='walk'?1.2:0,time:i/60}
        const p=cmd?pose(cmd,0,i,10,6,20):undefined
        a.pose(state);b.pose(state);o.apply(1/60,p);reference.apply(1/60,p)
        for(const k of Object.keys(a.joints)){
          assert.ok(a.joints[k].position.equals(b.joints[k].position)&&a.joints[k].quaternion.equals(b.joints[k].quaternion),k)
        }
      }
    }
    o.dispose()
  }finally{a.dispose();b.dispose()}
})

test('yaw, a raised or lower pavement seam and mid-fall LOD changes keep the newly posed surface above the terrain',()=>{
  const a=createPerson({variant:7}),o=createNpcEncounterPose(a),m=a.root.children[0]
  const v=new Vector3(),pos=a.root.position.set(41,.073,20),angle=a.root.rotation.y=.74
  const s=Math.sin(angle),c=Math.cos(angle)
  try{
    for(const step of [.016,-.016]){
      const ground=(x,z)=>pos.y+((x-pos.x)*s+(z-pos.z)*c<-.25?step:0)
      for(let i=0;i<=active+recovery;i++){
        if(i===70)a.setLod('low')
        if(i===90)a.setLod('high')
        const p=fall(i)
        a.pose({action:'idle',speed:0,time:i/60,ground});o.apply(1/60,p,undefined,ground)
        const before=point(a,'head')
        o.apply(0,p,undefined,ground)
        assert.ok(point(a,'head').distanceTo(before)<1e-7)
        a.root.updateMatrixWorld(true)
        let clearance=Infinity
        for(let k=0;k<m.geometry.attributes.position.count;k++){
          m.getVertexPosition(k,v).applyMatrix4(m.matrixWorld)
          clearance=Math.min(clearance,v.y-ground(v.x,v.z))
        }
        assert.ok(clearance>-.0001,'clipping at seam '+i+' '+clearance)
        if(i>=70&&i<=110)assert.ok(Math.abs(surface(a).back-step)<.004)
      }
    }
  }finally{a.dispose()}
})

test('StreetLife renders the resident hit reaction and forwards pavement height on the actual visible actor',()=>{
  const life=new StreetLife(new Group(),[])
  const p={id:12,x:0,y:.105,z:0,speed:0,yaw:0,activity:'wait',action:'idle',variant:3}
  const ground=(_x,z)=>p.y+(z<-.25?.016:0)
  let sample
  life.encounters={holds:id=>id===p.id,npcPose:()=>sample}
  life.floor=()=>ground
  try{
    const at=i=>{
      sample=pose('down',0,i,0,active,recovery)
      life.person(p,1,i/60)
      const model=life.residentModel(p.id)
      model.root.updateMatrixWorld(true)
      return {head:point(model,'head').y,back:surface(model).back}
    }
    assert.ok(at(0).head>1.35)
    const down=at(76)
    assert.ok(down.head<.27&&Math.abs(down.back-.016)<.004,'resident must be supine on raised pavement')
    assert.ok(at(109).head<.27)
    assert.ok(at(170).head>1.35)
  }finally{life.dispose()}
})
