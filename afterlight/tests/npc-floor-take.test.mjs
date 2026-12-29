import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {pose} from '../src/life/encounters-pose.ts'
import {floorKeys,floorMeta} from '../src/actors/npc-floor-keys.ts'
import {createEncounters} from '../src/life/encounters.ts'
import {StreetLife} from '../src/life/street-life.ts'
import {Resident} from '../src/life/traffic.ts'
import {presentSteps} from '../src/sim/presentation.ts'

const down=i=>pose('down',.73,i,0,110,60)
const keys=['pelvis','head','shoulder.L','shoulder.R','hand.L','hand.R','foot.L','foot.R','knee.L','knee.R','elbow.L','elbow.R']
function joints(a){
  return Object.fromEntries(keys.map(k=>[k,a.root.worldToLocal(a.joints[k].getWorldPosition(new Vector3()))]))
}
function skin(a,ground){
  const m=a.root.children[0],g=m.geometry,x=new Vector3(),ids=g.attributes.skinIndex
  const names=m.skeleton.bones.map(b=>b.name)
  let clearance=Infinity,back=Infinity,top=-Infinity,radius=0
  const low={},rear={}
  for(let i=0;i<g.attributes.position.count;i++){
    m.getVertexPosition(i,x)
    radius=Math.max(radius,x.distanceTo(m.boundingSphere.center))
    const k=names[ids.getX(i)],z=x.z*m.scale.z
    x.applyMatrix4(m.matrixWorld)
    const y=x.y-(ground?.(x.x,x.z)??a.root.position.y)
    low[k]=Math.min(low[k]??Infinity,y)
    rear[k]=Math.min(rear[k]??Infinity,z)
    top=Math.max(top,y);clearance=Math.min(clearance,y)
    if(k==='pelvis'||k==='spine'||k==='chest')back=Math.min(back,y)
  }
  return {clearance,back,top,overflow:radius-m.boundingSphere.radius,low,rear}
}
function draw(a,o,i,ground,sample=down(i)){
  a.pose({time:i/60,action:'idle',speed:0,ground,reacting:true})
  o.apply(1/60,sample,undefined,ground)
  a.root.updateMatrixWorld(true)
  return {...joints(a),...skin(a,ground)}
}
const max=(rows,fn)=>Math.max(...rows.map(fn))
function report(rows){
  const burst=rows.slice(0,15),fall=rows.slice(15,81),up=rows.slice(110)
  const boot=r=>Math.min(r.low['foot.L'],r.low['foot.R'])
  return {
    recoil:max(burst,r=>rows[0].rear.head-r.rear.head),
    air:max(fall,boot),fling:max(fall,r=>-Math.max(r.rear['hand.L'],r.rear['hand.R'])),
    spread:max(fall,r=>r['hand.L'].distanceTo(r['hand.R'])),
    back:rows[75].back,top:rows[75].top,
    reach:max(up,r=>r['hand.R'].y-r['hand.L'].y),
    shift:max(up,r=>r.head.x-r.pelvis.x),regained:rows[170].head.y
  }
}

test('the incoming hit throws both trainers off the pavement and the wrists past the shoulders, then one arm pushes up',t=>{
  const capture=enabled=>{
    const a=createPerson({variant:3}),o=createNpcEncounterPose(a,{floorTake:enabled})
    try{return report(Array.from({length:171},(_,i)=>draw(a,o,i)))}
    finally{o.dispose();a.dispose()}
  }
  const prior=capture(false),take=capture(true)
  t.diagnostic(JSON.stringify({prior,take}))
  assert.ok(take.air>.15&&take.air>prior.air+.14,'no unloaded heels on impact')
  assert.ok(take.fling>1.09&&take.spread>.8,'no inertial follow-through at the wrists')
  assert.ok(take.recoil>.22,'crouching into the strike')
  assert.ok(take.back<.018&&take.top<.48,'no supine contact')
  assert.ok(take.shift>.19&&take.reach>.47&&take.regained>1.36,'missing asymmetric push or return')
})

