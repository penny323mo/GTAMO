/** The renderer, walk support and road sampler must agree on the same triangle.
 * No camera-relative vertical scaling. See design/roma/guia.md for the limits
 * of the local relief where surrounding roads still use the game's flat datum. */
import {hillHeight} from '../world/hills.ts'
import {contains} from '../world/index.ts'
import {clamp,mix,projectToSegment,type Point} from '../world/types.ts'
import {rampart,trails} from './guia-survey.ts'

export const terrace=90,court=terrace-2.4,skirt=terrace-6
export const toe:Point[]=[[-45,-822],[-49,-867],[-27,-904],[-13,-913],[19,-922],[110,-903],
  [111,-856],[110,-830],[95,-794],[61,-781],[5,-790],[-30,-796]]
export const grid={x:-52,z:-925,n:55,m:51,pitch:3}
const [[sx,sz],[ex,ez]]=trails[755265988]
export const stairLength=Math.hypot(ex-sx,ez-sz)
export const along=(x:number,z:number)=>((x-sx)*(ex-sx)+(z-sz)*(ez-sz))/stairLength
export const courtLevel=(x:number,z:number)=>court+clamp(along(x,z)/stairLength,0,1)*2.4
export const entryLevel=(z:number)=>skirt+3.6*clamp((z+857.99)/6.93,0,1)

function edge(x:number,z:number,p:Point[]){
  let n=Infinity
  for(let i=0;i<p.length;i++)n=Math.min(n,projectToSegment(x,z,p[i],p[(i+1)%p.length]).distance)
  return n
}
// Anchor the turning landings of the long western ascent. These are grades
// for a playable connection over a compressed hillside, not surveyed levels.
const climb:[number,number,number][]=[[405470876,34,-20],[405470875,63,34],[713990555,63,68],[543517902,68,84]]
function atNode(x:number,z:number){
  if(!contains(x,z,toe))return 0
  const inner=contains(x,z,rampart)?0:Math.max(0,edge(x,z,rampart)-4.5)
  const [gx,gz]=trails[248820801][0]
  if(!inner||Math.abs(x-gx)<grid.pitch&&Math.abs(z-gz)<grid.pitch)return skirt
  const outer=edge(x,z,toe)
  const t=outer/(inner+outer)
  const relief=t*(1-t)*(Math.sin(x*.113+z*.12)*7+Math.sin(z*.29-x*.15)*4.5)
  const y=skirt*t+relief
  let best=9,line=y
  for(const [id,a,b]of climb){
    const path=trails[id]
    for(let i=1;i<path.length;i++){
      const q=projectToSegment(x,z,path[i-1],path[i])
      if(q.distance>=best)continue
      const start=path[0],end=path[path.length-1]
      const k=projectToSegment(q.x,q.z,start,end).t
      line=mix(a,b,k);best=q.distance
    }
  }
  return clamp(mix(y,line,clamp((9-best)*.17,0,1)*Math.min(1,outer/3,inner/3)),0,skirt)
}

const {x:x0,z:z0,n,m,pitch}=grid
const field=new Float32Array((n+1)*(m+1))
for(let j=0;j<=m;j++)for(let i=0;i<=n;i++)field[j*(n+1)+i]=atNode(x0+pitch*i,z0+pitch*j)

// At the tight hairpin the two different grades are only a few grid nodes
// apart. Fit the heights of the shared triangles to the centreline samples.
// Keep the zero-height rim fixed so the fit cannot spread onto a carriageway.
function gradeWalk(){
  const fixes:{a:number;b:number;c:number;u:number;v:number;w:number;y:number}[]=[]
  const slopes=new Map<number,typeof fixes[number]>()
  for(const [id,lo,hi]of climb){
    const [[x,z],[x1,z1]]=trails[id]
    const distance=Math.hypot(x1-x,z1-z),dx=(x1-x)/distance,dz=(z1-z)/distance
    const nSteps=Math.ceil(distance/.055)
    for(let s=0;s<=nSteps;s++){
      const t=s/nSteps
      const u=(mix(x,x1,t)-x0)/pitch,v=(mix(z,z1,t)-z0)/pitch,i=Math.floor(u),j=Math.floor(v)
      const r=u-i,h=v-j,a=j*(n+1)+i,b=a+(r>=h?1:n+1),c=a+n+2
      const y=id===405470876?Math.max(0,mix(lo,-3.4,t)):mix(lo,hi,t)
      if(s%7===0)fixes.push({a,b,c,u:1-Math.max(r,h),v:Math.abs(r-h),w:Math.min(r,h),y})
      // Derivative of the same barycentric interpolation along this turn.
      const du=r>=h?-dx:-dz,dw=r>=h?dz:dx
      slopes.set(id*10000+2*a+Number(r>=h),{a,b,c,u:du,v:-du-dw,w:dw,y:0})
    }
  }
  const editable=field.map(y=>y>0&&y<skirt?1:0)
  for(let pass=0;pass<22;pass++){
    for(const {a,b,c,u,v,w,y}of fixes){
      const e=y-(field[a]*u+field[b]*v+field[c]*w)
      const delta=e*.69/(u*u+v*v+w*w)
      if(editable[a])field[a]=clamp(field[a]+u*delta,0,skirt)
      if(editable[b])field[b]=clamp(field[b]+v*delta,0,skirt)
      if(editable[c])field[c]=clamp(field[c]+w*delta,0,skirt)
    }
    fixes.reverse()
  }
  const bounds=[...slopes.values()],limit=pitch*.728
  for(let pass=0;pass<55;pass++){
    for(const {a,b,c,u,v,w}of bounds){
      const d=field[a]*u+field[b]*v+field[c]*w
      if(Math.abs(d)<limit)continue
      const gain=(clamp(d,-limit,limit)-d)/Math.max(.025,u*u*editable[a]+v*v*editable[b]+w*w*editable[c])
      if(editable[a])field[a]=clamp(field[a]+u*gain,0,skirt)
      if(editable[b])field[b]=clamp(field[b]+v*gain,0,skirt)
      if(editable[c])field[c]=clamp(field[c]+w*gain,0,skirt)
    }
  }
}
gradeWalk()
export const nodeHeight=(i:number,j:number)=>field[j*(n+1)+i]

/** The fort's own ground, or the ridge where that stands higher. */
export function guiaGround(x:number,z:number){const y=guiaDeck(x,z);return y===undefined?undefined:Math.max(y,hillHeight(x,z))}
export function guiaDeck(x:number,z:number):number|undefined{
  if(!(x>=x0&&x<x0+n*pitch&&z>=z0&&z<z0+m*pitch))return
  if(x>=2.54&&x<=5.72&&z>=-857.99&&z<=-850.91)return entryLevel(z)
  if(contains(x,z,rampart))return courtLevel(x,z)
  const u=(x-x0)/pitch,v=(z-z0)/pitch,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j
  const lo=nodeHeight(i,j),hi=nodeHeight(i+1,j+1)
  const y=a>=b?(1-a)*lo+(a-b)*nodeHeight(i+1,j)+b*hi:(1-b)*lo+(b-a)*nodeHeight(i,j+1)+a*hi
  return y>0?y:undefined
}
