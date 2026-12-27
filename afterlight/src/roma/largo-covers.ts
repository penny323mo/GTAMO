/** Folded glazing at Praça de Ferreira do Amaral and Avenida de Lisboa.
 * © OpenStreetMap contributors, ODbL 1.0. Inclinations and elevations are
 * estimates. Measurements and references in design/roma/largo-covers.md. */
import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Point} from '../world/types.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,type V} from './furnish-form.ts'

const plans:Record<number,Point[]>={
  823044815:[[-846.86,-453.32],[-841.4,-450.98],[-842.28,-448.93],[-847.75,-451.28]],
  826813135:[[-865.63,-397.36],[-860.03,-400.14],[-859.23,-398.55],[-858.7,-397.5],[-864.3,-394.72]],
  826813136:[[-858.49,-397.07],[-856.75,-393.77],[-861.97,-391.02],[-862.89,-392.76],[-863.72,-394.32]],
  826813158:[[-767.56,-459.79],[-761.26,-462.61],[-759.84,-459.47],[-762.08,-458.46],[-761.58,-457.38],[-767.68,-454.64],[-768.79,-457.1],[-766.75,-458.02]],
  572077913:[[-805.63,-302.04],[-795.77,-300.26],[-796.6,-295.61],[-806.45,-297.39]],
  572077915:[[-836.27,-349.09],[-833.84,-349.3],[-831.26,-349.52],[-830.22,-337.85],[-835.23,-337.43]],
}
const bend:Point[]=[[-770.42,-450.15],[-767.75,-451.35],[-765.2,-452.79],[-762.78,-454.43],[-760.51,-456.27],[-758.4,-458.31],[-756.5,-460.51],[-754.78,-462.88]]
const island:Point[]=[[-868.76,-392.86],[-869.18,-395.37],[-868.78,-397.89],[-867.57,-400.13],[-865.29,-402.03],[-863.35,-402.88],[-860.79,-403.08],[-858.31,-402.45],[-856.16,-401.05],[-854.58,-399.05],[-853.75,-396.63],[-853.74,-394.08],[-854.56,-391.68],[-856.13,-389.66],[-858.27,-388.27],[-860.77,-387.65],[-863.3,-387.86],[-865.65,-388.89],[-866.91,-390.06],[-867.53,-390.62]]
const between=([a,b]:Point,[c,d]:Point):Point=>[(a+c)/2,(b+d)/2]
const oxide=0x233d42,brass=0xc2ac7d,stone=0x999588

function landing(body:Form,detail:Form){
  const center:Point=[-861.46,-395.39]
  for(let j=0;j<island.length;j++){
    const ray=(p:Point,r:number,h:number):V=>[center[0]+(p[0]-center[0])*r,h,center[1]+(p[1]-center[1])*r]
    const a=island[j],b=island[(j+1)%island.length]
    body.tri(body.vertex(ray(a,0,.034),0xafa899),body.vertex(ray(a,1,.034),0xb2ab9f),body.vertex(ray(b,1,.034),0xbfb8ab))
    for(const r of [.59,.84,.97])
      detail.quad(ray(a,r,.041),ray(b,r,.041),ray(b,r+.018,.041),ray(a,r+.018,.041),r===.84?0xf3e8d4:0x544f4d)
    body.quad(ray(a,1,.034),ray(b,1,.034),ray(b,1,-.12),ray(a,1,-.12),stone)
  }
}

type Canopy={a:Point;b:Point;r:number;rise:number;slope:number}
function span(id:number,p:Point[]):Canopy{
  switch(id){
    case 826813135:return {a:p[2],b:between(p[0],p[4]),r:1.29,rise:.49,slope:1.44}
    case 826813136:return {a:between(p[0],p[1]),b:p[3],r:1.52,rise:.41,slope:1.24}
    case 572077915:return {a:p[1],b:between(p[3],p[4]),r:2.26,rise:.59,slope:1.35}
    case 572077913:return {a:between(p[0],p[3]),b:between(p[1],p[2]),r:2.09,rise:.53,slope:1.29}
    // The mapped inner bend overlaps the two-lane carriageway. Limit
    // this narrow return to the remaining land and keep both lanes open.
    case 826813158:return {a:[-765.89,-458.59],b:[-761.99,-461.36],r:.73,rise:.31,slope:.11}
    default:return {a:between(p[0],p[3]),b:between(p[1],p[2]),r:.99,rise:.36,slope:.19}
  }
}

