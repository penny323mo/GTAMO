import {BufferGeometry,CanvasTexture,Float32BufferAttribute,Group,LinearMipmapLinearFilter,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import {operatorOf,type StopKerb} from '../world/bus-stops.ts'
import {Stone} from './old-landmarks.ts'

const columns=4,rows=3,cell=256
/** How many stops of one district get a board of their own. */
export const boards=columns*rows
const font='"PingFang HK","Noto Sans TC","Microsoft JhengHei",sans-serif'
function board(g:CanvasRenderingContext2D,x:number,y:number,s:StopKerb){
  g.save();g.translate(x,y)
  g.fillStyle='#f4f4ef';g.fillRect(0,0,cell,cell);g.fillStyle='#10679a';g.fillRect(0,0,cell,92)
  // A bus seen from the front.
  g.fillStyle='#fff';g.beginPath();g.roundRect(12,16,46,54,8);g.fill();g.fillStyle='#10679a';g.fillRect(18,26,34,20);g.fillRect(18,54,8,7);g.fillRect(44,54,8,7);g.fillStyle='#fff';g.fillRect(17,70,9,8);g.fillRect(44,70,9,8)
  g.textBaseline='middle';g.textAlign='left';g.font=`800 34px ${font}`;g.fillText(s.marker.zh||s.marker.pt,68,34,180)
  g.font=`600 18px ${font}`;g.fillText(s.marker.pt,68,70,180)
  g.textAlign='center'
  const list=s.routes.slice(0,12),wide=list.length>6?3:2,w=(cell-16)/wide,h=Math.min(44,152/Math.max(1,Math.ceil(list.length/wide)))
  for(const [i,r] of list.entries()){
    const u=8+(i%wide)*w,v=98+Math.floor(i/wide)*h
    // Yellow for Transmac; white in a red frame for TCM.
    const yellow=operatorOf(r)==='transmac'
    g.fillStyle=yellow?'#f2b81c':'#fff';g.strokeStyle=yellow?'#f2b81c':'#c0272d';g.lineWidth=4;g.beginPath();g.roundRect(u+5,v+4,w-10,h-9,5);g.fill();g.stroke()
    g.fillStyle=yellow?'#16365f':'#c0272d';g.font=`800 ${Math.round(h*.66)}px ${font}`;g.fillText(r,u+w/2,v+h/2,w-12)
  }
  if(!list.length){g.fillStyle='#10679a';g.font=`800 54px ${font}`;g.fillText('巴士站',cell/2,172)}
  g.restore()
}
/** A pole by the kerb with the name of the stop and its lines, and the timetable below. */
export function* busStops(list:readonly StopKerb[]):Generator<void,{group:Group;solids:Obstacle[]}>{
  const group=new Group(),solids:Obstacle[]=[],s=new Stone(),at:number[]=[],uv:number[]=[],normal:number[]=[],index:number[]=[]
  group.name='Bus stops'
  const shown=list.slice(0,boards)
  for(const [i,q] of shown.entries()){
    const x=q.x+q.nx*.4,z=q.z+q.nz*.4,yaw=Math.atan2(q.ux,q.uz)
    s.f={x,z,c:q.nx,s:-q.nz}
    s.box(0,0,.3,.05,-.15,.15,0x6f7678,true);s.box(0,.05,.075,2.9,-.0375,.0375,0x8f989b,true)
    // The board stands out over the pavement, square to the street, to be read from both ways along it.
    s.box(.4,2.08,.68,.72,-.02,.02,0xdfe2e0,true);s.box(.26,1.02,.4,.62,-.018,.018,0xdfe2e0,true)
    const c=(i%columns)/columns,t=1-Math.floor(i/columns)/rows
    for(const [u0,w,y0,h] of [[.08,.64,2.1,.68],[.08,.36,1.04,.58]] as const)for(const face of [1,-1]){
      const n=at.length/3
      for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]] as const){
        // Read from either side, the words run from left to right.
        const u=face>0?u0+w*a:u0+w*(1-a),o=face*.024
        at.push(x+u*s.f.c+o*s.f.s,y0+h*b,z-u*s.f.s+o*s.f.c);uv.push(c+(.004+a*.992)/columns,t-1/rows+(.004+b*.992)/rows);normal.push(face*s.f.s,0,face*s.f.c)
      }
      index.push(n,n+1,n+2,n,n+2,n+3)
    }
    solids.push({x,z,yaw,width:.12,depth:.12,height:2.95})
  }
  if(!shown.length)return {group,solids}
  const poles=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.35}),'Bus stops · poles');poles.castShadow=poles.receiveShadow=true;group.add(poles)
  if(typeof document==='undefined')return {group,solids}
  const canvas=document.createElement('canvas');canvas.width=columns*cell;canvas.height=rows*cell
  const g=canvas.getContext('2d')!
  for(const [i,q] of shown.entries()){board(g,(i%columns)*cell,Math.floor(i/columns)*cell,q);yield}
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=8;map.minFilter=LinearMipmapLinearFilter;map.name='Bus stop boards'
  const geometry=new BufferGeometry();geometry.setAttribute('position',new Float32BufferAttribute(at,3));geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));geometry.setAttribute('normal',new Float32BufferAttribute(normal,3));geometry.setIndex(index)
  const material=new MeshStandardMaterial({map,roughness:.45}),signs=new Mesh(geometry,material);signs.name='Bus stops · boards'
  material.addEventListener('dispose',()=>map.dispose())
  group.add(signs)
  return {group,solids}
}
