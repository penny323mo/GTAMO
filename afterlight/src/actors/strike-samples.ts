// Exact contact diagnostics only. Every skinned point remains a candidate.
// Group bounds discard whole batches that cannot beat the best distance.
import {Box3,Triangle,Vector3} from 'three'

type Cell={bounds:Box3;samples:Vector3[]}
const pitch=.025,limit=.12

export function skinGap(samples:readonly Vector3[],points:readonly Vector3[],faces:readonly number[]){
  if(!samples.length||!faces.length)return null
  const index=new Map<string,Cell>()
  for(const v of samples){
    const key=Math.floor(v.x/pitch)+','+Math.floor(v.y/pitch)+','+Math.floor(v.z/pitch)
    let cell=index.get(key)
    if(!cell){
      cell={bounds:new Box3(),samples:[]}
      index.set(key,cell)
    }
    cell.bounds.expandByPoint(v)
    cell.samples.push(v)
  }
  const cells=Array.from(index.values())
  const face=new Triangle(),bounds=new Box3(),window=new Box3(),nearest=new Vector3()
  let gap=Infinity
  for(let k=0;k<faces.length;k+=3){
    face.set(points[faces[k]],points[faces[k+1]],points[faces[k+2]])
    bounds.min.copy(face.a).min(face.b).min(face.c)
    bounds.max.copy(face.a).max(face.b).max(face.c)
    // A conservative bound also keeps candidates exactly on the threshold.
    window.copy(bounds).expandByScalar(Math.min(limit,gap)+1e-9)
    for(const cell of cells){
      if(!window.intersectsBox(cell.bounds))continue
      for(const v of cell.samples){
        if(bounds.distanceToPoint(v)>gap)continue
        const d=face.closestPointToPoint(v,nearest).distanceTo(v)
        if(d===0)return 0
        if(d<gap)gap=d
      }
    }
  }
  return gap<=limit?gap:null
}
