import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {createVehicle} from '../src/actors/vehicle.ts'
// Straight at the tail and the nose: whatever hides the number plate is a fault.
function seen(car,end){
  const body=car.root.getObjectByName('body'),ray=new Raycaster();let hit=0,all=0
  car.root.updateMatrixWorld(true)
  const c=body.geometry.getAttribute('color'),at=body.geometry.userData.stiff.find(s=>s[4]*end>0),[x0,y]=[at[2],at[3]]
  for(let x=-.22;x<=.221;x+=.02)for(let v=-.05;v<=.051;v+=.02){
    ray.set(new Vector3(x0+x,y+v,end*5),new Vector3(0,0,-end));const h=ray.intersectObject(body)[0];all++
    // The plate and its letters are the only black or near-white surfaces here.
    if(h){const r=c.getX(h.face.a),g=c.getY(h.face.a),b=c.getZ(h.face.a);if(Math.max(r,g,b)-Math.min(r,g,b)<.05)hit++}
  }
  return hit/all
}
test('a dented tail or nose keeps its number plate on the outside',()=>{
  for(const end of [-1,1]){
    const fresh=createVehicle('car',0xc02020);assert.ok(seen(fresh,end)>.95,'new '+seen(fresh,end));fresh.dispose()
    for(const x of [-.6,-.3,0,.35,.6])for(const depth of [.08,.2,.42]){
      const car=createVehicle('car',0xc02020);car.crush(x,.62,end*2.2,0,-end,depth);car.crush(-x*.5,.62,end*2.1,0,-end,depth*.6)
      const s=seen(car,end);assert.ok(s>(depth>.4?.8:.85),`end ${end} x ${x} depth ${depth}: ${s.toFixed(2)}`);car.dispose()
    }
  }
})