test('all resident builds and both meshes retain real support, reach and the held route throughout the take',t=>{
  const stats={frames:0,step:0,turn:0,back:0,hands:0,heels:0,brace:0,plant:0}
  for(const lod of ['low','high'])for(let variant=0;variant<8;variant++){
    const a=createPerson({variant,lod}),o=createNpcEncounterPose(a,{floorTake:true})
    try{
      const m=a.root.children[0],scale=m.scale.clone(),sphere=m.boundingSphere
      a.root.position.set(-2,.105,4);a.root.rotation.y=.73
      for(let i=0;i<22;i++)draw(a,o,i,undefined,pose('guard',.73,i,0,60,0))
      const root=a.root.matrix.clone()
      let prev,angles,entry,palm,sole
      for(let i=0;i<=170;i++){
        const r=draw(a,o,i),where=lod+'/'+variant+'/'+i
        const current=m.skeleton.bones.map(b=>b.quaternion.clone())
        assert.ok(root.equals(a.root.matrix)&&scale.equals(m.scale),'route / scale '+where)
        assert.ok(r.clearance>=-1e-6&&r.clearance<.002,'unsupported body or clipping '+where)
        assert.ok(r.overflow<.0001,'outside culling envelope '+where)
        if(prev){
          for(const k of keys)stats.step=Math.max(stats.step,r[k].distanceTo(prev[k]))
          for(const [n,q] of current.entries())stats.turn=Math.max(stats.turn,q.angleTo(angles[n]))
        }
        if(i===0)entry=r
        if(i===7)assert.ok(r.head.distanceTo(entry.head)>.22,'contact has no follow-through '+where)
        if(i>=68&&i<=78){
          stats.back=Math.max(stats.back,r.back)
          stats.hands=Math.max(stats.hands,r.low['hand.L'],r.low['hand.R'])
          stats.heels=Math.max(stats.heels,r.low['foot.L'],r.low['foot.R'])
          assert.ok(r.head.y<.27&&r.head.z<-.82&&r.top<.45,'not supine '+where)
        }
        if(i>=119&&i<=134){
          palm??=r['hand.L']
          const v=r['hand.L']
          assert.ok(Math.hypot(palm.x-v.x,palm.z-v.z)<.001,'support hand moved '+where)
          stats.brace=Math.max(stats.brace,r.low['hand.L'])
        }
        if(i>=135&&i<=164){
          sole??=r['foot.L']
          const v=r['foot.L']
          assert.ok(Math.hypot(sole.x-v.x,sole.z-v.z)<.001,'weight-bearing ankle moved '+where)
          stats.plant=Math.max(stats.plant,r.low['foot.L'])
        }
        prev=r;angles=current;stats.frames++
      }
      assert.equal(m.boundingSphere,sphere)
    }finally{o.dispose();a.dispose()}
  }
  t.diagnostic(JSON.stringify(stats))
  assert.equal(stats.frames,16*171)
  assert.ok(stats.step<.132&&stats.turn<.50)
  assert.ok(stats.back<.026&&stats.hands<.018&&stats.heels<.017)
  assert.ok(stats.brace<.005&&stats.plant<.005)
})

test('height seams, model switches, another actor seeking backwards and repaints never advance the fall',()=>{
  const a=createPerson({variant:7}),b=createPerson({variant:2})
  const o=createNpcEncounterPose(a,{floorTake:true}),other=createNpcEncounterPose(b,{floorTake:true})
  const pos=a.root.position.set(41,.073,20),yaw=a.root.rotation.y=.74
  try{
    for(const level of [.016,-.016,.105,-.105]){
      a.root.userData.role=Math.abs(level)<.02?'resident':'driver'
      const ground=(x,z)=>pos.y+((x-pos.x)*Math.sin(yaw)+(z-pos.z)*Math.cos(yaw)<-.25?level:0)
      for(let i=0;i<=170;i++){
        if(i===50)a.setLod('low')
        if(i===97)a.setLod('high')
        const r=draw(a,o,i,ground)
        assert.ok(r.clearance>-.0001&&r.clearance<.003,'seam '+level+' tick '+i+' '+r.clearance)
        b.pose({action:'idle',time:i/60,speed:0});other.apply(1/60,down(169-i%169))
        o.apply(0,down(i),undefined,ground)
        const again=joints(a)
        for(const k of keys)assert.ok(again[k].distanceTo(r[k])<1e-7,'redraw '+k+' '+i)
      }
      o.reset()
    }
  }finally{o.dispose();other.dispose();a.dispose();b.dispose()}
})

test('missing, changed and incompatible floor takes explicitly report invalid without counting old samples',()=>{
  const damaged=floorKeys.slice()
  damaged[178]++
  const candidates=[
    [{},'legacy'],[{floorTake:'legacy'},'legacy'],[{floorTake:false},'disabled'],
    [{floorTake:'disabled'},'disabled'],[{floorTake:'invalid'},'invalid'],
    [{floorTake:true,floorData:null},'invalid'],[{floorTake:true,floorData:damaged},'invalid'],
    [{floorTake:true,floorData:floorKeys.slice(1)},'invalid'],[{floorTake:true},'invalid',true]
  ]
  let original
  for(const [options,expected,badRig] of candidates){
    const a=createPerson({variant:3}),status=[],clips=[]
    if(badRig)a.joints.head.name='unmatched'
    const o=createNpcEncounterPose(a,{...options,onFloorStatus:s=>status.push(s),onSample:n=>clips.push(n)})
    try{
      assert.equal(o.floorStatus,expected)
      assert.deepEqual(status,[expected])
      const sample=[0,8,40,76,122,141,169].map(i=>draw(a,o,i)['hand.R'])
      assert.deepEqual(clips,[])
      original??=sample
      assert.deepEqual(sample,original)
    }finally{o.dispose();a.dispose()}
  }
})

