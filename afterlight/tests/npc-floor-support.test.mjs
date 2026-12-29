import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Matrix4,Vector3} from 'three'
import {createPerson} from '../src/actors/person.ts'
import {createNpcEncounterPose} from '../src/actors/npc-impact.ts'
import {pose} from '../src/life/encounters-pose.ts'
import {createFurnishings} from '../src/roma/furnish.ts'
import {Resident} from '../src/life/traffic.ts'

// First kick knockdown on the north pavement. Use the actual resident,
// placement, approach vector and two-weight skin, including the fingers.
const n=new Resident({kind:'walk',x:26.54,z:-9.69,ux:1,uz:0,length:10.25,id:1181122989,min:-.39,max:.39,roma:true})
const x=27.5735,y=.105,z=-9.69,yaw=Math.atan2(27.436196010909043-x,-10.56-z)
function capture({support,boxes=[],heading=yaw,variant=n.variant,lod='high'}={}){
  const a=createPerson({variant,lod}),m=a.root.children[0],g=m.geometry,ids=g.attributes.skinIndex
  const names=m.skeleton.bones.map(b=>b.name),v=new Vector3(),p=new Vector3()
  const o=createNpcEncounterPose(a,{floorTake:true,floorSupport:support,floorObstacles:()=>boxes})
  a.root.position.set(x,y,z);a.root.rotation.y=heading
  const prior=new Float64Array(3*ids.count),result=[]
  const obstacles=boxes.map(b=>({...b,c:Math.cos(b.yaw),s:Math.sin(b.yaw)}))
  try{
    for(let i=-26;i<=170;i++){
      a.pose({time:(i+26)/60,action:'idle',speed:0,reacting:true})
      o.apply(1/60,i<0?pose('guard',heading,i+26,0,60,0):pose('down',heading,i,0,110,60))
      a.root.updateMatrixWorld(true)
      if(i<0)continue
      assert.deepEqual(a.root.position.toArray(),[x,y,z])
      assert.equal(a.root.rotation.y,heading)
      const r={contact:Infinity,box:Infinity,inside:false,low:{},drag:{},palm:0,step:0,turn:0}
      for(let j=0;j<ids.count;j++){
        m.getVertexPosition(j,v)
        assert.ok(v.distanceTo(m.boundingSphere.center)<=m.boundingSphere.radius+.0001,'cull '+i)
        p.copy(v).applyMatrix4(m.matrixWorld)
        for(const b of obstacles){
          if(p.y<(b.base??0)||p.y>(b.base??0)+(b.height??32))continue
          const dx=p.x-b.x,dz=p.z-b.z
          const depth=dx*b.s+dz*b.c
          const d=b.plane?-depth-b.depth/2:Math.max(Math.abs(dx*b.c-dz*b.s)-b.width/2,Math.abs(depth)-b.depth/2)
          r.box=Math.min(r.box,d)
          if(b.timber&&d<.13&&b.timber(p))r.inside=true
        }
        const k=names[ids.getX(j)],h=p.y-y
        r.contact=Math.min(r.contact,h)
        r.low[k]=Math.min(r.low[k]??Infinity,h)
        if(k==='hand.L'&&h<.011)r.palm++
        // A contact must persist on the SAME vertex. Moving the lowest
        // point from heel to toe during a roll is not a sliding shoe.
        const offset=3*j
        if(i&&h<.008&&prior[offset+1]<.008){
          const d=Math.hypot(p.x-prior[offset],p.z-prior[offset+2])
          r.drag[k]=Math.max(r.drag[k]??0,d)
        }
        prior[offset]=p.x;prior[offset+1]=h;prior[offset+2]=p.z
      }
      for(const b of m.skeleton.bones){
        const k=b.name,q=b.quaternion.clone()
        r[k]=a.root.worldToLocal(b.getWorldPosition(new Vector3()))
        r[k].rotation=q
        if(i){
          r.step=Math.max(r.step,r[k].distanceTo(result[i-1][k]))
          r.turn=Math.max(r.turn,q.angleTo(result[i-1][k].rotation))
        }
      }
      result.push(r)
    }
    return result
  }finally{o.dispose();a.dispose()}
}
const peak=(rows,f)=>Math.max(...rows.map(f))
const min=(rows,f)=>Math.min(...rows.map(f))
function report(rows){
  const drift=(k,first,last)=>rows.slice(first,last+1).reduce((sum,r)=>sum+(r.drag[k]??0),0)
  const load=rows.slice(119,135)
  return {step:peak(rows,r=>r.step),turn:peak(rows,r=>r.turn),
    hand:drift('hand.L',76,117),other:drift('hand.R',76,117),
    heel:drift('foot.L',76,164),stepIn:drift('foot.R',76,164),
    brace:drift('hand.L',120,134),sole:drift('foot.L',136,164),
    area:min(load,r=>r.palm),handGap:peak(load,r=>r.low['hand.L']),
    headGap:peak(rows.slice(68,79),r=>r.low.head),
    armRise:rows[134]['shoulder.L'].y-rows[119]['shoulder.L'].y,
    headRise:rows[134].head.y-rows[119].head.y,
    box:min(rows,r=>r.box),clip:rows.filter(r=>r.box<0).length,bark:rows.filter(r=>r.inside).length}
}
function stable(rows){
  for(const [i,r] of rows.entries()){
    assert.ok(r.contact>=-1e-6&&r.contact<.002,'unsupported or buried '+i)
    assert.ok(r.step<.132&&r.turn<.50,'discontinuous '+i+' '+r.step+' '+r.turn)
  }
}
test('the hands release the road to replant and the loaded palm and shoe stay on their skin contact',t=>{
  const prior=report(capture({support:false})),rows=capture(),now=report(rows)
  t.diagnostic(JSON.stringify({prior,now}))
  stable(rows)
  assert.ok(now.hand<prior.hand*.2&&now.other<prior.other*.2,'palms dragged through the clip bridge')
  assert.ok(now.heel<prior.heel*.25&&now.stepIn<prior.stepIn*.25,'the knees folded without unloading the shoes')
  assert.ok(now.brace<.008&&now.sole<.008,'the wrist or ankle stayed put while the skin slipped')
  assert.ok(now.area>=8&&now.handGap<.005,'no palm support')
  assert.ok(now.headGap<.026&&now.armRise>.105&&now.headRise>.135,'missing weight transfer')
})

