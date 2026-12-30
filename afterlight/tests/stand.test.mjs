import test from 'node:test'
import assert from 'node:assert/strict'
import {Object3D,Quaternion,Vector3} from 'three'
import {stand} from '../src/actors/stand.ts'

const up=new Vector3(0,1,0)
const facing=o=>{const f=new Vector3(0,0,1).applyQuaternion(o.quaternion);return Math.atan2(f.x,f.z)}
const apart=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))

test('someone who stepped out of a car facing any way then faces where they aim',()=>{
  for(let car=-3.1;car<3.14;car+=.2)for(let aim=-3.1;aim<3.14;aim+=.4){
    const root=new Object3D()
    // What the door animation leaves behind.
    root.quaternion.copy(new Quaternion().setFromAxisAngle(up,car))
    stand(root,aim)
    assert.ok(apart(facing(root),aim)<1e-6,`car ${car.toFixed(1)} aim ${aim.toFixed(1)} faced ${facing(root).toFixed(2)}`)
  }
})
