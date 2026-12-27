import {contains} from '../world/index.ts'
import {projectToSegment,type Point} from '../world/types.ts'
import {random,tau,type Form,type V} from './furnish-form.ts'
import {grid,nodeHeight,guiaDeck} from './guia-profile.ts'
import {rampart,trails} from './guia-survey.ts'
import {cut,face,type Works} from './guia-stone.ts'

/** Discontinuous ridgelines over irregular crowns, not scaled billboards.
 * The underside sits in shade. Reuse the rim normals across each crown. */
function crown(f:Form,x:number,y:number,z:number,r:number,h:number,c:number,rnd:()=>number,sides:number){
  const hi=f.vertex([x+r*.18,y+h,z-r*.12],c,1.32)
  const low=f.vertex([x,y-h*.67,z],c,.24)
  const ring:number[]=[],shoulder:number[]=[]
  for(let j=0;j<sides;j++){
    const a=(j+rnd()*.33)*tau/sides,b=r*(.82+.28*rnd()),dx=Math.cos(a)*b,dz=Math.sin(a)*b
    ring.push(f.vertex([x+dx,y+h*(rnd()*.3-.16),z+dz],c,.47+.31*rnd()))
    shoulder.push(f.vertex([x+dx*.71,y+h*(.51+.27*rnd()),z+dz*.71],c,.8+.5*rnd()))
  }
  for(let i=0;i<sides;i++){
    const j=(i+1)%sides
    f.tri(low,ring[i],ring[j]);f.tri(hi,shoulder[j],shoulder[i])
    f.tri(ring[i],shoulder[i],shoulder[j]);f.tri(ring[i],shoulder[j],ring[j])
  }
}

function woods({wood,leaves,detail}:Works,paths:Point[][]){
  const low=random(605649976),rnd=random(404669396),swatches=[0xabb6aa,0xbab99d,0x82aaa6,0xa0ae88,0xc0b38d,0x9ba390,0x99af9f,0xb4b89b]
  for(let j=0;j<33;j++)for(let i=0;i<38;i++){
    const x=-47+4.17*i+(rnd()-.5)*3.77,z=-920+j*4.31+(rnd()-.5)*3.7
    const y=guiaDeck(x,z)
    if(!y||y<2.5||contains(x,z,rampart))continue
    let gap=10
    for(let k=0;k<rampart.length;k++)gap=Math.min(gap,projectToSegment(x,z,rampart[k],rampart[(k+1)%rampart.length]).distance)
    if(gap<2.25)continue
    let path=10
    for(const p of paths)for(let k=1;k<p.length;k++)path=Math.min(path,projectToSegment(x,z,p[k-1],p[k]).distance)
    if(path<1.88)continue
    const r=Math.min(gap-.29,path+1.25,3.42+rnd()*2.29),h=Math.min(gap+.8,3.85+rnd()*3.94)
    const c=swatches[Math.floor(rnd()*swatches.length)]
    crown(wood,x,y+h*.662,z,r,h*.89,c,rnd,5)
    if(rnd()<.64){
      const a=rnd()*tau
      crown(leaves,x+Math.cos(a)*r*.59,y+h*1.22,z+Math.sin(a)*r*.58,r*.61,h*.56,c,rnd,5)
    }
    // Carry even the middle-sized crowns down to the sampled ground.
    detail.pipe([x,y-.66,z],[x+.3,y+h*.86,z+.12],.19,.071,0x5f4e3f,4,false,.16)
    if(low()<.58){
      const t=low()*tau
      crown(leaves,x+Math.cos(t)*r*.39,y+h*.26,z+Math.sin(t)*r*.33,r*.79,h*.53,c,low,5)
    }
  }
}

function paving(){
  const list=[]
  for(const [id,path]of Object.entries(trails)){
    if([248820801,643625404,755265988].includes(+id))continue
    for(let i=1;i<path.length;i++){
      const [x,z]=path[i-1],[u,v]=path[i],d=Math.hypot(u-x,v-z)
      const dx=(u-x)/d,dz=(v-z)/d,w=+id===405470876||+id===405470875?1.85:1.05
      list.push({x,z,d,dx,dz,w,minX:Math.min(x,u)-w,maxX:Math.max(x,u)+w,minZ:Math.min(z,v)-w,maxZ:Math.max(z,v)+w})
    }
  }
  return list
}

/** Walks are clipped against the actual support triangles. A strip joining
 * only the OSM endpoints would disappear under the crest or span a gully. */
export function hillside(work:Works){
  const {hill,middle}=work,{x:x0,z:z0,n,m,pitch}=grid,walks=paving()
  const rnd=random(230576209)
  const nodes=Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>{
    const x=x0+pitch*i,z=z0+pitch*j,y=nodeHeight(i,j)
    const v:V=[x,y,z]
    const tone=.69+.57*rnd()
    let id:number|undefined
    return {v,index:()=>id??=hill.vertex(v,y>82?0x5a6347:y<2?0x688054:0x304f2e,tone)}
  }))
  for(let j=0;j<m;j++)for(let i=0;i<n;i++){
    const a=nodes[j][i],b=nodes[j][i+1],c=nodes[j+1][i+1],d=nodes[j+1][i]
    const [x,,z]=a.v
    for(const tri of [[a,c,b],[a,d,c]]){
      if(tri.every(p=>p.v[1]===0))continue
      hill.tri(tri[0].index(),tri[1].index(),tri[2].index())
      for(const p of walks){
        if(x+pitch<p.minX||x>p.maxX||z+pitch<p.minZ||z>p.maxZ)continue
        const run=([u,,v]:V)=>(u-p.x)*p.dx+(v-p.z)*p.dz
        const across=([u,,v]:V)=>(v-p.z)*p.dx-(u-p.x)*p.dz
        let poly=cut(tri.map(a=>a.v),v=>run(v)+.05)
        poly=cut(poly,v=>p.d-run(v)+.05)
        poly=cut(poly,v=>p.w-across(v))
        poly=cut(poly,v=>p.w+across(v))
        face(middle,poly.map(([x,y,z])=>[x,y+.035,z]),0xb9aa94,.93+.06*rnd())
      }
    }
  }
  woods(work,Object.values(trails))
}
