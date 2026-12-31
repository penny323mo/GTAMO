import type {Point,Road} from './types.ts'

/** Rua Cidade de Sintra beside the StarWorld. The map gives a centre line and
 * no width. With the usual width for two lanes, the one by the kerb ran up to
 * two metres into the wall of the hotel. The street moves over towards the
 * open square, by a little more at each bend and back again after the corner.
 * Metres north for each node. */
const over=new Map<number,number>([
  [13432714230,.3],[13432714229,.8],[1942291785,1.4],[1846266728,1.95],[1846266735,2.3],[4212647177,2.35],[4212647172,2.35],
  [1846255110,2.3],[2168717187,1.8],[10553696883,1.2],[13432714254,.6],
])
/** Lanes that the map draws through the ground floor of the hotel, with the
 * one that comes out of it. There is no opening in the wall to drive into. */
const indoors=new Set([707029091,1476851962,1192686418,421505280,1192686414,421505283,1192686415])

export const besideHotel=(node:number,p:Point):Point=>{const d=over.get(node);return d?[p[0],p[1]-d]:p}
export function clearHotel(roads:Road[]):Road[]{
  return roads.map(r=>{
    const road=indoors.has(r.id)?{...r,access:'no'}:r
    return r.nodes.some(n=>over.has(n))?{...road,points:r.points.map((p,i)=>besideHotel(r.nodes[i]!,p))}:road
  })
}
