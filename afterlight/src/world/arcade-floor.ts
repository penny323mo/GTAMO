import type {Point} from './types.ts'

/** Level of the paving under the houses on pillars, flush with the kerb stone. */
export const arcadeLevel=.118
const size=16,cell=(n:number)=>Math.floor(n/size)
type Patch={points:readonly Point[];sky:boolean;y:number}
const live=new Map<string,Set<Patch>>()
/** Puts the paving of one block underfoot. The result takes it away again. */
export function layArcades(patches:readonly (readonly Point[])[],sky=false,y=arcadeLevel){
  const put:[string,Patch][]=[]
  for(const points of patches){
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]),patch={points,sky,y}
    for(let x=cell(Math.min(...xs));x<=cell(Math.max(...xs));x++)for(let z=cell(Math.min(...zs));z<=cell(Math.max(...zs));z++){
      const key=x+','+z;let set=live.get(key);if(!set)live.set(key,set=new Set());set.add(patch);put.push([key,patch])
    }
  }
  return ()=>{for(const [key,patch] of put){const set=live.get(key);set?.delete(patch);if(set&&!set.size)live.delete(key)}put.length=0}
}
/** The highest paving of ours at this place. `covered`: only where a house stands over it. */
export function arcadeFloor(x:number,z:number,covered=false){
  const set=live.get(cell(x)+','+cell(z));if(!set)return
  let top:number|undefined
  for(const {points,sky,y} of set){
    if(covered&&sky)continue
    let inside=false
    for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i]!,[c,d]=points[j]!;if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside}
    if(inside&&(top===undefined||y>top))top=y
  }
  return top
}
