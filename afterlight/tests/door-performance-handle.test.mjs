import assert from 'node:assert/strict'
import test from 'node:test'
import {Vector3} from 'three'
import {actor,baseHeight} from './height-fixture.mjs'
import {createDoorPull,pullLocal,doorSwing} from '../src/actors/door-pull.ts'
import {createDriverExit} from '../src/actors/driver-exit.ts'
import {createPerson} from '../src/actors/person.ts'
import {createVehicle} from '../src/actors/vehicle.ts'

// Actual chrome is a 14 mm tube, 156 mm long. Compute minimum distance
// from the visible hand mesh to its surface in the moving leaf's own frame.
for(const height of [1.55,baseHeight,1.98])test('reach, grip, open and release the saloon latch at '+height+' m',t=>{
  const {rig:a}=actor(height),driver=createPerson({variant:0}),car=createVehicle('car')
  const exit=createDriverExit(driver),overlay=createDoorPull(a),door=car.root.getObjectByName('door')
  car.root.add(driver.root)
  t.after(()=>{a.dispose();driver.dispose();car.dispose()})
  const skins=[],v=new Vector3()
  a.root.traverse(m=>{if(m.isSkinnedMesh)skins.push(m)})
  let contact,firstTurn,previous,peak=0,held=0,clips=0,first
  for(let k=0;k<=99;k++){
    const u=k/99,open=doorSwing(u),p=pullLocal(u)
    assert.ok(open>=0&&open<=1)
    if(k>=20)assert.equal(open,1)
    car.pose({distance:0,steer:0,door:open})
    if(door.rotation.y>.0001)firstTurn??=k
    exit.apply(u);car.root.updateMatrixWorld(true)
    a.root.position.set(p.x,0,p.z);a.root.rotation.y=p.yaw
    a.pose({action:'idle',speed:0,time:k/60})
    overlay.apply(u,driver,open);a.root.updateMatrixWorld(true)
    const hand=a.root.getObjectByName('RightHandMiddle1').getWorldPosition(new Vector3())
    if(previous)peak=Math.max(peak,hand.distanceTo(previous))
    previous=hand
    if(k>30)continue
    const inverse=door.matrixWorld.clone().invert()
    let gap=Infinity
    for(const m of skins)for(let i=0;i<m.geometry.attributes.position.count;i++){
      m.getVertexPosition(i,v).applyMatrix4(m.matrixWorld).applyMatrix4(inverse).add(door.position)
      const {x,y,z}=v
      const panel=y>.315&&y<.936&&x>-.909&&x<-.772&&z>-.082&&z<.961
      const glass=y>=.936&&y<1.36&&Math.abs(x+.837-(y-.952)*.39)<.015&&z>-.087&&z<.963-(y-.952)*1.23
      if(panel||glass){clips++;first??={k,name:m.name,x,y,z}}
      if(m.name==='BodySkin')gap=Math.min(gap,Math.hypot(x+.925,y-.801,Math.max(0,Math.abs(z-.147)-.078))-.014)
    }
    if(gap<=.014){contact??=k;held++}
  }
  const report={height,contact,firstTurn,held,peak,clips,first}
  t.diagnostic(JSON.stringify(report))
  assert.ok(contact<firstTurn&&firstTurn<=8&&held>=4&&peak<.145)
  assert.equal(clips,0)
})
