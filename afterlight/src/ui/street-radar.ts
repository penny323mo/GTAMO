import {badge} from './map-badges.ts'
import {romaRadar} from './street-radar-roma.ts'
import {AtlasPlane} from '../world/atlas.ts'
import {isGardenPath,isLawn} from '../world/ground-cover.ts'
import {ahead} from './way.ts'
import type {District,Point,Position,Road} from '../world/types.ts'
import {bridge,apron} from '../roma/coast-survey.ts'
import {lake,basin} from '../roma/plaza-profile.ts'

/** A pursuit on the map: who is after the player, and where they are looking. */
export type Chase={units:readonly (Position&{yaw?:number;foot?:boolean})[];search?:Position&{r:number}}
const tau=Math.PI*2
const unit=new AtlasPlane(1,1)
unit.dx=unit.dy=0;unit.scale=1
const [eastX,eastY]=unit.screen([1,0])
const east=Math.atan2(eastY,eastX)
const bearing=(yaw:number)=>Math.PI/2-yaw+east

function trace(g:CanvasPath,points:Point[]){
  for(let i=0;i<points.length;i++){
    const [x,z]=points[i]
    if(i)g.lineTo(x,z)
    else g.moveTo(x,z)
  }
}

// A worker view is a fresh structured clone. Reuse the long island outlines
// only for matching coordinates, never by ID alone. Keep just the current set.
function shorelines(d:District,previous?:District,paths?:Path2D[]){
  if(typeof Path2D==='undefined')return
  if(d===previous&&paths)return paths
  return d.land.map(({points},i)=>{
    const old=previous?.land[i]?.points
    if(paths?.[i]&&old&&points.length===old.length&&
       points.every((p,j)=>p[0]===old[j][0]&&p[1]===old[j][1]))return paths[i]
    const shape=new Path2D()
    trace(shape,points);shape.closePath()
    return shape
  })
}

// North-up, as in the street guide. The static chart has half a radius
// extra on all sides so that one crop can follow many frames of movement.
function paint(g:CanvasRenderingContext2D,d:District,plane:AtlasPlane,land?:Path2D[]){
  g.resetTransform()
  g.fillStyle='#104360';g.fillRect(0,0,plane.width,plane.height)
  g.save()
  plane.transform(g)
  g.lineJoin='round';g.lineCap='round'
  function path(points:Point[]){
    g.beginPath();trace(g,points)
  }
  function patch(points:Point[],ink:string){
    path(points);g.closePath();g.fillStyle=ink;g.fill()
  }
  function line(ink:string,width:number){
    g.strokeStyle=ink;g.lineWidth=width;g.stroke()
  }
  if(land){
    g.fillStyle='#29394a';g.strokeStyle='#72b3c5';g.lineWidth=1.5
    for(const shape of land){g.fill(shape);g.stroke(shape)}
  }else for(const p of d.land){
    patch(p.points,'#29394a');line('#72b3c5',1.5)
  }
  for(const p of d.parks)if(isLawn(p.id))patch(p.points,'#39735d')
  const local=romaRadar(g,d,plane)
  local?.ground()
  for(const p of d.water)patch(p.points,p.id===402296680||p.id===402296681?'#166e91':'#104360')
  for(const p of [lake,basin])patch(p,'#166e91')
  for(const p of [bridge,apron])patch(p,'#a5bcc1')
  for(const b of d.buildings){
    patch(b.points,'#485e71');line('#1b2d3d',1)
  }
  for(const r of d.paths){
    if(!r.tunnel){path(r.points);line('#84c6ae',1.35)}
  }
  local?.paths()
  function lane(r:Road,edge:boolean){
    if(r.tunnel||isGardenPath(r.id))return
    const ink=r.bridge?'#fff0c5':r.kind==='service'?'#879dab':'#c0ccd1'
    const color=edge?'#122636':ink,width=Math.max(3,r.width)+(edge?2.4:0)
    if(local?.ends(r,color,width))return
    path(r.points);line(color,width)
  }
  // Stroke all casings before the interiors so ordinary junctions connect.
  // A bridge's own casing must still mask the street below it.
  for(const raised of [false,true])for(const edge of [true,false]){
    for(const road of d.roads)if(Boolean(road.bridge)===raised)lane(road,edge)
    if(!raised&&!edge)local?.surface()
  }
  g.restore()
}

