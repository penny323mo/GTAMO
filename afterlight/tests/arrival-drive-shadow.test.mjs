import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Scene,Vector3,Vector4} from 'three'
import {prepareArrivalView} from '../src/render/arrival-view.ts'

for(const gl of [false,true])for(const fail of [false,true]){
 test('drive depth prewarm after light initialisation '+(gl?'WebGL2':'WebGPU')+' fail='+fail,()=>{
  const camera=new PerspectiveCamera(60,1.54,.055,6200),scene=new Scene()
  const sample=new Group(),focus=new Vector3(3,1,5),attached=[]
  const rect=new Vector4(1,2,3,4),clip=rect.clone()
  let scissors=false
  const renderer={
   isWebGLRenderer:gl,getScissor:v=>v.copy(clip),getScissorTest:()=>scissors,setScissorTest:t=>{scissors=t},
   setScissor:(...v)=>{if(v.length===1)clip.copy(v[0]);else clip.set(...v)},
   render(){
    assert.equal(scissors,true)
    assert.deepEqual(clip.toArray(),[0,0,1,1])
    attached.push(sample.parent===scene)
    if(fail&&attached.length===2)throw Error('device lost during second warm view')
   }
  }
  const warm=()=>prepareArrivalView({renderer,camera,scene},focus,()=>{},sample)
  if(fail)assert.throws(warm,/device lost/)
  else warm()
  assert.deepEqual(attached,fail?[true,gl]:[true,gl,false])
  assert.equal(sample.parent,null)
  assert.deepEqual(scene.children,[])
  assert.ok(clip.equals(rect))
  assert.equal(scissors,false)
 })
}
