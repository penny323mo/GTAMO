import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Matrix4,PerspectiveCamera,Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {tailor} from '../src/actors/body.ts'
import {baseLook} from '../src/actors/appearance.ts'
import {editDetail,frameEditor} from '../src/render/frame-editor.ts'

const {root,rig}=actor(baseHeight)
const joint=rig.joints.head
const inverse=joint.matrixWorld.clone().invert()
const cuts=[]
function points(name){
  const p=root.getObjectByName(name).geometry.attributes.position
  return Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i).applyMatrix4(inverse))
}
cuts.push(points('Hair'))
const raw=readFileSync('public/assets/cuts.glb'),len=raw.readUInt32LE(12)
const meta=JSON.parse(raw.subarray(20,20+len))
for(const mesh of meta.meshes){
  const a=meta.accessors[mesh.primitives[0].attributes.POSITION]
  const buf=meta.bufferViews[a.bufferView]
  assert.equal(a.type,'VEC3')
  assert.equal(a.componentType,5126)
  const data=new Float32Array(raw.buffer,raw.byteOffset+28+len+(a.byteOffset||0)+(buf.byteOffset||0),a.count*3)
  cuts.push(Array.from({length:a.count},(_,i)=>new Vector3().fromArray(data,i*3)))
}
const face=[...points('Skin'),...points('Ears')]
const fit=tailor(root)
const devices=[
  [1440,900,936,900],[390,844,390,388],[844,390,464,390],
  [320,568,320,256],[768,1024,768,489],[1024,1366,614,1366],
]
const camera=new PerspectiveCamera(26,1,.025,36),p=new Vector3()
function project(width,height,pane,part,angle,zoom){
  const detail=editDetail(part)
  root.rotation.y=0;rig.reset();fit.fit(baseLook)
  rig.pose({speed:0,action:'idle',time:0})
  root.rotation.y=angle;root.updateMatrixWorld(true)
  frameEditor(camera,width,height,pane,zoom,root.scale.y,angle,0,...detail)
  camera.updateProjectionMatrix();camera.updateMatrixWorld()
  const m=camera.projectionMatrix.elements
  assert.ok(Math.abs(m[0]*width-m[5]*height)<.0001,'round pupils must stay round')
  return camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
}
test('all six hair silhouettes and jawlines fit the creator pane from its preset views',()=>{
  assert.equal(cuts.length,6)
  const pts=cuts.flat().concat(face)
  const focus={eyes:0,nose:-.62,ears:-1.34,mouth:-.16,hair:-.33,face:-.16,profile:-Math.PI*.5,back:-Math.PI}
  let checked=0
  const misses=[]
  for(const [w,h,pw,ph] of devices){
    const pane={x:0,y:0,width:pw,height:ph}
    for(const [part,angle] of Object.entries(focus))for(const tall of [1.55,1.98]){
      root.scale.setScalar(tall/baseHeight)
      const m=project(w,h,pane,part,angle,1).multiply(joint.matrixWorld)
      let left=1,top=1,right=0,bottom=0
      for(const v of pts){
        p.copy(v).applyMatrix4(m)
        const x=(p.x+1)*w/(2*pw),y=(1-p.y)*h/(2*ph)
        left=Math.min(left,x);top=Math.min(top,y)
        right=Math.max(right,x);bottom=Math.max(bottom,y)
      }
      checked++
      if(left<.015||right>.985||top<.10||bottom>.865||bottom-top<.4)
        misses.push([w,h,part,tall,...[left,right,top,bottom].map(x=>x.toFixed(3))])
    }
  }
  assert.equal(checked,96)
  assert.equal(misses.length,0,JSON.stringify({count:misses.length,first:misses.slice(0,7)}))
})
test('full body view keeps both soles above the action row with the tallest height',()=>{
  const shoes=root.getObjectByName('Trainers')
  for(const [w,h,pw,ph] of devices){
    root.scale.setScalar(1.98/baseHeight)
    const m=project(w,h,{x:0,y:0,width:pw,height:ph},'body',-.25,0)
    const full=new Matrix4().multiplyMatrices(m,shoes.matrixWorld)
    let floor=0
    for(let i=0;i<shoes.geometry.attributes.position.count;i++){
      shoes.getVertexPosition(i,p).applyMatrix4(full)
      floor=Math.max(floor,(1-p.y)*h*.5)
    }
    const bar=ph<300?50:ph<470?56:72
    assert.ok(floor<=ph-bar,JSON.stringify({w,h,pw,ph,floor,bar}))
  }
})
