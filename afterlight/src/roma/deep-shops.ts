/** One sheet of far walls and one kind of glass for every flat shop front. */
import {CanvasTexture,Color,Float32BufferAttribute,MeshStandardMaterial,SRGBColorSpace,type BufferGeometry} from 'three'
import {deepen,depthAllowed} from './shop-depth.ts'
import {withGoods} from '../city/goods-picture.ts'
import {laySheet,paintWalls,wallCell,wallSheet} from './shop-walls.ts'
import type {RoomKind} from './shop-rooms.ts'

export const deepKinds:readonly RoomKind[]=['cafe','optician','travel','bank','watches','estate','tea','books','tailor','music','flowers','photo','hardware','studio','pharmacy']
/** How high the counter stands and what it is painted. */
const counters:Record<RoomKind,readonly [number,number]>={cafe:[1.08,0x3f6f5f],optician:[.98,0xb9c6cb],travel:[1,0x2f7f8a],bank:[1.12,0x7a6650],watches:[.98,0x5b3a26],estate:[.78,0x9a7046],tea:[1.02,0x6d3f1f],
  books:[1.25,0x7a5534],tailor:[.95,0x5c4333],music:[.98,0x3a2a22],flowers:[.9,0x6c7f5a],photo:[1,0x55595c],hardware:[1.02,0x70757a],studio:[.94,0xcfc8ba],pharmacy:[1.02,0xe8eeee]}
let shared:CanvasTexture|undefined,users=0,forget:(()=>void)|undefined
/** Turns a material into glass with rooms behind it, where the renderer can. */
export function glassOver(m:MeshStandardMaterial){
  if(!depthAllowed()||typeof document==='undefined')return false
  if(!shared){
    const canvas=document.createElement('canvas');canvas.width=wallSheet.w;canvas.height=wallSheet.h
    const c=canvas.getContext('2d');if(!c)return false
    paintWalls(c,deepKinds)
    const t=shared=new CanvasTexture(canvas);shared.name='roma:shop walls';shared.colorSpace=SRGBColorSpace;shared.anisotropy=8
    forget=withGoods(s=>{laySheet(c,deepKinds,s);t.needsUpdate=true})
  }
  users++
  m.addEventListener('dispose',function gone(){m.removeEventListener('dispose',gone);if(!--users){forget?.();shared?.dispose();shared=undefined}})
  return deepen(m,shared,wallCell(deepKinds.length),[1/wallSheet.across,1/wallSheet.down])
}
/** What each corner of a pane has to know about the room behind it. */
export class Behind{
  private readonly at:number[]=[]
  private readonly wall:number[]=[]
  private readonly ink:number[]=[]
  private readonly tone=new Color()
  /** Corners in the order left bottom, right bottom, right top, left top, seen from the street. */
  pane(kind:RoomKind,w:number,h:number){
    const [x,y]=wallCell(deepKinds.indexOf(kind)),[tall,paint]=counters[kind],seed=1+this.at.length/16
    this.tone.set(paint)
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]] as const){this.at.push(u*w,v*h,w,h);this.wall.push(x,y,seed,tall);this.ink.push(this.tone.r,this.tone.g,this.tone.b)}
  }
  dress(g:BufferGeometry){
    g.setAttribute('shopAt',new Float32BufferAttribute(this.at,4));g.setAttribute('shopWall',new Float32BufferAttribute(this.wall,4));g.setAttribute('shopInk',new Float32BufferAttribute(this.ink,3))
  }
}