// The bark flares beyond its physical box. Intersect the actual instance
// triangles with a horizontal ray in the lower stem, then count crossings.
function stem(g,tree){
  const m=new Matrix4(),v=new Vector3()
  g.update(v.set(x,1.3,z),0,0)
  for(const mesh of g.children)if(mesh.name.startsWith('roma:bark:'))for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m)
    if(Math.hypot(m.elements[12]-tree.x,m.elements[14]-tree.z)>.001)continue
    const {index,attributes:{position}}=mesh.geometry
    const point=j=>new Vector3().fromBufferAttribute(position,index.getX(j)).applyMatrix4(m)
    const sides=[]
    for(let j=0;j<index.count;j+=3){
      const a=point(j),b=point(j+1),c=point(j+2)
      if(Math.min(a.y,b.y,c.y)>1.1)continue
      const dy=b.y-a.y,dz=b.z-a.z,ey=c.y-a.y,ez=c.z-a.z,d=dy*ez-dz*ey
      if(Math.abs(d)>1e-10)sides.push({a,b,c,dy,dz,ey,ez,d})
    }
    assert.ok(sides.length>40)
    return p=>{
      if(p.y>1.1)return false
      let count=0
      for(const {a,b,c,dy,dz,ey,ez,d} of sides){
        const u=((p.y-a.y)*ez-(p.z-a.z)*ey)/d,v=((p.z-a.z)*dy-(p.y-a.y)*dz)/d
        if(u>=0&&v>=0&&u+v<=1&&a.x+u*(b.x-a.x)+v*(c.x-a.x)>p.x)count++
      }
      return (count&1)!==0
    }
  }
  assert.fail('missing timber instance')
}
test('the actual Rua de Roma trunk clears the whole resident during impact, rest and rise',t=>{
  const {buildings}=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
  const g=createFurnishings(buildings)
  try{
    const tree=g.colliders.find(b=>b.x===27.75&&Math.abs(b.z+8.376)<.001)
    assert.ok(tree)
    const boxes=[{...tree,timber:stem(g,tree)}]
    const prior=report(capture({boxes,support:false})),rows=capture({boxes}),now=report(rows)
    t.diagnostic(JSON.stringify({prior,now}))
    assert.ok(prior.clip>50&&prior.bark>20,'control does not reproduce the collision')
    stable(rows)
    assert.ok(now.box>.012&&now.bark===0,'hand or head through the trunk')
    assert.ok(now.brace<.008&&now.sole<.008,'sliding after deflection')
  }finally{g.dispose()}
})
test('a broad wall redirects the landing only behind the incoming stance, preserving height and heading',t=>{
  const wall={x:x+.1,z:z+.94,width:6,depth:.18,yaw:.11,base:y,height:3}
  const rows=capture({boxes:[wall]}),now=report(rows)
  t.diagnostic(JSON.stringify(now))
  stable(rows)
  assert.ok(now.box>.012,'resident through the wall')
  const clear=capture(),unrelated=capture({boxes:[{...wall,z:z-.94},{...wall,base:y+2},{...wall,height:0}]})
  assert.deepEqual(unrelated.map(r=>r.pelvis),clear.map(r=>r.pelvis))
})

test('a close wall stops the flung arm and rising shoulder at its near face, including oblique approaches',t=>{
  const stats={worst:Infinity,maxStep:0,maxTurn:0,hand:0,shoe:0}
  for(const angle of [-.45,0,.45,.6])for(const distance of [.53,.65,.77]){
    const wall={x:x+distance*Math.sin(angle),z:z+distance*Math.cos(angle),width:6,depth:.18,
      yaw:angle,base:y,height:3,plane:true}
    const rows=capture({boxes:[wall]}),m=report(rows)
    stats.worst=Math.min(stats.worst,m.box)
    stats.maxStep=Math.max(stats.maxStep,m.step)
    stats.maxTurn=Math.max(stats.maxTurn,m.turn)
    stats.hand=Math.max(stats.hand,m.brace)
    stats.shoe=Math.max(stats.shoe,m.sole)
    assert.ok(m.heel<.11&&m.stepIn<.10,'a wall should not pull either heel across the pavement')
    stable(rows)
  }
  t.diagnostic(JSON.stringify(stats))
  assert.ok(stats.worst>.012,'penetrated the wall')
  assert.ok(stats.hand<.008&&stats.shoe<.008,'support lost as the body met the wall')
})
