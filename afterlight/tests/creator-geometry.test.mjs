import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {tailor} from '../src/actors/body.ts'
import {originalLook} from '../src/actors/appearance.ts'

const {root}=actor(baseHeight)
const editor=tailor(root)
const parts=['BodySkin','Polo','Trousers','CourierCanvas','CourierMetal','CourierInlay','Stitch']
const records=Object.fromEntries(parts.map(k=>{
  const p=root.getObjectByName(k).geometry.attributes.position.array
  return [k,{p,ref:p.slice()}]
}))
const slim={...originalLook,build:-100,shoulders:-100}
const heavy={...originalLook,build:100,shoulders:100,muscle:100}
function displacement(key,filter){
  const {p,ref}=records[key]
  let n=0,largest=0
  for(let i=0;i<p.length;i+=3){
    if(!filter(Math.abs(ref[i]),ref[i+1],ref[i+2]))continue
    n++
    largest=Math.max(largest,Math.hypot(p[i]-ref[i],p[i+1]-ref[i+1],p[i+2]-ref[i+2]))
  }
  assert.ok(n>=10,key+' measurement has a real population')
  return largest
}
for(const [name,look] of Object.entries({slim,heavy})){
  test(name+' retains hands, watch, neck and ankle geometry in bind space',()=>{
    editor.fit(look)
    for(const key of ['BodySkin','CourierCanvas','CourierMetal','CourierInlay']){
      assert.equal(displacement(key,a=>a>.431),0,key+' fingertips and watch')
    }
    assert.equal(displacement('BodySkin',(_,y)=>y>1.515),0)
    assert.equal(displacement('Trousers',(_,y)=>y<.175),0)
    assert.ok(displacement('Polo',(_,y)=>y>=.98&&y<1.08)>.023)
  })
}
test('switching between extremes never accumulates deformation or bone offsets',()=>{
  editor.fit(heavy)
  const out=parts.map(k=>records[k].p.slice())
  const arm=root.getObjectByName('LeftArm')
  const x=arm.position.x
  editor.fit(slim);editor.fit(originalLook)
  assert.ok(arm.position.x<x)
  for(const key of parts)assert.deepEqual(records[key].p,records[key].ref,key)
  editor.fit(heavy);editor.align()
  assert.equal(arm.position.x,x)
  for(const [i,key] of parts.entries())assert.deepEqual(records[key].p,out[i],key)
  editor.fit(originalLook)
})

test('every cut of the neck is continuous and the jaw and nape follow the head bone',async()=>{
  const {Ray,Vector3}=await import('three')
  const body=root.getObjectByName('BodySkin'),g=body.geometry
  const {position:p,skinIndex:joint,skinWeight:weight}=g.attributes
  const points=Array.from({length:p.count},(_,i)=>new Vector3().fromBufferAttribute(p,i))
  for(const [name,n] of [['Skin',17],['Nape',12]]){
    const a=root.getObjectByName(name).geometry.attributes.position
    const ring=new Set()
    for(let j=0;j<a.count;j++){
      const v=new Vector3().fromBufferAttribute(a,j)
      const id=points.findIndex(x=>x.distanceToSquared(v)<1e-12)
      if(id<0)continue
      assert.equal(body.skeleton.bones[joint.getX(id)].name,'Head')
      assert.equal(weight.getX(id),1)
      ring.add(id)
    }
    assert.ok(ring.size>=n,name+' joined vertices '+ring.size)
  }
  const triangles=[],ids=g.index.array,hit=new Vector3()
  for(let i=0;i<ids.length;i+=3){
    const t=[points[ids[i]],points[ids[i+1]],points[ids[i+2]]]
    if(t.some(v=>v.y>1.49))triangles.push(t)
  }
  for(const y of [1.496,1.502,1.51,1.517,1.529,1.541,1.55])for(let j=0;j<72;j++){
    const a=j/72*Math.PI*2
    const r=new Ray(new Vector3(0,y,.025),new Vector3(Math.cos(a),0,Math.sin(a)))
    assert.ok(triangles.some(t=>r.intersectTriangle(...t,false,hit)),y+' gap '+j)
  }
})

test('the armpit remains under the sleeve at full muscle and shoulder width',async()=>{
  const {Raycaster,Vector3,DoubleSide}=await import('three')
  const {root:figure,rig}=actor(baseHeight)
  const edit=tailor(figure)
  const polo=figure.getObjectByName('Polo'),skin=figure.getObjectByName('BodySkin')
  const position=skin.geometry.attributes.position
  const base=position.array.slice()
  const initialSide=polo.material.side
  const ray=new Raycaster(new Vector3(),new Vector3(),0,2)
  const hits=[]
  try{
    edit.fit(heavy);rig.reset();edit.align()
    rig.pose({action:'idle',speed:0,time:0})
    figure.updateMatrixWorld(true)
    polo.material.side=DoubleSide
    polo.computeBoundingSphere()
    const centers=[]
    for(let i=0;i<position.count;i++){
      const x=Math.abs(base[i*3]),y=base[i*3+1]
      if(x>.18&&x<.30&&y>1.29&&y<1.345)centers.push(i)
    }
    assert.ok(centers.length>10)
    for(const i of centers){
      const v=skin.getVertexPosition(i,new Vector3())
      ray.ray.origin.copy(v)
      for(const yaw of [-.25,0,.25]){
        ray.ray.direction.set(Math.sin(yaw),.05,Math.cos(yaw)).normalize()
        if(!ray.intersectObject(polo,false).length)hits.push([i,yaw])
      }
    }
    assert.deepEqual(hits,[])
  }finally{
    polo.material.side=initialSide
    edit.fit(originalLook)
  }
})
