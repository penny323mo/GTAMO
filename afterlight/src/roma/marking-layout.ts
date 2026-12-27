/** Roma road coordinates © OpenStreetMap contributors, ODbL 1.0.
 * Parking layout and physical dimensions are estimates. See design/roma-markings.md.
 */
import {paintWest,westBays} from './roma-west-layout.ts'
import {romaCurb} from './furnish-layout.ts'
import {romaBays,type RomaBay} from './parked-layout.ts'

export type GroundPoint=[x:number,z:number]
export type Paint={
  kind:'outline'|'divider'|'zebra'|'guide'|'edge'|'stop-line'|'letter'
  id:string;points:GroundPoint[];holes:GroundPoint[][]
}
export type Drain={
  kind:'grate'|'round'|'utility';id:string;x:number;y:number;z:number;width:number;depth:number;yaw:number
}
export type Marker={
  kind:'straight'|'street';x:number;z:number;zh:string;pt:string
}
type Row={ids:string[];outer:GroundPoint[];inner:GroundPoint[]}
const turn=(a:GroundPoint,b:GroundPoint,c:GroundPoint)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])

function hull(points:GroundPoint[]){
  const chain=(sequence:GroundPoint[])=>{
    const out:GroundPoint[]=[]
    for(const v of sequence){
      while(out.length>1&&turn(out[out.length-2],out[out.length-1],v)<=1e-7)out.pop()
      out.push(v)
    }
    return out.slice(0,-1)
  }
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  return chain(points).concat(chain(points.reverse()))
}
function inset(poly:GroundPoint[],width:number){
  const inward=poly.map(([x,z],i)=>{
    const [u,v]=poly[(i+1)%poly.length],dx=u-x,dz=v-z,d=Math.hypot(dx,dz)
    return [-dz/d,dx/d]
  })
  return poly.map(([x,z],i):GroundPoint=>{
    const a=inward[(i+poly.length-1)%poly.length],b=inward[i]
    const s=width/(1+a[0]*b[0]+a[1]*b[1])
    return [x+s*(a[0]+b[0]),z+s*(a[1]+b[1])]
  })
}
function halfPlane(poly:GroundPoint[],signed:(p:GroundPoint)=>number){
  const result:GroundPoint[]=[]
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],d=signed(a),e=signed(b)
    if(d>=0)result.push(a)
    if((d<0&&e>0)||(d>0&&e<0)){
      const t=d/(d-e)
      result.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t])
    }
  }
  return result
}
function bayRow(cells:RomaBay[],paint:Paint[]):Row{
  // Normalise reversed scooters. Divider distance is measured across each bay, not along X.
  const theta=Math.atan(Math.tan(cells[0].yaw)),c=Math.cos(theta),s=Math.sin(theta)
  const width=cells[0].kind==='scooter'?.053:.081
  const corners:GroundPoint[]=[]
  for(const {x,z,width:w,depth:d} of cells){
    for(const u of [-w/2,w/2])for(const v of [-d/2,d/2])corners.push([x+u*c+v*s,z-u*s+v*c])
  }
  const outer=hull(corners),inner=inset(outer,width)
  paint.push({id:cells[0].id[0],kind:'outline',points:outer,holes:[inner]})
  for(let i=1;i<cells.length;i++){
    const a=cells[i-1],b=cells[i]
    const mid=.5*((a.x+b.x)*c-(a.z+b.z)*s)
    const q=halfPlane(inner,([x,z])=>x*c-z*s-mid+.5*width)
    const poly=halfPlane(q,([x,z])=>mid-x*c+z*s+.5*width)
    paint.push({id:a.id+'/'+b.id,kind:'divider',points:poly,holes:[]})
  }
  return {ids:cells.map(b=>b.id),outer,inner}
}

/** Hand-drawn elongated block lettering, read from the west approach.
 * Glyph X increases to the driver's right (+Z), glyph top points forward (+X).
 */