function markers(g:CanvasRenderingContext2D,heading:number,look:number,service?:Point,spin=0){
  // Fixed 96-unit design space. Thin outlines stay legible over light roads.
  g.lineJoin='round';g.lineCap='round'
  const disc=(x:number,y:number,r:number,ink:string)=>{
    g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=ink;g.fill()
  }
  const angle=bearing(look)
  const glow=g.createRadialGradient(0,0,4,0,0,31)
  glow.addColorStop(0,'#75fadd88');glow.addColorStop(1,'#91ffeb16')
  g.beginPath();g.arc(0,0,31,angle-.53,angle+.53);g.lineTo(0,0)
  g.closePath();g.fillStyle=glow;g.fill()
  g.beginPath();g.arc(0,0,31,angle-.33,angle+.33)
  g.lineWidth=1.4;g.strokeStyle='#b0fff2';g.stroke()
  if(service){
    const [dx,dy]=service,d=Math.hypot(dx,dy)
    // Do not let an on-site marker cover the driver's arrow, or a distant
    // workshop hide the fixed north label.
    const k=Math.min(1,(dy<0&&Math.abs(dx)<-dy*.38?26:39)/d)
    if(d>13){
      const x=dx*k,y=dy*k
      g.beginPath();g.moveTo(x,y-4.5);g.lineTo(x+4.5,y);g.lineTo(x,y+4.5);g.lineTo(x-4.5,y)
      g.closePath();g.fillStyle='#ffc475';g.fill();g.strokeStyle='#49331f';g.lineWidth=1.5;g.stroke()
    }
  }
  g.save();g.translate(0,-39);g.rotate(-spin);g.translate(0,39)
  disc(0,-39,7.2,'#102534')
  g.fillStyle='#ffe1aa';g.textAlign='center';g.textBaseline='middle'
  g.font='800 10px system-ui,sans-serif';g.fillText('N',0,-38.5)
  g.restore()
  disc(0,0,10,'#07192877')
  g.rotate(bearing(heading)+Math.PI/2)
  g.beginPath();g.moveTo(0,-10);g.lineTo(6.75,7.1);g.lineTo(0,4.35);g.lineTo(-6.75,7.1)
  g.closePath();g.lineWidth=2.4;g.strokeStyle='#0a1f2d';g.stroke()
  g.fillStyle='#83ffe1';g.fill()
}

