import assert from 'node:assert/strict'
import {Vector3} from 'three'

// Read the skinned tread, not just the solver's target. Keep every vertex
// in the same order so turning a shoe about one fixed toe still registers.
export function residentTread(rig){
 const mesh=rig.joints.pelvis.parent,feet=['L','R'].map(side=>({side}))
 let geometry
 return ground=>{
  rig.root.updateMatrixWorld(true)
  // LOD swaps the vertex buffer but keeps the skeleton. Compare ankles
  // across the swap and start a fresh run of like-for-like tread samples.
  const changed=geometry!==undefined&&geometry!==mesh.geometry
  if(geometry!==mesh.geometry){
   geometry=mesh.geometry
   const {position,skinIndex}=geometry.attributes
   for(const f of feet){
    f.ids=[];f.down=false
    for(let i=0;i<position.count;i++){
     if(position.getY(i)<.002&&mesh.skeleton.bones[skinIndex.getX(i)].name==='foot.'+f.side)f.ids.push(i)
    }
    assert.ok(f.ids.length>=10)
   }
  }
  return feet.map(f=>{
   const sole=f.ids.map(i=>mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld))
   const below=Math.min(...sole.map(v=>v.y-ground))
   assert.ok(below>-.012,'sole below pavement '+below)
   const down=sole.every(v=>v.y-ground<.012),air=sole.every(v=>v.y-ground>.012)
   const planted=rig.motion[f.side].planted,ankle=rig.joints['foot.'+f.side].getWorldPosition(new Vector3())
   const contact=down&&f.down
   const locked=contact&&planted&&f.planted
   const slip=contact?Math.max(...sole.map((v,k)=>Math.hypot(v.x-f.sole[k].x,v.z-f.sole[k].z))):0
   const travel=f.ankle?ankle.distanceTo(f.ankle):0
   Object.assign(f,{down,planted,sole,ankle})
   return {locked,air,slip,travel,changed}
  })
 }
}
