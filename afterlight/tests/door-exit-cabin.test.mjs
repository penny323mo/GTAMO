import {test} from 'node:test'
import assert from 'node:assert/strict'
import {scene,nums} from './exit-slope-fixture.mjs'
import {Physics} from '../src/sim/physics.ts'
import {Vector3,Matrix4} from 'three'
await Physics.init()

// The bevel and seat sections follow chassis.shell and saloon.cabin.
// The upper face of the soft seat can compress. Floor and dashboard can't.
const v=new Vector3()
const shell=(cx,cy,cz,w,h,d,r)=>{
 const W=w*.5,H=h*.5,D=d*.5,R=Math.min(r,.8*W,.8*D,.8*H),C=.7*R
 return (p)=>{
  const X=Math.abs(p.x-cx),Y=Math.abs(p.y-cy),Z=Math.abs(p.z-cz)
  if(X>=W||Y>=H||Z>=D)return 0
  const bevel=Math.max(0,(Y-H+.6*R)*(.5/.6)),a=W-bevel-X,b=D-bevel-Z
  return Math.min(H-Y,a*.76,b*.76,(a+b-C)*.46)
 }
}
const shells={
 cushion:shell(-.409,.398,.144,.601,.109,.501,.048),headrest:shell(-.409,1.068,.144-.293,.316,.163,.138,.054),
 dash:shell(0,.807,.762,1.59,.237,.332,.085),console:shell(0,.501,.071,.193,.275,.807,.052),
 floor:shell(0,.358,0,1.657,.072,1.991,.023),
 back:p=>{
  if(p.y<=.416||p.y>=.967)return 0
  const hi=p.y>.873, t=hi?(p.y-.873)/.094:(p.y-.416)/.457
  const cx=-.409,cz=.144-(hi?.285+.006*t:.21+.075*t),w=hi?.255-.049*t:.285-.03*t,d=hi?.09-.016*t:.085+.005*t
  const u=(p.x-cx)/w,r=(p.z-cz)/d,rad=Math.hypot(u,r)
  return Math.min(p.y-.416,.967-p.y,d*(.94-rad))
 }
}
const focus=Object.entries(shells)
for(const height of [1.55,1.785669,1.98]){
  test('seat, bag, legs and hands clear the hard cabin interior at '+height,t=>{
    const x=scene({height}),{rig,car}=x,skins=[]
    t.after(x.close)
    rig.root.traverse(n=>{if(n.isSkinnedMesh)skins.push(n)})
    const inverse=new Matrix4().copy(car.root.matrixWorld).invert()
    const max={floor:0,console:0,dash:0,back:0,cushion:0,headrest:0}
    const info={}
    for(let k=0;k<=66;k++){
      if(k){x.step();x.draw(k/60)}
      for(const m of skins){
        for(let i=0;i<m.geometry.attributes.position.count;i++){
          m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).applyMatrix4(inverse)
          if(v.x< -1||v.y>1.2||v.y<.3||v.z>.95||v.z<-.31)continue
          for(const [key,depth] of focus){
            const d=depth(v)
            if(!(d>max[key]))continue
            max[key]=d;info[key]=[k,m.name,...nums(v),Math.round(d*1e3)]
          }
        }
      }
    }
    t.diagnostic(JSON.stringify({height,info}))
    for(const part of ['floor','dash','headrest','console'])assert.ok(max[part]<.002,part+' intersects the occupant')
    for(const part of ['cushion','back'])assert.ok(max[part]<.03,part+' needs more than 30 mm compression')
  })
}
