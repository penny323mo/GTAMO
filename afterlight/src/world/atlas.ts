import {isCanopy} from './open-roofs.ts'
import {clamp,type District,type Point,type Edge} from './types.ts'
import {contains} from './index.ts'
import {surface,type Elevations} from './street.ts'
export type Port={region:string;zh:string;pt:string;point:Point;yaw:number;stopId?:number}
export const ports:Port[]=[
 {region:'新口岸',zh:'羅馬街',pt:'Rua de Roma',point:[24,-5.65],yaw:Math.PI/2-.115},
 {region:'中區',zh:'南灣大馬路',pt:'Avenida da Praia Grande',point:[-920.12,-767.33],yaw:1.508,stopId:2165427464},
 {region:'氹仔',zh:'巴波沙總督前地',pt:'Largo Governador Tamagnini Barbosa',point:[-1300.29,3925.92],yaw:-1.521,stopId:2165427941},
 {region:'路氹',zh:'路氹連貫公路',pt:'Estrada do Istmo',point:[-591.5,4521.39],yaw:2.711,stopId:10245171373},
 {region:'路環',zh:'恩尼斯總統前地',pt:'Largo do Presidente António Ramalho Eanes',point:[-3044.82,7268.41],yaw:1.374,stopId:4853223952},
 {region:'黑沙',zh:'賈梅士大馬路',pt:'Avenida de Luís de Camões',point:[-1502.11,8032.72],yaw:-1.979,stopId:2165428916}
]
const rotation=Math.atan2(.37578334,.92670755)
const C=Math.cos(rotation),S=Math.sin(rotation)
export class AtlasPlane {
  width:number;height:number;scale:number;minimum:number
  dx:number;dy:number
  constructor(w:number,h:number){
    this.width=w;this.height=h
    this.minimum=this.scale=Math.min(w/8800,h/14200)
    this.dx=w/2-950*this.scale;this.dy=h/2-2750*this.scale
  }
  screen([x,z]:Point):Point{
    return [this.dx+(x*C+z*S)*this.scale,this.dy+(z*C-x*S)*this.scale]
  }
  metric([i,j]:Point):Point{
    const u=(i-this.dx)/this.scale,v=(j-this.dy)/this.scale
    return [u*C-v*S,u*S+v*C]
  }
  transform(g:CanvasRenderingContext2D){
    g.translate(this.dx,this.dy);g.rotate(-rotation);g.scale(this.scale,this.scale)
  }
  zoom(factor:number,anchor:Point=[this.width/2,this.height/2]){
    const origin=this.metric(anchor)
    this.scale=clamp(this.scale*factor,this.minimum,Math.min(3,this.minimum*140))
    const now=this.screen(origin)
    this.move(anchor[0]-now[0],anchor[1]-now[1])
  }
  move(dx:number,dy:number){this.dx+=dx;this.dy+=dy}
  center(point:Point){
    const pixel=this.screen(point)
    this.move(this.width/2-pixel[0],this.height/2-pixel[1])
  }
}
export function routePoints(edges:Pick<Edge,'a'|'b'>[]|null):Point[]|null {
  if(!edges)return null
  return edges.length?[edges[0].a,...edges.map(e=>e.b)]:[]
}
export function landing(d:Pick<District,'roads'|'land'|'water'|'buildings'>,heights:Elevations,p:Point,clear:(x:number,z:number)=>boolean):Point|null {
  for(const radius of [0,.85,1.65,2.5,3.3,4.1,5.2,6.5,8,10,13,16]){
    const count=radius===0?1:Math.ceil(2*Math.PI*radius/.85)
    for(let i=0;i<count;i++){
      const a=i*2*Math.PI/count,x=p[0]+radius*Math.sin(a),z=p[1]+radius*Math.cos(a)
      if(!clear(x,z)||surface(d,heights,x,z,0).kind!=='land')continue
      if(d.buildings.some(b=>b.base<2.1 && !isCanopy(b) && contains(x,z,b.points)))continue
      return [x,z]
    }
  }
  return null
}