function vault(id:number,metal:Form,glass:Form,detail:Form,lamps:Form,walls:Obstacle[]){
  const {a,b,r,rise,slope}=span(id,plans[id])
  const length=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length
  const yaw=-Math.atan2(uz,ux)
  const pt=(t:number,v:number,y:number):V=>[a[0]+ux*t-uz*v,y,a[1]+uz*t+ux*v]
  const edge=(t:number)=>2.38+slope*(1-t/length)
  const crown=(t:number,v:number)=>pt(t,v*r,edge(t)+rise*(1-.89*Math.abs(v)**1.5))
  const n=Math.ceil(length/1.7)
  for(const sign of [-1,1]){
    const side=sign*(r-.061)
    const [x,,z]=pt(length/2,side,0)
    walls.push({x,z,width:length-.58,depth:.174,height:1.05,yaw})
    const wall=(t:number,y:number,d=0)=>pt(t,side+d,y)
    const base=(t:number,d:number)=>wall(t,.29,d)
    for(const d of [-.071,.071])
      metal.quad(wall(.29,-.05,d),wall(length-.29,-.05,d),base(length-.29,d),base(.29,d),stone)
    metal.quad(base(.29,-.071),base(length-.29,-.071),base(length-.29,.071),base(.29,.071),stone)
    glass.quad(wall(.29,.29),wall(length-.29,.29),wall(length-.29,.92),wall(.29,.92),0x487479)
    detail.pipe(wall(.29,.94),wall(length-.29,.94),.054,.054,brass,6)
    detail.pipe(wall(.29,.33),wall(length-.29,.33),.031,.031,oxide,4,false)
    for(let k=0;k<=n;k++){
      const d=.29+(length-.58)*k/n
      const top=crown(d,sign)
      detail.pipe(wall(d,.17),top,.076,.058,oxide,6,false)
      detail.pipe(wall(d,edge(d)-.42),crown(k===n?d-.36:d+.36,sign),.04,.04,brass,4,false)
      if(k%2===0||k===n){
        const [u,,v]=wall(d,0)
        walls.push({x:u,z:v,width:.16,depth:.15,height:edge(d),yaw})
      }
      if(k<n)detail.pipe(wall(d,.46),crown(d+(length-.58)/n,sign),.032,.032,0x707975,4,false)
    }
    lamps.quad(wall(.19,edge(0)-.064),wall(length-.19,edge(length)-.064),
      wall(length-.19,edge(length)-.011),wall(.19,edge(0)-.011),0xffdca3)
  }
  const bands=6
  for(let k=0;k<bands;k++){
    const u=2*k/bands-1,v=2*(k+1)/bands-1
    glass.quad(crown(0,u),crown(0,v),crown(length,v),crown(length,u),[0x297075,0x5b8e90,0x97b4ad][Math.min(k,bands-1-k)])
    for(let j=0;j<=n;j++){
      const t=length*j/n,thick=j===0||j===n?.095:.037
      const l=crown(t,u),h=crown(t,v)
      if(j===0||j===n)metal.quad(l,h,pt(t,v*r,h[1]-.136),pt(t,u*r,l[1]-.136),oxide)
      detail.pipe(l,h,thick,thick,j%2?0x667575:0x29484c,5,false)
      if(j<n){
        const lo=crown(t+(length/n),j%2?u:v)
        detail.pipe(j%2?h:l,lo,.022,.022,0x668081,4,false)
      }
    }
    detail.pipe(crown(0,u),crown(length,u),.047,.047,0x638c89,5,false)
  }
  for(const side of [-1,1]){
    const lo=crown(0,side),hi=crown(length,side)
    metal.quad(lo,hi,pt(length,r*side,edge(length)),pt(0,r*side,edge(0)),oxide)
    detail.pipe(lo,hi,.071,.071,0x8a928b,6)
  }
}

export function createLargoCovers(data:Scenery){
  const root=new Group(),detail=new Group(),claimed=new Set<number>(),colliders:Obstacle[]=[]
  root.name='亞馬喇前地 · 玻璃上蓋'
  const frame=new Form(),glass=new Form(),ribs=new Form(),light=new Form()
  for(const key of Object.keys(plans)){
    const id=Number(key),rows=data.buildings.filter(b=>b.id===id),plan=plans[id]
    const kind=id===572077915||id===572077913?'roof':'yes'
    if(!rows.length||rows.some(b=>b.kind!==kind||b.heightSource!=='unknown'||b.height!==null||b.levels!==null||
      b.base!==0||b.points.length!==plan.length||b.points.some(([x,z],j)=>x!==plan[j][0]||z!==plan[j][1])))continue
    // The service-side return is only valid for this exact existing bend.
    if(id===826813158&&!data.roads.some(w=>w.id===192182433&&w.width===6.95&&w.layer===0&&
      !w.tunnel&&!w.bridge&&bend.every(([u,v],i)=>w.points[i+12]?.[0]===u&&w.points[i+12][1]===v)))continue
    claimed.add(id)
    vault(id,frame,glass,ribs,light,colliders)
  }
  if(claimed.has(826813135)&&claimed.has(826813136))landing(frame,ribs)
  const common={vertexColors:true,side:DoubleSide}
  const base=new MeshStandardMaterial({...common,roughness:.53,metalness:.17})
  const panes=new MeshStandardMaterial({...common,metalness:.32,roughness:.158,opacity:.79,transparent:true,depthWrite:false})
  const strips=new MeshStandardMaterial({...common,emissive:0xffcd8a})
  let released=false
  if(claimed.size){
    const make=(node:Group,form:Form,m:MeshStandardMaterial,title:string)=>{
      const item=new Mesh(form.geometry(),m)
      item.castShadow=m===base;item.receiveShadow=true;item.name=title;node.add(item)
    }
    make(root,frame,base,'石檻與收邊')
    make(root,glass,panes,'折玻璃')
    make(detail,ribs,base,'支架與扶手')
    make(detail,light,strips,'簷燈')
    detail.visible=false;root.add(detail)
  }
  return Object.assign(root,{colliders,claimed:claimed as ReadonlySet<number>,
    update(camera:Vector3,night:number,wet:number){
      if(released||!claimed.size)return
      const d=Math.hypot(camera.x+827,camera.z+391)
      detail.visible=d<(detail.visible?300:273)
      panes.roughness=.154-.068*wet;panes.envMapIntensity=1.7-night*.64
      base.roughness=.53-.24*wet;strips.emissiveIntensity=.11+night*2.1
    },
    dispose(){
      if(released)return
      released=true
      root.traverse(m=>{if(m instanceof Mesh)m.geometry.dispose()})
      for(const m of [base,panes,strips])m.dispose()
      colliders.length=0;detail.clear();root.removeFromParent();root.clear()
    }})
}