test('a validated take owns its keys and reset releases the incoming guard and culling envelope',()=>{
  const a=createPerson({variant:3}),m=a.root.children[0],sphere=m.boundingSphere
  const keys=floorKeys.slice(),o=createNpcEncounterPose(a,{floorTake:true,floorData:keys})
  try{
    assert.equal(o.floorStatus,'enabled')
    keys.fill(0)
    const first=draw(a,o,5)
    o.reset()
    for(let i=0;i<25;i++)draw(a,o,i,undefined,pose('guard',.73,i,0,60,0))
    draw(a,o,0)
    assert.ok(draw(a,o,5)['hand.L'].distanceTo(first['hand.L'])>.2)
    assert.ok(draw(a,o,76).head.y<.27)
    assert.notEqual(m.boundingSphere,sphere)
    o.reset()
    assert.equal(m.boundingSphere,sphere)
    assert.deepEqual(draw(a,o,5),first)
  }finally{o.dispose();a.dispose()}
})

for(const hz of [30,60,120])test('StreetLife keeps five impacts and releases a live walker after the full-body fall at '+hz+' Hz',t=>{
  const dt=1/60,id=1181122989,camera=new PerspectiveCamera(63,1,.05,100)
  const n=new Resident({kind:'walk',x:-5,z:0,ux:1,uz:0,length:10,id,min:-1.4,max:1.4})
  const hero={x:n.x-.35,y:n.y,z:n.z-.87,yaw:Math.PI/2,speed:0}
  const game=createEncounters({physics:{sight:()=>100}})
  const clips={},states=[],life=new StreetLife(new Group(),[],[],{floorTake:true,onFloorStatus:s=>states.push(s),onSample:(name,frame)=>(clips[name]??=[]).push(frame)})
  life.traffic={people:[n],cars:[]};life.encounters=game
  camera.position.set(n.x+2,2,n.z+7);camera.lookAt(n.x,.95,n.z);camera.updateMatrixWorld(true)
  const hits=[],points=[]
  let k=-1,backlog=0,old,previous,held,dist=0,repaints=0,step=0
  try{
    while(k<336){
      backlog=presentSteps(backlog+1/hz,dt,()=>{
        k++
        if(game.holds(id)){n.speed=0;n.action='idle'}
        else n.advance(dt,k*dt,hero,[],[],[])
        game.step(dt,hero,[n],{yaw:Math.atan2(n.x-hero.x,n.z-hero.z),punch:k===0||k<120&&k%30===19})
        if(game.impactFrame)hits.push([k,game.hud.targetHp])
        if(k===130)held=[n.x,n.y,n.z]
        if(k>=130&&k<300){
          assert.equal(game.npcPose(id)?.action,'down')
          assert.deepEqual([n.x,n.y,n.z],held)
        }
        if(k===300)assert.equal(game.holds(id),false)
        return game.impactFrame
      })
      life.draw(camera,(k+12)*dt,.5)
      if(k<130)continue
      const model=life.residentModel(id)
      assert.ok(model)
      const here=['head','hand.L','hand.R','foot.L','foot.R'].map(key=>model.joints[key].getWorldPosition(new Vector3()))
      if(old)for(const [i,v] of here.entries()){
        const dx=v.distanceTo(old[i])
        if(previous===k){repaints++;dist=Math.max(dx,dist)}
        else if(k<=300)step=Math.max(step,dx/(k-previous))
      }
      if(k!==previous)points.push({k,head:here[0],left:here[1],right:here[2],moving:model.motion.moving})
      old=here;previous=k
    }
    const at=i=>points.find(p=>p.k>=i),start=at(130),lying=at(206),push=at(246)
    assert.deepEqual(states,['enabled'])
    assert.deepEqual(hits,[[10,46],[40,32],[70,18],[100,4],[130,0]])
    assert.equal(game.hud.hp,100)
    for(const {name,frames} of floorMeta.clips){
      assert.ok(new Set(clips[name]).size>=30,name)
      assert.ok(Math.min(...clips[name])>=0&&Math.max(...clips[name])<=frames-1+1e-6)
    }
    assert.equal(start.k,130)
    assert.ok(start.left.y>1.1&&start.right.y>1.1)
    assert.ok(at(137).head.distanceTo(start.head)>.22)
    assert.ok(lying.head.y<.27&&Math.max(lying.left.y,lying.right.y)<.07)
    assert.ok(push.head.y>lying.head.y+.15)
    assert.ok(at(299).head.y>1.36&&at(335).moving&&n.action==='walk')
    assert.ok(Math.hypot(n.x-held[0],n.z-held[2])>.72)
    assert.ok(step<.132&&dist<1e-7)
    if(hz===120)assert.ok(repaints>800)
    t.diagnostic(JSON.stringify({hits,step,repaints,dist}))
  }finally{life.dispose()}
})
