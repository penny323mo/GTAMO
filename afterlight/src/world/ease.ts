import {easedNodes} from './eased-nodes.ts'
import {clearHotel} from './hotel-street.ts'
import {fittedNodes,fittedWidths} from './fitted-streets.ts'
import type {City,Point} from './types.ts'

const table=new Map(easedNodes.map(([n,x,z])=>[n,[x,z] as const]))
/** Streets beyond the first district, measured between their house fronts. */
const widths=new Map<number,number>(),town=new Map<number,readonly [number,number]>()
{const w=fittedWidths.split(' '),n=fittedNodes.split(' ')
  for(let i=0;i+1<w.length;i+=2)widths.set(parseInt(w[i]!,36),+w[i+1]!)
  for(let i=0;i+2<n.length;i+=3)town.set(parseInt(n[i]!,36),[+n[i+1]!,+n[i+2]!])}
/** The map has centre lines, and widths that are mostly guesses. Where the two
 * together reach into a building, the street gives way, with its crossings,
 * its lights and every footway that meets it. */
export function easeStreets(city:City,fitted=true){
  const shift=(n:number)=>table.get(n)??(fitted?town.get(n):undefined)
  const eased=(n:number,p:Point):Point=>{const m=shift(n);return m?[p[0]+m[0],p[1]+m[1]]:p}
  const line=<T extends {nodes:number[];points:Point[]}>(r:T):T=>r.nodes.length===r.points.length&&r.nodes.some(shift)?{...r,points:r.points.map((p,i)=>eased(r.nodes[i]!,p))}:r
  const mark=<T extends {id:number;p:Point}>(m:T):T=>shift(m.id)?{...m,p:eased(m.id,m.p)}:m
  city.roads=clearHotel(city.roads).map(line).map(r=>{const w=fitted?widths.get(r.id):undefined;return w?{...r,width:w}:r})
  city.paths=city.paths.map(line)
  city.crossings=city.crossings.map(mark);city.lights=city.lights.map(mark)
}
