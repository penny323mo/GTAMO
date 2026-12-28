import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Vector3,Matrix4} from 'three'
import {scene,nums} from './exit-slope-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
await Physics.init()

// Cabin-local lower surface of the swept saloon roof, followed by
// the raked front glass. Check the reference glass grid at the same x.
function height(x,z){
 if(z<.203)return 1.378+(.203-z)*.007/.609
 if(z<.47)return 1.378-(z-.203)*.052/.267
 if(z<=.531)return 1.326-(z-.47)*.034/.061
 let t=Math.max(0,Math.min(1,(.971-z)/.494)),crown=0
 for(let n=0;n<4;n++){
  crown=1-(x/(.825-.15*t))**2
  t=Math.max(0,Math.min(1,(.971+crown*(.056+.023*4*t*(1-t))+.009*4*t*(1-t)-z)/.494))
 }
 return .944+.423*t+.016*crown+.005*4*t*(1-t)
}
for(const h of [1.55,1.785669,1.86,1.92,1.98]){
 test('the actual hair and head clear the front roof seam and screen at '+h,t=>{
  const s=scene({height:h}),skins=[],v=new Vector3(),inv=new Matrix4().copy(s.car.root.matrixWorld).invert()
  t.after(s.close)
  s.rig.root.traverse(o=>{if(o.isSkinnedMesh)skins.push(o)})
  let peak=-Infinity,which,frames=0,count=0
  for(let k=0;k<=55;k++){
   if(k){s.step();s.draw(k/60)}
   let found=false
   for(const body of skins){
    for(let j=0;j<body.geometry.attributes.position.count;j++){
     body.getVertexPosition(j,v).applyMatrix4(body.matrixWorld).applyMatrix4(inv)
     if(v.x<-.67||v.x>.67||v.z<-.4||v.z>.96||v.y<1.14)continue
     found=true
     const delta=v.y-height(v.x,v.z)
     if(delta>peak){peak=delta;which=[k,body.name,...nums(v)]}
     if(delta>0)count++
    }
   }
   if(found)frames++
  }
  t.diagnostic(JSON.stringify({h,frames,count,peak:Math.round(peak*1000),which}))
  assert.ok(frames>=31)
  assert.ok(peak<=0,'the roof and windscreen must clear the head')
 })
}
