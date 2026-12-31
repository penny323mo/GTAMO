import {easedNodes} from './eased-nodes.ts'
import {clearHotel} from './hotel-street.ts'
import type {City,Point} from './types.ts'

const table=new Map(easedNodes.map(([n,x,z])=>[n,[x,z] as const]))
const eased=(n:number,p:Point):Point=>{const m=table.get(n);return m?[p[0]+m[0],p[1]+m[1]]:p}
/** The map has centre lines, and widths that are mostly guesses. Where the two
 * together reach into a building, the street gives way, with its crossings,
 * its lights and every footway that meets it. */
export function easeStreets(city:City){
  const line=<T extends {nodes:number[];points:Point[]}>(r:T):T=>r.nodes.length===r.points.length&&r.nodes.some(n=>table.has(n))?{...r,points:r.points.map((p,i)=>eased(r.nodes[i]!,p))}:r
  const mark=<T extends {id:number;p:Point}>(m:T):T=>table.has(m.id)?{...m,p:eased(m.id,m.p)}:m
  city.roads=clearHotel(city.roads).map(line)
  city.paths=city.paths.map(line)
  city.crossings=city.crossings.map(mark);city.lights=city.lights.map(mark)
}
