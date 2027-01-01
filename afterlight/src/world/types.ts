export type Point = [number,number]
export type Position = {x:number;z:number}
export interface Feature { id:number; points:Point[] }
export interface Label { zh:string;pt:string }
export interface Road extends Feature, Label {
  nodes:number[]; kind:string; oneway:boolean; width:number; lanes:number
  layer:number; bridge:boolean; tunnel:boolean; maxspeed:number|null
  widthSource:'tag'|'lanes'|'estimated'; access:string; foot:string
  junction:string; surface:string
}
export interface Building extends Feature,Label {
  height:number|null; base:number; levels:number|null; kind:string
  heightSource:'height'|'levels'|'unknown'
  /** Stands on legs over a street. */
  lifted?:boolean
}
export interface Marker extends Label { id:number;p:Point;crossing?:'traffic_signals'|'marked' }
export interface Restriction { id:number;rule:string;except:string;members:[string,string,number][] }
export interface District {
  restrictions?:Restriction[]
  roads:Road[]; paths:Road[]; buildings:Building[]; water:Feature[]; parks:Feature[]
  land:Feature[]; coast:Feature[]; stops:Marker[]; lights:Marker[]; crossings:Marker[]
}
export interface City extends District {
  restrictions:Restriction[]
  meta:{asOf:string;attribution:string;licence:string;counts:Record<string,number>}
}
export interface Edge {
  from:number;to:number;a:Point;b:Point;road:Road;length:number
}
export type RoadGraph=Pick<City,'roads'|'restrictions'>
export const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
export const asPoint=(p:Position):Point=>[p.x,p.z]
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export function projectToSegment(x:number,z:number,[ax,az]:Point,[bx,bz]:Point){
  const dx=bx-ax,dz=bz-az
  const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1),0,1)
  const px=ax+t*dx,pz=az+t*dz
  return {x:px,z:pz,t,distance:Math.hypot(x-px,z-pz)}
}
