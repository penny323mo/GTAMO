import type {SkinnedMesh} from 'three'
import type {ThrowKind} from '../life/throwable-model.ts'

// Handoff from the confirmed damage step to the next arm pose. Keep the
// cue scoped to that exact rig, even if another resident reuses the ID.
const incoming=new WeakMap<SkinnedMesh,{kind:ThrowKind;sourceYaw?:number}>()
export function markRebound(body:SkinnedMesh,kind:ThrowKind,sourceYaw?:number){
  if(kind!=='can')incoming.set(body,{kind,sourceYaw})
}
export function takeRebound(body:SkinnedMesh){
  const cue=incoming.get(body)
  if(cue)incoming.delete(body)
  return cue
}
