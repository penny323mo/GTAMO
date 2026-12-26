import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {baseLook,builds} from '../src/actors/appearance.ts'
import {tailor} from '../src/actors/body.ts'
import {inkMaterial} from '../src/actors/ink.ts'

const {root,rig}=actor(baseHeight)
const cut=tailor(root)
const point=name=>root.getObjectByName(name).getWorldPosition(new Vector3())
const skinBox=(id,select=()=>true)=>{
  const mesh=root.getObjectByName(id),box=new Box3(),p=new Vector3()
  for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    mesh.getVertexPosition(i,p)
    if(select(p))box.expandByPoint(p)
  }
  return box.getSize(p)
}
function apply(patch){
  rig.reset();cut.fit({...baseLook,...patch})
  rig.pose({action:'idle',speed:0,time:0});root.updateMatrixWorld(true)
  const polo=skinBox('Polo'),ears=skinBox('Ears'),face=skinBox('Skin',p=>p.z>.08||p.y>1.6)
  return {width:polo.x,ratio:polo.x/ears.x,heads:baseHeight/face.y}
}
test('bound character has a consistent adult head and shoulder silhouette across the slider cube',()=>{
  const a=apply(baseLook)
  assert.ok(a.heads>=7.15&&a.heads<=7.88,JSON.stringify(a))
  assert.ok(a.ratio>=2.48&&a.ratio<=2.77,JSON.stringify(a))
  for(const build of [-100,0,100])for(const shoulders of [-100,0,100])for(const muscle of [0,50,100]){
    const p=apply({build,shoulders,muscle})
    assert.ok(p.ratio>=2.14&&p.ratio<=3.09&&p.width<=.607,
      JSON.stringify({build,shoulders,muscle,...p}))
  }
  assert.deepEqual(apply(baseLook),a)
})
test('the four body presets and every shoulder position still make distinct silhouettes',()=>{
  const checks=builds.map(b=>apply(b).width)
  assert.ok(Math.max(...checks)-Math.min(...checks)>.065,JSON.stringify(checks))
  const widths=[-100,-50,0,50,100].map(shoulders=>apply({shoulders}).width)
  for(let j=1;j<widths.length;j++)assert.ok(widths[j]-widths[j-1]>.004,JSON.stringify(widths))
})
test('a relaxed hand follows the forearm when standing, walking and running',()=>{
  for(const [action,speed] of [['idle',0],['walk',2.2],['run',5.4]])for(let j=0;j<32;j++){
    rig.reset();cut.align()
    rig.pose({action,speed,time:j/32,phase:j/32});root.updateMatrixWorld(true)
    for(const s of ['Left','Right']){
      const wrist=point(s+'Hand')
      const fore=wrist.clone().sub(point(s+'ForeArm'))
      const palm=point(s+'HandMiddle1').sub(wrist)
      const angle=fore.angleTo(palm)*180/Math.PI
      assert.ok(angle<=(action==='run'?12:9),JSON.stringify({action,s,j,angle}))
    }
  }
})
test('exposed skin has a diffuse light response, face ink stays unlit',()=>{
  for(const name of ['BodySkin','Skin','Ears','Nape','Eyelashes','Iris']){
    const obj=root.getObjectByName(name)
    obj.material=obj.material.clone()
    inkMaterial(obj)
    assert.equal(!!obj.material.isMeshBasicMaterial,['Eyelashes','Iris'].includes(name),name)
  }
})
test('forearm volume tracks build and muscle but pinches back to the same watch fit',()=>{
  const skin=root.getObjectByName('BodySkin'),p=skin.geometry.attributes.position
  const radial=[]
  const elbow=new Vector3(.35829,1.21,.00751),axis=new Vector3(.13479,-.12713,.18958)
  for(let i=0;i<p.count;i++){
    const d=new Vector3().fromBufferAttribute(p,i).sub(elbow)
    const u=d.dot(axis)/axis.lengthSq()
    if(d.addScaledVector(axis,-u).length()>.054)continue
    if((u>.35&&u<.56)||(u>.82&&u<.91))radial.push({i,wrist:u>.82})
  }
  function measure(build,muscle){
    apply({build,muscle})
    const a=point('LeftForeArm'),axis=point('LeftHand').sub(a).normalize()
    const radii=[[],[]]
    for(const {i,wrist} of radial){
      const v=skin.getVertexPosition(i,new Vector3()).sub(a)
      radii[+wrist].push(v.addScaledVector(axis,-v.dot(axis)).length())
    }
    return radii.map(r=>{assert.ok(r.length>=8);return r.reduce((x,y)=>x+y)/r.length})
  }
  const [arm,watch]=measure(-100,0),[wide,same]=measure(100,100)
  assert.ok(wide/arm>1.14&&wide/arm<1.34,JSON.stringify({arm,wide}))
  assert.ok(Math.abs(same-watch)<.0001,JSON.stringify({watch,same}))
})
test('both the covered bicep and exposed upper arm gain actual volume with the muscle slider',()=>{
  const skin=root.getObjectByName('BodySkin'),p=skin.geometry.attributes.position
  const elbow=new Vector3(.35829,1.21,.00751)
  const shoulder=new Vector3(.18959,1.403,.00977)
  const arm=elbow.clone().sub(shoulder),samples=[[],[]]
  for(let i=0;i<p.count;i++){
    const d=new Vector3().fromBufferAttribute(p,i).sub(shoulder)
    const u=d.dot(arm)/arm.lengthSq()
    if(u<.25||u>.85||d.addScaledVector(arm,-u).length()>.068)continue
    samples[u<.6?0:1].push(i)
  }
  function sizes(build,shoulders,muscle){
    apply({build,shoulders,muscle})
    const start=point('LeftArm'),axis=point('LeftForeArm').sub(start).normalize()
    return samples.map(ids=>{
      assert.ok(ids.length>25)
      let sum=0
      for(const i of ids){
        const delta=skin.getVertexPosition(i,new Vector3()).sub(start)
        sum+=delta.addScaledVector(axis,-delta.dot(axis)).length()
      }
      return sum/ids.length
    })
  }
  for(const b of [-100,0,100])for(const s of [-100,0,100]){
    const low=sizes(b,s,0),mid=sizes(b,s,50),top=sizes(b,s,100)
    for(const j of [0,1]){
      assert.ok(low[j]<mid[j]&&mid[j]<top[j]&&top[j]/low[j]>1.035,JSON.stringify({b,s,j,low,mid,top}))
    }
  }
})
