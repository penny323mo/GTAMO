import test from 'node:test'
import assert from 'node:assert/strict'
import {actor,baseHeight} from './height-fixture.mjs'
import {createPerson} from '../src/actors/person.ts'
import {createEncounterPose} from '../src/actors/encounter-pose.ts'
import {strikeProbe} from '../src/actors/strike-probe.ts'
import {pose} from '../src/life/encounters-pose.ts'

test('skin contact diagnostics measure an actual held pose, then reject a displaced resident',()=>{
  const h=actor(baseHeight).rig,b=createPerson({variant:4}),overlay=createEncounterPose(h)
  const p=pose('strike',0,10,10,5,15)
  try{
    b.root.rotation.y=Math.PI
    b.root.position.z=1.064
    h.pose({time:0,action:'idle',speed:0});b.pose({time:0,action:'idle',speed:0})
    overlay.apply(.2,p)
    h.root.updateMatrixWorld(true);b.root.updateMatrixWorld(true)
    const state=strikeProbe(h,b,p)
    assert.ok(state.surface.vertices>1000&&state.surface.triangles>0)
    assert.ok(Number.isFinite(state.surface.gap)&&state.surface.gap<.023,JSON.stringify(state.surface))
    assert.equal(strikeProbe(h,b,pose('strike',0,5,10,5,15)).surface,undefined)
    b.root.position.z+=.58;b.root.updateMatrixWorld(true)
    const away=strikeProbe(h,b,p)
    assert.equal(away.surface.gap,null)
    assert.ok(away.surface.knuckle>.48)
    assert.deepEqual(away.knuckle,state.knuckle)
  }finally{h.dispose();b.dispose()}
})