const stop:Record<string,GroundPoint[][]>={
  S:[[[.19,0],[.81,0],[1,.114],[1,.271],[.744,.271],[.744,.182],[.68,.147],[.32,.147],
     [.256,.182],[.256,.36],[.318,.4],[.828,.447],[1,.552],[1,.886],[.81,1],[.19,1],
     [0,.886],[0,.727],[.256,.727],[.256,.818],[.32,.853],[.68,.853],[.744,.818],
     [.744,.637],[.682,.6],[.172,.553],[0,.448],[0,.114]]],
  T:[[[0,0],[1,0],[1,.16],[.638,.16],[.638,1],[.362,1],[.362,.16],[0,.16]]],
  O:[[[.21,0],[.79,0],[1,.126],[1,.874],[.79,1],[.21,1],[0,.874],[0,.126]],
     [[.325,.15],[.675,.15],[.737,.19],[.737,.81],[.675,.85],[.325,.85],[.263,.81],[.263,.19]]],
  P:[[[0,0],[.797,0],[1,.121],[1,.493],[.797,.614],[.27,.614],[.27,1],[0,1]],
     [[.27,.15],[.66,.15],[.735,.19],[.735,.421],[.66,.464],[.27,.464]]],
}
function roadPaint(paint:Paint[]){
  const rect=(kind:Paint['kind'],id:string,x:number,z:number,w:number,d:number)=>{
    paint.push({kind,id,holes:[],points:[[x-.5*w,z-.5*d],[x+.5*w,z-.5*d],[x+.5*w,z+.5*d],[x-.5*w,z+.5*d]]})
  }
  for(const x of [9.17,123.41]){
    // The west kerb bends within the width of the crossing. Respect the tightest
    // point across the entire band, not just the map node at its centre.
    const samples=[x-1.435,x+1.435]
    for(let t=Math.ceil(x-1.435);t<x+1.435;t++)samples.push(t)
    const n=Math.max(...samples.map(t=>romaCurb(t,'north')))+.27
    const s=Math.min(...samples.map(t=>romaCurb(t,'south')))-.27
    const count=10,width=(s-n)/(count-.5)
    for(let i=0;i<count;i++)rect('zebra',x+'-'+i,x,n+(i+.25)*width,2.87,width*.5)
  }
  // The dashed reference is the edge of the open lane beside parking, not an opposing lane.
  for(let i=0;i<24;i++)rect('guide','dash-'+i,14.82+i*4.47,-.62,1.59,.09)
  for(const side of ['north','south'] as const){
    const k=side==='north'?1:-1
    for(const [start,end] of [[6.08,14.25],[119.14,132.32]]){
      let a=start
      while(a<end){
        const b=Math.min(Math.floor(a)+1,end),u=romaCurb(a,side),v=romaCurb(b,side)
        paint.push({id:side+'-'+a,kind:'edge',points:[[a,u+.046*k],[b,v+.046*k],[b,v+.143*k],[a,u+.143*k]],holes:[]})
        a=b
      }
    }
  }
  const east=129.72
  const n=romaCurb(east-.175,'north')+.245,s=romaCurb(east-.175,'south')-.245
  rect('stop-line','stop-line',east,.5*(n+s),.35,s-n)
  for(const [i,[id,paths]] of Object.entries(stop).entries()){
    const [points,...holes]=paths.map(path=>path.map(([u,v]):GroundPoint=>[127+(.5-v)*2.46,(i-1.5)*1.038+(u-.5)*.817-.12]))
    paint.push({id,kind:'letter',points,holes})
  }
}

export function markingLayout(west=false){
  const paint:Paint[]=[],groups=new Map<string,RomaBay[]>()
  for(const b of [...romaBays(romaCurb),...(west?westBays():[])]){
    const row=b.id[0]
    if(!groups.has(row))groups.set(row,[])
    groups.get(row)!.push(b)
  }
  const rows=Array.from(groups.values(),b=>bayRow(b,paint))
  roadPaint(paint)
  const signs:Marker[]=[
    {kind:'straight',x:11.99,z:romaCurb(11.99,'north')-.406,zh:'直行',pt:''},
    {kind:'street',x:128.14,z:-5.74,zh:'羅馬街',pt:'RUA DE ROMA'},
  ]
  const drainage:Drain[]=[]
  for(const [x,side] of [[6.92,'north'],[12.36,'south'],[121.07,'south'],[127.85,'north']] as const){
    const slope=(romaCurb(x+.1,side)-romaCurb(x-.1,side))/.2
    drainage.push({kind:'grate',id:'drain-'+x,x,y:0,z:romaCurb(x,side)+(side==='north'?.403:-.403),
      width:.738,depth:.409,yaw:-Math.atan(slope)})
  }
  drainage.push(
    {kind:'round',id:'west-cover',x:3.04,z:1.38,y:0,width:.676,depth:.676,yaw:0},
    {kind:'round',id:'garage-cover',x:63.89,z:-6.26,y:.105,width:.498,depth:.498,yaw:0},
    {kind:'utility',id:'lobby-3',x:32.87,z:-10.53,y:.105,width:.963,depth:.683,yaw:0},
    {kind:'utility',id:'lobby-2',x:106.67,z:-9.87,y:.105,width:.813,depth:.68,yaw:0},
    {kind:'utility',id:'east-corner',x:132.14,z:-8.54,y:.105,width:1.12,depth:.713,yaw:0},
  )
  if(west){
    paintWest(paint,drainage)
    signs.push(
      {kind:'straight',x:-133.24,z:-7.26,zh:'直行',pt:''},
      {kind:'street',x:-139.78,z:3.83,zh:'羅馬街',pt:'RUA DE ROMA'}
    )
  }
  return {paint,rows,signs,drainage}
}
