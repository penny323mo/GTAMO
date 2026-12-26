import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {createPlaza} from '../src/roma/plaza.ts'
import {crossings,plazaDeck} from '../src/roma/plaza-profile.ts'

test('the two red branches finish at the west edge instead of cutting across the limestone walkway',()=>{
 const root=createPlaza()
 try{
  const bridge=root.getObjectByName('park · crossings')
  root.updateMatrixWorld(true)
  const {position:p,color:c}=bridge.geometry.attributes
  const [trunk]=crossings
  let red=0
  for(let i=0;i<p.count;i++){
    if(c.getY(i)/c.getX(i)>.45)continue
    red++
    const d=-(p.getX(i)-trunk.p[0])*trunk.v+(p.getZ(i)-trunk.p[1])*trunk.u
    assert.ok(d>=trunk.width*.5-.0001,'side paving inside main bridge '+d)
  }
  assert.ok(red>160)
  const caster=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  for(const s of crossings.slice(1,3))for(let i=1;i<200;i++){
    const [x,z]=s.at(i/200)
    const y=plazaDeck(x,z)
    caster.ray.origin.set(x,3,z)
    const hit=caster.intersectObject(bridge,false)[0]
    assert.ok(hit&&Math.abs(hit.point.y-y)<.008,'grade '+s.id+' '+i)
  }
 }finally{root.dispose()}
})
