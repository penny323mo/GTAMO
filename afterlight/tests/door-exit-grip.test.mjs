import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scene} from './exit-slope-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {Box3,Matrix4,Triangle,Vector3} from 'three'
await Physics.init()

// Evaluate every hand-weighted vertex against the vehicle's moving triangles.
// Work in the local frame of the hinge to exclude static bodywork.
const tmp=new Vector3(),undo=new Matrix4()
const mesh=(m,select)=>{
 const g=m.geometry,att=g.attributes.skinIndex
 const vertices=[],ids=[],tr=[]
 for(let i=0;i<att.count;i++)if([0,1,2,3].some(k=>g.attributes.skinWeight.getComponent(i,k)>0&&select(m.skeleton.bones[att.getComponent(i,k)].name))){vertices[i]=new Vector3();ids.push(i)}
 const indexed=g.index
 for(let i=0;i<indexed.count;i+=3){
  const abc=[0,1,2].map(d=>vertices[indexed.getX(i+d)])
  if(abc.every(p=>p))tr.push(new Triangle(...abc))
 }
 return {m,vertices,ids,tr,box:new Box3(),refresh(root){
  undo.copy(root.matrixWorld).invert()
  this.box.makeEmpty()
  for(const i of ids){const p=m.getVertexPosition(i,vertices[i]).applyMatrix4(m.matrixWorld).applyMatrix4(undo);this.box.expandByPoint(p)}
  return this
 }}
}
const distance=(hand,panels)=>{
 let min=Infinity
 for(const panel of panels){
  const b=new Box3()
  for(const tri of panel.tr){
   b.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c)
   if(b.max.x+min<hand.box.min.x||b.min.x-min>hand.box.max.x||b.max.y+min<hand.box.min.y||b.min.y-min>hand.box.max.y||b.max.z+min<hand.box.min.z||b.min.z-min>hand.box.max.z)continue
   for(const i of hand.ids){
    const p=hand.vertices[i]; if(b.distanceToPoint(p)>min)continue
    min=Math.min(min,tri.closestPointToPoint(p,tmp).distanceTo(p))
   }
  }
 }
 return min
}

for(const height of [1.55,1.785669,1.98]){
  test('right palm starts the inner release and pushes the real trailing edge at '+height,t=>{
    const x=scene({height}),{rig,car}=x
    t.after(x.close)
    const leaf=car.root.getObjectByName('door')
    const hand=mesh(rig.root.getObjectByName('BodySkin'),name=>name.startsWith('RightHand'))
    const panels=['body','glazing'].map(k=>mesh(car.root.getObjectByName(k),n=>n==='door'))
    assert.ok(hand.ids.length>=1600&&panels.every(m=>m.tr.length>0))
    const push=[],release=[]
    for(let k=1;k<=85;k++){
      x.step();x.draw(k/60)
      if(!(k>=10&&k<=15||k>=74&&k<=80))continue
      panels.forEach(g=>g.refresh(leaf));hand.refresh(leaf)
      const gap=distance(hand,panels)
      ;(k<20?release:push).push(gap)
    }
    t.diagnostic(JSON.stringify({height,inner:release.map(d=>Math.round(d*1000)),outer:push.map(d=>Math.round(d*1000))}))
    assert.ok(release.every(d=>d<.015)&&push.every(d=>d<.015))
    assert.ok(Math.min(...release)<.006&&Math.min(...push)<.006)
  })
  for(const steer of [-.59,0,.59])test('exit from a stopped car at '+height+' m, steering '+steer,t=>{
    const x=scene({height,steer})
    t.after(x.close)
    let last=x.before,move=0,when
    for(let k=1;k<=97;k++){
      x.step()
      const {pos}=x.draw(k/60)
      const d=pos.map((p,i)=>p.distanceTo(last[i]))
      const max=Math.max(...d)
      if(max>move){move=max;when=[k,d.indexOf(max)]}
      last=pos
    }
    t.diagnostic(JSON.stringify({height,steer,move,when}))
    assert.ok(move<.125)
  })
}