export class StreetRadar {
  private canvas:HTMLCanvasElement
  private base:HTMLCanvasElement
  private plane=new AtlasPlane(1,1)
  private district?:District
  private land?:Path2D[]
  private size=0
  private drive=false
  private x=0
  private z=0
  private heading=0
  private look=0
  private sx?:number
  private sz?:number
  private last=-Infinity
  private disposed=false
  private hunted=false
  private way?:readonly Point[]
  /** The map turns so that up is straight ahead, as in a car. */
  private readonly turning:boolean
  constructor(canvas:HTMLCanvasElement,turning=false){
    this.turning=turning
    this.canvas=canvas
    this.base=canvas.ownerDocument.createElement('canvas')
  }
  draw(d:District,p:Position,heading:number,lookYaw:number,drive:boolean,nowMs:number,service?:Point,chase?:Chase|readonly Position[],way?:readonly Point[],food?:readonly Position[],shops?:readonly Position[],flag?:Position,wear?:readonly Position[]){
    if(this.disposed)return
    const {canvas,base,turning}=this,units=chase&&('units'in chase?chase.units:chase),search=chase&&'units'in chase?chase.search:undefined,busy=!!(units?.length||search)
    const css=Math.min(canvas.clientWidth,canvas.clientHeight)
    if(!css)return
    const dpr=Math.min(3,canvas.ownerDocument.defaultView?.devicePixelRatio||1)
    const size=Math.min(432,2*Math.ceil(css*dpr/2))
    const resize=size!==this.size||canvas.width!==size||canvas.height!==size
    const rebuild=resize||this.district!==d||drive!==this.drive
    if(busy&&!rebuild&&nowMs>=this.last&&nowMs-this.last<66)return
    if(!busy&&!this.hunted&&!rebuild&&this.sx===service?.[0]&&this.sz===service?.[1]&&this.way===way&&nowMs>=this.last){
      if(nowMs-this.last<50)return
      if(this.x===p.x&&this.z===p.z&&this.heading===heading&&this.look===lookYaw)return
    }
    const g=canvas.getContext('2d'),back=base.getContext('2d')
    if(!g||!back)return
    if(resize){
      this.size=canvas.width=canvas.height=size
      base.width=base.height=size*1.5
    }
    const centre:Point=[p.x,p.z],r=size/2
    let [x,y]=this.plane.screen(centre)
    if(rebuild||x<r||y<r||x+r>base.width||y+r>base.height){
      this.plane=new AtlasPlane(base.width,base.height)
      this.plane.scale=r/(drive?turning?165:120:turning?80:72)
      this.plane.center(centre)
      this.land=shorelines(d,this.district,this.land)
      paint(back,d,this.plane,this.land)
      x=base.width/2;y=base.height/2
    }
    g.resetTransform()
    g.clearRect(0,0,size,size)
    g.save()
    g.beginPath();g.arc(r,r,r,0,tau);g.clip()
    const spin=turning?-Math.PI/2-bearing(lookYaw):0
    if(turning){g.translate(r,r);g.rotate(spin);g.drawImage(base,-x,-y)}
    else{g.drawImage(base,x-r,y-r,size,size,0,0,size,size);g.translate(r,r)}
    g.scale(r/48,r/48)
    if(search){
      const [u,v]=this.plane.screen([search.x,search.z]),a=(u-x)*48/r,b=(v-y)*48/r
      g.beginPath();g.arc(a,b,search.r*this.plane.scale*48/r,0,tau)
      g.fillStyle='#ff4b3e3d';g.fill();g.lineWidth=1.2;g.strokeStyle='#ff6a5cb0';g.stroke()
    }
    if(way&&way.length>1){
      // The way to go, along streets that may be driven in that direction.
      g.beginPath()
      ahead(way,p).line.forEach((q,i)=>{
        const [u,v]=this.plane.screen(q),a=(u-x)*48/r,b=(v-y)*48/r
        if(i)g.lineTo(a,b);else g.moveTo(a,b)
      })
      g.lineJoin='round';g.lineCap='round'
      g.lineWidth=6;g.strokeStyle='#3a2508';g.stroke()
      g.lineWidth=3.8;g.strokeStyle='#ffb13d';g.stroke()
    }
    if(shops?.length){
      // A spray can where a car can change its colour. Hunted, the closest one shows on the rim as well.
      const close=shops.reduce((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)<Math.hypot(b.x-p.x,b.z-p.z)?a:b)
      const [u,v]=this.plane.screen([close.x,close.z]);let a=(u-x)*48/r,b=(v-y)*48/r;const d=Math.hypot(a,b)
      if(d<42||busy&&drive){
        if(d>40){a*=40/d;b*=40/d}
        g.save();g.translate(a,b);if(turning)g.rotate(-spin)
        badge(g,'spray');g.restore()
      }
    }
    if(flag){
      // The chequered flag of the circuit's line.
      const [u,v]=this.plane.screen([flag.x,flag.z]),a=(u-x)*48/r,b=(v-y)*48/r
      if(Math.hypot(a,b)<42){
        g.save();g.translate(a,b);if(turning)g.rotate(-spin);badge(g,'race')
        g.restore()
      }
    }
    // The two nearest clothes shops, for somebody on foot.
    if(wear&&!drive)for(const c of [...wear].sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)).slice(0,2)){
      const [u,v]=this.plane.screen([c.x,c.z]),a=(u-x)*48/r,b=(v-y)*48/r
      if(Math.hypot(a,b)>41)continue
      g.save();g.translate(a,b);if(turning)g.rotate(-spin);badge(g,'wear');g.restore()
    }
    const closest=food&&food.length>3?[...food].sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z)).slice(0,3):food
    for(const f of closest??[]){
      // A bun, so that somebody who is hurt knows where to go.
      const [u,v]=this.plane.screen([f.x,f.z]),a=(u-x)*48/r,b=(v-y)*48/r
      if(Math.hypot(a,b)>42)continue
      g.beginPath();g.arc(a,b,3.5,0,tau);g.fillStyle='#f0a63c';g.fill();g.lineWidth=1.2;g.strokeStyle='#4a2608';g.stroke()
      g.beginPath();g.moveTo(a-2.6,b);g.lineTo(a+2.6,b);g.stroke()
    }
    let mark:Point|undefined
    if(service){
      const [u,v]=this.plane.screen(service)
      mark=[(u-x)*48/r,(v-y)*48/r]
    }
    // Those after the player go under the player's own arrow.
    if(turning)for(const c of units??[])this.unit(g,c,x,y,r,nowMs)
    markers(g,heading,lookYaw,mark,spin)
    this.hunted=busy
    if(!turning)for(const c of units??[]){
      const [u,v]=this.plane.screen([c.x,c.z]),dx=(u-x)*48/r,dy=(v-y)*48/r,k=Math.min(1,41/Math.hypot(dx,dy))
      g.beginPath();g.arc(dx*k,dy*k,4.6,0,tau);g.fillStyle=nowMs%500<250?'#ff4b3e':'#4d8dff';g.fill()
      g.lineWidth=1.4;g.strokeStyle='#fff';g.stroke()
    }
    g.restore()
    this.district=d;this.drive=drive;this.last=nowMs
    this.x=p.x;this.z=p.z;this.heading=heading;this.look=lookYaw
    this.way=way
    this.sx=service?.[0];this.sz=service?.[1]
  }
  /** A police car with its blue and red lamps, and how far it can see. Beyond
   * the map it is an arrow on the rim: run the other way. */
  private unit(g:CanvasRenderingContext2D,c:Position&{yaw?:number;foot?:boolean},x:number,y:number,r:number,now:number){
    const [u,v]=this.plane.screen([c.x,c.z]),dx=(u-x)*48/r,dy=(v-y)*48/r,d=Math.hypot(dx,dy),red=now%700<350
    g.save()
    if(d>42){
      if(c.foot){g.restore();return}
      g.rotate(Math.atan2(dy,dx));g.beginPath();g.moveTo(47,0);g.lineTo(35,7.5);g.lineTo(38,0);g.lineTo(35,-7.5);g.closePath()
      g.fillStyle=red?'#ff3b30':'#3f8cff';g.fill();g.lineWidth=1.5;g.strokeStyle='#fff';g.stroke();g.restore()
      return
    }
    g.translate(dx,dy);g.rotate(bearing(c.yaw??0))
    if(c.foot){
      g.beginPath();g.arc(0,0,3.1,0,tau);g.fillStyle='#3f8cff';g.fill();g.lineWidth=1.3;g.strokeStyle='#fff';g.stroke();g.restore()
      return
    }
    const far=62*this.plane.scale*48/r
    g.beginPath();g.moveTo(0,0);g.arc(0,0,far,-.5,.5);g.closePath();g.fillStyle='#ff4b3e38';g.fill()
    g.beginPath();g.moveTo(8,0);g.lineTo(5,4);g.lineTo(-6.5,4);g.lineTo(-6.5,-4);g.lineTo(5,-4);g.closePath()
    g.fillStyle='#fff';g.fill();g.lineWidth=1.4;g.strokeStyle='#0a1f2d';g.stroke()
    for(const [side,ink] of [[-1,red?'#ff3b30':'#7a211c'],[1,red?'#1d3f78':'#3f8cff']] as const){
      g.beginPath();g.moveTo(-3,0);g.lineTo(2,0);g.lineTo(2,side*3.3);g.lineTo(-3,side*3.3);g.closePath();g.fillStyle=ink;g.fill()
    }
    g.restore()
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.district=undefined
    this.land=undefined
    this.base.width=this.base.height=1
  }
}
