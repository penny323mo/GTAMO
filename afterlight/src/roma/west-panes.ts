/** Lit rooms behind the glass of the Rua de Roma shops, one mesh and one
 * picture for both blocks. Frames, doors and shelves stay in front of it. */
import {BufferGeometry,CanvasTexture,Float32BufferAttribute,Mesh,SRGBColorSpace} from 'three'
import type {Batch,Edge,Library} from './sightline-kit.ts'
import {at} from './west-kit.ts'
import {ch,cw,paintRooms,roomCell,type RoomKind} from './shop-rooms.ts'
import {Behind,deepKinds as kinds,glassOver} from './deep-shops.ts'

type Panes={positions:number[];uv:number[];indices:number[];behind:Behind}
const deepened=new WeakSet<object>()
const waiting=new WeakMap<Library,Panes>()
const W=3*cw,H=Math.ceil(kinds.length/3)*ch,scale=.75

/** z is the outer face of the glass; the room lies a few millimetres in front. */
export function room({b,f}:{b:Batch;f:Edge},x:number,w:number,lo:number,hi:number,z:number,kind:RoomKind){
  if(typeof document==='undefined')return
  let p=waiting.get(b.lib);if(!p)waiting.set(b.lib,p={positions:[],uv:[],indices:[],behind:new Behind()})
  const [cx,cy,cu,cv]=roomCell(kinds.indexOf(kind)),share=Math.min(1,w/(hi-lo)*cv/cu),i=p.positions.length/3
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]] as const){
    p.positions.push(...at(f,x+(u-.5)*w,lo+v*(hi-lo),z+.006))
    p.uv.push((cx+cu*(.5+(u-.5)*share))/W,1-(cy+cv*(1-v))/H)
  }
  p.indices.push(i,i+1,i+2,i,i+2,i+3)
  p.behind.pane(kind,w,hi-lo)
}
export function finishRooms(b:Batch){
  const p=waiting.get(b.lib);if(!p?.indices.length)return
  const material=b.lib.material('residences','lit',0xfffaf1)
  if(!material.map&&!deepened.has(material)){
   if(glassOver(material))deepened.add(material)
   else{
    const canvas=document.createElement('canvas');canvas.width=Math.round(W*scale);canvas.height=Math.round(H*scale)
    const c=canvas.getContext('2d');if(!c)return
    c.scale(scale,scale);paintRooms(c,kinds)
    const map=new CanvasTexture(canvas);map.name='roma:west:rooms';map.colorSpace=SRGBColorSpace;map.anisotropy=8
    material.map=material.emissiveMap=map
   }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(p.positions,3));g.setAttribute('uv',new Float32BufferAttribute(p.uv,2))
  p.behind.dress(g)
  g.setIndex(p.indices);g.computeVertexNormals();g.computeBoundingSphere()
  const mesh=new Mesh(g,material);mesh.name=b.group.name+':rooms'
  // Shop lamps burn by day too. The library only lights things at night.
  mesh.onBeforeRender=()=>{material.emissive.setRGB(1,.97,.92);material.emissiveIntensity=Math.max(.32,material.emissiveIntensity)}
  b.group.add(mesh);waiting.delete(b.lib)
}
