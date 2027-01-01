/** Where a lawn meets paving: a low stone edging and grass leaning over it.
 * Without it the turf ends like a sheet of paper laid on the pavement. */
import {BufferGeometry,DoubleSide,FrontSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial} from 'three'
import {atOnce} from './steps.ts'
import type {Point} from '../world/types.ts'

export const edging={top:.055,width:.11,step:.95,reach:150}
type Free=(x:number,z:number)=>boolean
/** Straight runs of a lawn's outline where paving, and nothing else, lies outside. */
type Rings=readonly (readonly Point[])[]
export type Run={a:Point;b:Point;nx:number;nz:number}
export const lawnRuns=(rings:Rings,free:Free,near:Free,grass:Free)=>atOnce(findRuns(rings,free,near,grass))
export function* findRuns(rings:Rings,free:Free,near:Free,grass:Free){
  let asked=0
  const runs:{a:Point;b:Point;nx:number;nz:number}[]=[]
  for(const ring of rings){
    let area=0;for(let i=0;i<ring.length;i++){const [x,z]=ring[i]!,[p,q]=ring[(i+1)%ring.length]!;area+=x*q-p*z}
    const turn=area>0?1:-1
    for(let i=0;i<ring.length;i++){
      const [x,z]=ring[i]!,[p,q]=ring[(i+1)%ring.length]!,l=Math.hypot(p-x,q-z);if(l<.05)continue
      if((asked+=l)>120){asked=0;yield}
      const u=(p-x)/l,v=(q-z)/l,nx=v*turn,nz=-u*turn,n=Math.max(1,Math.ceil(l/edging.step));let from=-1
      for(let k=0;k<=n;k++){
        const t=(k+.5)/n*l,mx=x+u*t,mz=z+v*t
        const good=k<n&&near(mx,mz)&&free(mx+nx*.1,mz+nz*.1)&&free(mx-nx*.2,mz-nz*.2)&&!grass(mx+nx*.25,mz+nz*.25)
        if(good&&from<0)from=k
        if(!good&&from>=0){const s=from/n*l,e=k/n*l;runs.push({a:[x+u*s,z+v*s],b:[x+u*e,z+v*e],nx,nz});from=-1}
      }
    }
  }
  return runs
}
export const lawnEdge=(rings:Rings,free:Free,near:Free,grass:Free)=>atOnce(edgeLawns(lawnRuns(rings,free,near,grass)))
export function* edgeLawns(runs:readonly Run[]){
  let laid=0
  if(!runs.length)return
  const stone={at:[] as number[],ink:[] as number[]},turf={at:[] as number[],ink:[] as number[]}
  let seed=4049;const r=()=>(seed=seed*16807%2147483647)/2147483647
  const tri=(m:typeof stone,p:readonly number[],c:readonly number[])=>{m.at.push(...p);m.ink.push(...c)}
  const quad=(p:readonly number[],q:readonly number[],s:readonly number[],t:readonly number[],k:number)=>{const c=[k*1.02,k,k*.95];tri(stone,[...p,...q,...s,...p,...s,...t],[...c,...c,...c,...c,...c,...c])}
  for(const {a,b,nx,nz} of runs){
    const l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l,n=Math.max(1,Math.round(l/edging.step))
    if((laid+=l)>45){laid=l;yield}
    for(let k=0;k<n;k++){
      // Stones a metre long, each sunk and weathered a little differently.
      const s=k/n*l+.004,e=(k+1)/n*l-.004,h=edging.top-r()*.014,tone=.42+r()*.12,w=edging.width
      const at=(t:number,d:number,y:number)=>[a[0]+u*t+nx*d,y,a[1]+v*t+nz*d]
      quad(at(s,0,h),at(e,0,h),at(e,w-.012,h),at(s,w-.012,h),tone);quad(at(s,w-.012,h),at(e,w-.012,h),at(e,w,-.01),at(s,w,-.01),tone*.8)
      quad(at(s,0,-.02),at(e,0,-.02),at(e,0,h),at(s,0,h),tone*.6)
    }
    for(let t=r()*.1;t<l;t+=.07+r()*.08){
      const d=-.05+r()*.075,h=.035+r()*r()*.095,out=(r()-.25)*.09,side=(r()-.5)*.08,w=.015+r()*.014,k=.6+r()*.5
      const x=a[0]+u*t+nx*d,z=a[1]+v*t+nz*d,root=[.2*k,.25*k,.07*k],tip=[.36*k,.43*k,.13*k]
      const p=[x-u*w,-.018,z-v*w],q=[x+u*w,-.018,z+v*w],e=[x+nx*out+u*side,h,z+nz*out+v*side]
      // Both faces are drawn as fronts: a flipped back face would be lit from below, black.
      tri(turf,[...p,...q,...e],[...root,...root,...tip]);tri(turf,[...q,...p,...e],[...root,...root,...tip])
    }
  }
  const group=new Group();group.name='lawn edge'
  for(const [m,name,roughness] of [[stone,'lawn edging',.93],[turf,'lawn fringe',1]] as const){
    yield
    const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(m.at,3));g.setAttribute('color',new Float32BufferAttribute(m.ink,3));g.computeVertexNormals()
    // Blades take the light of the ground they stand on, or they sparkle.
    if(m===turf){const q=g.getAttribute('normal');for(let i=0;i<q.count;i++)q.setXYZ(i,0,1,0)}
    const mesh=new Mesh(g,new MeshStandardMaterial({vertexColors:true,roughness,side:m===turf?FrontSide:DoubleSide}));mesh.name=name;mesh.receiveShadow=true;group.add(mesh)
  }
  return group
}
