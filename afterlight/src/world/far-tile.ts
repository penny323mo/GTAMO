import {fronting} from './fronting.ts'
/** The far side of the town, a square at a time: walls with their windows, roofs
 * and roads. OSM contributors, ODbL 1.0. Written on the map thread as plain
 * arrays, so the picture only has to take them over. */
import {BufferAttribute,BufferGeometry} from 'three'
import {Envelope,plainWalls} from '../city/footprint.ts'
import {FacadeSheets} from '../city/facade-surface.ts'
import {KindSheets} from '../city/facade-kinds.ts'
import {servicePaints} from '../city/service-walls.ts'
import type {CityIndex} from './index.ts'
import type {Elevations} from './street.ts'

export const farSize=320
export const farLayers=['shell','sheets','painted','plain'] as const
export type FarSpan=[id:number,start:number,end:number]
export type FarMesh={layer:typeof farLayers[number];position:Float32Array;normal:Float32Array;color:Float32Array;uv:Float32Array;index:Uint32Array;/** Lowest corner, then highest. */box:number[];spans:FarSpan[]}
export type FarTile={event:'tile';key:string;meshes:FarMesh[]}
const middle=(b:{points:readonly (readonly [number,number])[]})=>{let x=0,z=0;for(const p of b.points){x+=p[0];z+=p[1]}return [x/b.points.length,z/b.points.length] as const}
/** Everything whose middle lies in the square i,j and that nobody else draws. */
export function farTile(index:CityIndex,heights:Elevations,i:number,j:number,drawn:ReadonlySet<number>):FarTile{
  const x=(i+.5)*farSize,z=(j+.5)*farSize,here=(px:number,pz:number)=>Math.floor(px/farSize)===i&&Math.floor(pz/farSize)===j
  const all=index.select(x,z,farSize/2+40),shell=new Envelope(),sheets=new FacadeSheets(),painted=new KindSheets(),plain=new KindSheets(servicePaints)
  const set={shell,sheets,painted,plain},spans:Record<string,FarSpan[]>={},begun:Record<string,number>={}
  const close=(id:number)=>{for(const k of farLayers){const a=begun[k]??0,b=set[k].count;if(b>a)(spans[k]??=[]).push([id,a,b]);begun[k]=b}}
  plainWalls(all.buildings,fronting(all),b=>!drawn.has(b.id)&&here(...middle(b)),{envelope:shell,sheets,painted,plain},close)
  for(const r of all.roads){
    const p=r.points[r.points.length>>1]!
    if(drawn.has(-r.id)||r.kind==='service'||!here(p[0],p[1]))continue
    shell.ribbon(r.points,r.nodes.map(n=>(heights.get(n)??0)+.01),r.width,0x3c424c)
    close(-r.id)
  }
  const meshes:FarMesh[]=[]
  for(const layer of farLayers){
    const a=set[layer].arrays
    if(!a.index.length)continue
    const g=new BufferGeometry(),position=new Float32Array(a.position),index=new Uint32Array(a.index)
    g.setAttribute('position',new BufferAttribute(position,3));g.setIndex(new BufferAttribute(index,1));g.computeVertexNormals();g.computeBoundingBox()
    meshes.push({layer,position,normal:g.attributes.normal!.array as Float32Array,color:new Float32Array(a.color),uv:new Float32Array(a.uv),index,box:[...g.boundingBox!.min.toArray(),...g.boundingBox!.max.toArray()],spans:spans[layer]??[]})
  }
  return {event:'tile',key:i+','+j,meshes}
}
