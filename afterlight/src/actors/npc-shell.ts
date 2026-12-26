import type {Point,Ring,Surface} from './mesh.ts'

/** For layers whose ends are buried inside another piece of clothing.
 * General mesh profiles also close both ends, which costs extra skinning. */
export function sleeve(g:Surface,colour:number,rings:Ring[],n:number){
  const rows=rings.map(([y,rx,rz,z=0,x=0])=>Array.from({length:n},(_,i):Point=>{
    const t=i*2*Math.PI/n
    return [x+rx*Math.sin(t),y,z+rz*Math.cos(t)]
  }))
  g.sweep(colour,rows,rings.map(r=>r[5]??0),false)
}
