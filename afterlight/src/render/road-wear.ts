import {BufferGeometry,CanvasTexture,DoubleSide,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace,type Group} from 'three'
import {rand} from './geometry.ts'
import {mix,type Marker,type Point,type Road} from '../world/types.ts'

/** What years of traffic leave on a road: polished wheel tracks, oil, trench
 * repairs, cracks, covers, gutters and painted words. All in one atlas and one draw. */
const size=1024
export const cells={
  lane0:[0,0,128,512],lane1:[132,0,128,512],lane2:[264,0,128,512],
  round:[400,0,128,128],cover:[400,132,128,96],grate:[400,232,128,64],
  patch0:[532,0,160,256],patch1:[696,0,160,256],patch2:[860,0,160,256],
  crack0:[532,260,160,250],crack1:[696,260,160,250],gutter:[860,260,64,250],
  bus:[0,520,256,440],tray:[400,300,128,128],turn:[928,260,94,250],stain:[860,520,160,210],gum:[860,736,160,210],
  ahead:[272,520,100,440],left:[380,520,150,440],right:[540,520,150,440],zigzag:[700,520,150,440],
} as const
export type Cell=keyof typeof cells
/** A flat mark on the road. x,z is the centre; along is its length in the direction of travel. */
export type Mark={cell:Cell;x:number;z:number;yaw:number;across:number;along:number;flip?:boolean}

/** Covers, repairs and cracks of one road, placed by its own number so they never move. */
export function roadMarks(r:Road,clear:(i:number)=>[number,number]):Mark[]{
  const random=rand(r.id),marks:Mark[]=[],lanes=Math.max(1,r.lanes),lane=r.width/lanes
  let next=5+random()*14,travelled=0
  for(let i=1;i<r.points.length;i++){
    const a=r.points[i-1],b=r.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1])
    if(len<.01)continue
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,yaw=Math.atan2(u,v),[lo,hi]=clear(i)
    const put=(cell:Cell,l:number,side:number,across:number,along:number,flip=false)=>{
      if(l-along/2<lo||l+along/2>hi)return
      marks.push({cell,x:a[0]+l*u-side*v,z:a[1]+l*v+side*u,yaw,across,along,flip})
    }
    while(next<travelled+len){
      const l=next-travelled,k=Math.floor(random()*lanes),centre=(k+.5)*lane-r.width/2,pick=random()
      if(pick<.3)put('round',l,centre+(random()-.5)*.5,.78,.78)
      else if(pick<.44)put('cover',l,centre+(random()-.5)*.8,1.05,.78)
      else if(pick<.62){
        const n=Math.floor(random()*3) as 0|1|2
        put(`patch${n}`,l,centre+(random()-.5)*(lane-2.2),1.2+random()*.9,2.4+random()*4.6)
      }else if(pick<.7)put(`patch${random()<.5?0:1}`,l,0,r.width-.5,.75+random()*.4)
      else put(random()<.5?'crack0':'crack1',l,centre+(random()-.5)*.8,1.5+random(),3+random()*3,random()<.5)
      if(random()<.55)put('grate',l+3,(random()<.5?-1:1)*(r.width/2-.27),.36,.62)
      next+=7+random()*13
    }
    // Whole lanes dug up and laid again, a shade off the rest, with a sealed edge.
    const fresh=rand(r.id^i*0x9e37)
    if(len>26&&r.width/lanes>2.6)for(let l=6+fresh()*16;l<len-12;l+=26+fresh()*44){
      const k=Math.floor(fresh()*lanes),long=Math.min(7+fresh()*15,len-l-5),n=fresh()<.62?0:fresh()<.6?1:2
      put(`patch${n as 0|1|2}`,l+long/2,(k+.5)*lane-r.width/2,lane-.24,long)
    }
    // Drains down both gutters at the spacing they really have.
    for(let l=9+fresh()*6;l<len-6;l+=17+fresh()*6)for(const side of r.oneway&&r.width<5?[1]:[-1,1])put('grate',l,side*(r.width/2-.27),.36,.62)
    travelled+=len
  }
  return marks
}
/** Where streets meet, every turning wheel scrubs the surface and every pipe has
 * its cover. on says whether a spot is carriageway, clear of zebras and words. */
export function jointMarks(at:Point,radius:number,seed:number,on:(x:number,z:number)=>boolean):Mark[]{
  const random=rand(seed^0x6a01),marks:Mark[]=[]
  const lay=(cell:Cell,far:number,across:number,along:number)=>{
    for(let k=0;k<7;k++){
      const a=random()*Math.PI*2,d=Math.sqrt(random())*far,m:Mark={cell,x:at[0]+Math.sin(a)*d,z:at[1]+Math.cos(a)*d,yaw:random()*Math.PI*2,across,along,flip:random()<.5}
      const s=Math.sin(m.yaw),c=Math.cos(m.yaw),w=across/2+.25,l=along/2+.25
      if(![[-w,-l],[w,-l],[w,l],[-w,l],[0,0],[w,0],[-w,0]].every(([u,v])=>on(m.x-u!*c+v!*s,m.z+u!*s+v!*c))||!clearOf(m,marks))continue
      marks.push(m);return
    }
  }
  const big=radius>4.5
  for(let i=0;i<(big?3:1);i++)lay('turn',radius*1.5,2.6,7)
  lay(random()<.6?'patch0':'patch1',radius*1.3,1.5+random(),2.4+random()*3);if(big)lay('patch2',radius*1.6,1.3,2+random()*2)
  lay('round',radius,.78,.78);lay('cover',radius*1.5,1.05,.78);if(big){lay('round',radius*1.6,.78,.78);lay('crack0',radius*1.3,1.8,4.5)}
  return marks
}
const painted:ReadonlySet<Cell>=new Set(['bus','ahead','left','right','zigzag'])
/** White arrows in each lane on the way to a junction, as Macau paints them:
 * the kerb lane, on the left, shows the left turn and the far lane the right. */
export function laneArrows(r:Road,roads:Iterable<Road>):Mark[]{
  if(r.kind==='service'||r.lanes<2||r.width/r.lanes<2.6)return []
  const marks:Mark[]=[],others=[...roads].filter(o=>o!==r&&o.kind!=='service')
  for(const way of r.oneway?[1]:[1,-1]){
    const p=way>0?r.points:[...r.points].reverse(),ids=way>0?r.nodes:[...r.nodes].reverse()
    const end=p.at(-1)!,before=p.at(-2)!,len=Math.hypot(end[0]-before[0],end[1]-before[1])
    if(len<22)continue
    const u=(end[0]-before[0])/len,v=(end[1]-before[1])/len
    let left=false,right=false,ahead=false
    for(const o of others)for(let i=0;i<o.nodes.length;i++)if(o.nodes[i]===ids.at(-1))for(const step of o.oneway?[1]:[1,-1]){
      const next=o.points[i+step]
      if(!next)continue
      const dx=next[0]-end[0],dz=next[1]-end[1],turn=Math.atan2(u*dz-v*dx,u*dx+v*dz)
      if(Math.abs(turn)<.6)ahead=true
      else if(Math.abs(turn)<2.5){if(turn<0)left=true;else right=true}
    }
    if(!left&&!right)continue
    const lanes=r.oneway?r.lanes:Math.floor(r.lanes/2),lane=r.width/r.lanes
    if(lanes<2)continue
    for(let k=0;k<lanes;k++){
      // Lanes are counted from the kerb on the left of the way they run.
      const side=-r.width/2+(k+.5)*lane
      const cell:Cell=k===0&&left?'left':k===lanes-1&&right?'right':ahead?'ahead':right?'right':'left'
      for(const back of [15,37])if(back+4<len){
        const l=len-back
        marks.push({cell,x:before[0]+l*u-side*v,z:before[1]+l*v+side*u,yaw:Math.atan2(u,v),across:cell==='ahead'?.95:1.5,along:4.8})
      }
    }
  }
  return marks
}
/** Whether a mark keeps off other paint. */
export const clearOf=(m:Mark,others:readonly Mark[])=>others.every(o=>Math.hypot(m.x-o.x,m.z-o.z)>(m.along+o.along)/2+.3||
  Math.abs((m.x-o.x)*Math.cos(o.yaw)-(m.z-o.z)*Math.sin(o.yaw))>(m.across+o.across)/2)
/** Two mapped ways often lie half across each other. A drain needs a real kerb
 * beside it, and a relaid lane must not run out into the other way. */
export function atKerb(m:Mark,other:(x:number,z:number)=>boolean){
  if(m.cell!=='grate'&&!(m.cell.startsWith('patch')&&m.along>6))return true
  const s=Math.sin(m.yaw),k=Math.cos(m.yaw),w=m.cell==='grate'?.6:m.across/2,d=m.along/2
  return ![[-w,-d],[w,-d],[-w,0],[w,0],[-w,d],[w,d]].some(([a,l])=>other(m.x-a!*k+l!*s,m.z+a!*s+l!*k))
}
/** Yellow zigzag along the kerb where buses pull in. */
export const busBays=(stops:readonly Mark[]):Mark[]=>stops.filter(m=>m.cell==='bus').flatMap(m=>[8,11.4,14.8].map(d=>({...m,cell:'zigzag' as const,
  x:m.x+Math.sin(m.yaw)*d,z:m.z+Math.cos(m.yaw)*d,across:2.3,along:3.4})))
/** Words painted for the bus lane just before a stop, on the kerb side of the nearest street. */
export function busStopMarks(stops:readonly Marker[],roads:Iterable<Road>):Mark[]{
  const list=[...roads],marks:Mark[]=[]
  for(const stop of stops){
    let best:{d:number;x:number;z:number;yaw:number}|undefined
    for(const r of list){
      if(r.kind==='service'||r.width<5.5)continue
      for(let i=1;i<r.points.length;i++){
        const a=r.points[i-1],b=r.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1])
        if(len<16)continue
        let u=(b[0]-a[0])/len,v=(b[1]-a[1])/len
        const dx=stop.p[0]-a[0],dz=stop.p[1]-a[1],l=dx*u+dz*v,side=dz*u-dx*v
        const d=Math.abs(side)-r.width/2
        if(l<9||l>len-7||d>9||best&&Math.abs(d)>=best.d)continue
        // Traffic keeps left. On a two-way street the stop's own side names the direction.
        if(!r.oneway&&side>0){u=-u;v=-v}
        const lateral=r.oneway?Math.sign(side)*(r.width/2-1.75):side>0?r.width/2-1.75:-(r.width/2-1.75)
        const along=l+(u*(b[0]-a[0])+v*(b[1]-a[1])>0?-3:3)
        const U=(b[0]-a[0])/len,V=(b[1]-a[1])/len
        best={d:Math.abs(d),x:a[0]+along*U-lateral*V,z:a[1]+along*V+lateral*U,yaw:Math.atan2(u,v)}
      }
    }
    if(best&&!marks.some(m=>Math.hypot(m.x-best!.x,m.z-best!.z)<14))marks.push({cell:'bus',x:best.x,z:best.z,yaw:best.yaw,across:2.5,along:5})
  }
  return marks
}

let atlas:CanvasTexture|undefined
function paint(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size
  const c=canvas.getContext('2d')!,r=rand(20261231)
  const area=(cell:Cell,draw:(w:number,h:number)=>void)=>{
    const [x,y,w,h]=cells[cell]
    c.save();c.beginPath();c.rect(x,y,w,h);c.clip();c.translate(x,y);draw(w,h);c.restore()
  }
  const blot=(x:number,y:number,s:number,rgb:string,alpha:number)=>{
    const g=c.createRadialGradient(x,y,0,x,y,s)
    g.addColorStop(0,`rgba(${rgb},${alpha})`);g.addColorStop(1,`rgba(${rgb},0)`)
    c.fillStyle=g;c.fillRect(x-s,y-s,s*2,s*2)
  }
  for(const [n,name] of (['lane0','lane1','lane2'] as const).entries())area(name,(w,h)=>{
    // Smooth bands across the lane. Nothing touches the ends, so tiles always join.
    const g=c.createLinearGradient(0,0,w,0)
    for(const [t,a] of [[0,0],[.08,.04],[.18,.30],[.29,.36],[.4,.09],[.5,.33],[.6,.09],[.71,.36],[.82,.30],[.92,.04],[1,0]])g.addColorStop(t,`rgba(24,23,22,${a})`)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<26;i++)blot(w*(.42+r()*.16),30+r()*(h-60),3+r()*9,'12,11,10',.1+r()*.22)
    for(let i=0;i<16;i++)blot(r()*w,50+r()*(h-100),18+r()*34,i%2?'150,146,138':'20,20,20',.05+r()*.09)
    if(n){c.strokeStyle='rgba(12,12,12,.34)';c.lineWidth=5;const x=w*(n===1?.26:.72);c.beginPath();c.moveTo(x,60);c.quadraticCurveTo(x+4,h*.3,x+(n===1?9:-7),h*.55);c.stroke()}
  })
  area('gutter',(w,h)=>{
    const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(28,25,21,.62)');g.addColorStop(.35,'rgba(34,31,26,.34)');g.addColorStop(1,'rgba(34,31,26,0)')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    for(let i=0;i<50;i++){c.fillStyle=`rgba(${r()<.5?'120,98,58':'70,64,50'},${.3+r()*.4})`;c.fillRect(r()*r()*w,8+r()*(h-16),1+r()*3,1+r()*4)}
  })
  const speckle=(w:number,h:number,n:number)=>{for(let i=0;i<n;i++){const v=r()<.5?20:150;c.fillStyle=`rgba(${v},${v},${v},${.1+r()*.2})`;c.fillRect(6+r()*(w-12),6+r()*(h-12),1.5,1.5)}}
  for(const [name,fill] of [['patch0','rgba(44,44,46,.34)'],['patch1','rgba(60,59,58,.38)'],['patch2','rgba(146,142,134,.42)']] as const)area(name,(w,h)=>{
    c.fillStyle=fill;c.beginPath();c.moveTo(7,8);for(let y=8;y<h-8;y+=16)c.lineTo(7+r()*1.6,y);c.lineTo(8,h-7);for(let x=8;x<w-8;x+=16)c.lineTo(x,h-8+r()*1.6);c.lineTo(w-7,h-8);for(let y=h-8;y>8;y-=16)c.lineTo(w-8+r()*1.6,y);c.closePath();c.fill()
    // The saw cut round it: sealed in places, worn away in others, never one even line.
    for(const [x0,y0,x1,y1] of [[8,8,8,h-8],[w-8,8,w-8,h-8],[8,8,w-8,8],[8,h-8,w-8,h-8]] as const){
      const n=Math.round(Math.hypot(x1-x0,y1-y0)/13)
      for(let i=0;i<n;i++){
        const a=i/n,b=(i+1.15)/n,q=r();if(q<.16)continue
        c.strokeStyle=`rgba(20,19,18,${(.1+q*.34).toFixed(2)})`;c.lineWidth=1.2+r()*2;c.beginPath()
        c.moveTo(x0+(x1-x0)*a,y0+(y1-y0)*a);c.lineTo(x0+(x1-x0)*Math.min(1,b),y0+(y1-y0)*Math.min(1,b));c.stroke()
      }
    }
    for(let i=0;i<9;i++)blot(w*(.25+r()*.5),h*(.2+r()*.6),14+r()*26,i%2?'26,25,24':'150,146,138',.05+r()*.07)
    speckle(w,h,500)
  })
  for(const name of ['crack0','crack1'] as const)area(name,(w,h)=>{
    const run=(x:number,y:number,dx:number,n:number,width:number)=>{
      c.strokeStyle='rgba(14,13,12,.72)';c.lineWidth=width;c.lineJoin='round';c.beginPath();c.moveTo(x,y)
      for(let i=0;i<n;i++){x=Math.max(8,Math.min(w-8,x+dx+(r()-.5)*17));y+=8+r()*7;if(y>h-8)break;c.lineTo(x,y);if(n>10&&r()<.17)branches.push([x,y,r()<.5?-7:7])}
      c.stroke()
    },branches:[number,number,number][]=[]
    run(w*(.35+r()*.3),8,0,26,2.6);for(const [x,y,d] of branches)run(x,y,d,6,1.6)
  })
  area('round',(w)=>{
    const o=w/2;c.fillStyle='rgba(28,27,25,.9)';c.beginPath();c.arc(o,o,61,0,7);c.fill()
    c.fillStyle='#625d56';c.beginPath();c.arc(o,o,55,0,7);c.fill();c.fillStyle='#4a4641';c.beginPath();c.arc(o,o,48,0,7);c.fill()
    c.fillStyle='#77716a';for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++)if(x*x+y*y<18)c.fillRect(o+x*10-3,o+y*10-3,6,6)
    c.fillStyle='#1b1a18';c.fillRect(o-46,o-5,8,10);c.fillRect(o+38,o-5,8,10)
  })
  area('cover',(w,h)=>{
    c.fillStyle='rgba(26,25,23,.92)';c.fillRect(2,2,w-4,h-4);c.fillStyle='#5b5751';c.fillRect(7,7,w-14,h-14)
    c.fillStyle='#46423d';c.fillRect(12,12,w/2-15,h-24);c.fillRect(w/2+3,12,w/2-15,h-24)
    c.fillStyle='#726c64';for(let y=18;y<h-18;y+=11)for(let x=18;x<w-18;x+=11)if(Math.abs(x-w/2)>8)c.fillRect(x,y,5,5)
  })
  area('grate',(w,h)=>{
    c.fillStyle='#5e5a54';c.fillRect(1,1,w-2,h-2);c.fillStyle='#0c0c0b';c.fillRect(7,7,w-14,h-14)
    c.fillStyle='#6d6861';for(let x=14;x<w-10;x+=12)c.fillRect(x,6,5,h-12);c.fillRect(7,h/2-3,w-14,5)
  })
  // Two tyres swung round a corner: darkest in the middle of the turn.
  area('turn',(w,h)=>{
    for(const x of [.16,.62])for(let i=0;i<60;i++){
      const t=i/59,a=Math.sin(Math.PI*t)**.8,y=6+t*(h-12),u=w*(x+.2*(4*(t-.5)**2))+4
      c.fillStyle=`rgba(18,17,16,${(.34*a).toFixed(3)})`;c.fillRect(u,y,11,(h-12)/59+.4);c.fillStyle=`rgba(18,17,16,${(.16*a).toFixed(3)})`;c.fillRect(u-3,y,17,(h-12)/59+.4)
    }
  })
  // A steel tray filled with the paving around it: only the rim and two lifting keys show.
  area('tray',(w,h)=>{
    c.fillStyle='rgba(30,30,30,.16)';c.fillRect(4,4,w-8,h-8)
    c.strokeStyle='rgba(22,22,21,.85)';c.lineWidth=7;c.strokeRect(7,7,w-14,h-14);c.strokeStyle='#8d8b85';c.lineWidth=3;c.strokeRect(7,7,w-14,h-14)
    for(const x of [.28,.72]){c.fillStyle='#8d8b85';c.fillRect(w*x-7,h/2-5,14,10);c.fillStyle='#191918';c.fillRect(w*x-4,h/2-2,8,4)}
  })
  // Something spilt and walked through, darkest where it dried last.
  area('stain',(w,h)=>{
    for(let i=0;i<26;i++)blot(w*(.5+(r()-.5)*.42),h*(.5+(r()-.5)*.5),9+r()*24,'30,24,19',.09+r()*.13)
    for(let i=0;i<40;i++)blot(w*(.14+r()*.72),h*(.1+r()*.8),1.5+r()*3.5,'24,20,16',.35+r()*.3)
  })
  // Chewing gum trodden flat, black with age, some still pale.
  area('gum',(w,h)=>{
    for(let i=0;i<34;i++){c.fillStyle=i%5?`rgba(38,36,34,${.3+r()*.35})`:`rgba(206,200,190,${.25+r()*.25})`;c.beginPath();c.ellipse(8+r()*(w-16),8+r()*(h-16),1.1+r()*1.7,.9+r()*1.3,r()*3,0,7);c.fill()}
  })
  area('bus',(w,h)=>{
    c.fillStyle='#d9aa35';c.textAlign='center';c.textBaseline='middle';c.font='900 100px Arial, sans-serif'
    for(const [text,y] of [['BUS',h*.75],['STOP',h*.27]] as const){c.save();c.translate(w/2,y);c.scale(.92*(w-24)/c.measureText(text).width,1.95);c.fillText(text,0,4);c.restore()}
    c.globalCompositeOperation='destination-out';for(let i=0;i<1500;i++){c.fillStyle=`rgba(0,0,0,${.2+r()*.7})`;c.fillRect(r()*w,r()*h,1+r()*2.6,1+r()*2.6)}
    c.globalCompositeOperation='source-over'
  })
  const wear=(w:number,h:number)=>{c.globalCompositeOperation='destination-out';for(let i=0;i<900;i++){c.fillStyle=`rgba(0,0,0,${.15+r()*.55})`;c.fillRect(r()*w,r()*h,1+r()*2.4,1+r()*2.4)}c.globalCompositeOperation='source-over'}
  // Long thin arrows: they are read from a low eye far behind.
  for(const name of ['ahead','left','right'] as const)area(name,(w,h)=>{
    c.fillStyle='#e6e5df';if(name==='right'){c.translate(w,0);c.scale(-1,1)}
    c.beginPath()
    if(name==='ahead'){for(const [x,y] of [[.5,.03],[.9,.42],[.62,.42],[.62,.97],[.38,.97],[.38,.42],[.1,.42]])c.lineTo(x*w,y*h)}
    else for(const [x,y] of [[.04,.24],[.46,.05],[.46,.17],[.84,.3],[.84,.97],[.66,.97],[.66,.4],[.46,.3],[.46,.43]])c.lineTo(x*w,y*h)
    c.closePath();c.fill();wear(w,h)
  })
  area('zigzag',(w,h)=>{
    c.strokeStyle='#d9aa35';c.lineWidth=11;c.lineJoin='miter';c.beginPath();c.moveTo(w*.9,h+8);c.lineTo(w*.1,h*.5);c.lineTo(w*.9,-8);c.stroke()
    c.beginPath();c.moveTo(w-6,0);c.lineTo(w-6,h);c.moveTo(6,0);c.lineTo(6,h);c.stroke();wear(w,h)
  })
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;map.anisotropy=8;map.name='road wear';map.userData.sharedSurface=true
  return map
}
export class RoadWear{
  readonly material=new MeshStandardMaterial({transparent:true,depthWrite:false,vertexColors:true,roughness:.95,metalness:0,side:DoubleSide,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2})
  private xyz:number[]=[];private uv:number[]=[];private rgb:number[]=[];private index:number[]=[]
  get empty(){return !this.index.length}
  /** Corners run near-left, near-right, far-right, far-left in the direction of travel. */
  private quad(cell:Cell,p:number[][],v0=0,v1=1,alpha:[number,number]=[1,1],flip=false,u0=0,u1=1){
    const [x,y,w,h]=cells[cell],n=this.xyz.length/3,l=(x+1+u0*(w-2))/size,q=(x+1+u1*(w-2))/size,at=(t:number)=>1-(y+h-1-t*(h-2))/size
    const [a,b]=flip?[q,l]:[l,q]
    for(const s of p)this.xyz.push(...s)
    this.uv.push(a,at(v0),b,at(v0),b,at(v1),a,at(v1))
    for(const o of [alpha[0],alpha[0],alpha[1],alpha[1]])this.rgb.push(1,1,1,o)
    this.index.push(n,n+1,n+2,n,n+2,n+3)
  }
  mark(m:Mark,height=(_x:number,_z:number)=>0){
    const s=Math.sin(m.yaw),k=Math.cos(m.yaw),y=painted.has(m.cell)?.0045:m.cell.startsWith('patch')||m.cell.startsWith('crack')?-.004:.001
    const at=(a:number,l:number)=>{const x=m.x-a*k+l*s,z=m.z+a*s+l*k;return [x,y+height(x,z),z]}
    const w=m.across/2,d=m.along/2
    if(m.cell.startsWith('patch')&&m.along>6){
      // A lane laid again: both ends and both sides keep a thin seal.
      const cut=(half:number,rim:number)=>[-half,-half+rim,half-rim,half],a=cut(w,.16),l=cut(d,.22),u=[0,.1,.9,1],v=[0,.07,.93,1]
      for(let i=1;i<4;i++)for(let j=1;j<4;j++){
        const n=j===2?Math.max(1,Math.round((l[2]!-l[1]!)/3)):1
        for(let q=0;q<n;q++){const p0=l[j-1]!+(l[j]!-l[j-1]!)*q/n,p1=l[j-1]!+(l[j]!-l[j-1]!)*(q+1)/n
          this.quad(m.cell,[at(a[i-1]!,p0),at(a[i]!,p0),at(a[i]!,p1),at(a[i-1]!,p1)],v[j-1],v[j],[1,1],false,u[i-1],u[i])}
      }
      return
    }
    if(m.cell.startsWith('patch')&&m.across>3){
      // A trench right across the street: keep its two sealed ends as they are
      // and repeat the middle, or the edge is smeared over half a metre.
      const end=.1,n=Math.max(1,Math.round(m.across/1.8)),cuts=[-w,-w+.16]
      for(let i=1;i<=n;i++)cuts.push(-w+.16+(m.across-.32)*i/n)
      cuts.push(w)
      for(let i=1;i<cuts.length;i++){
        const a=cuts[i-1]!,b=cuts[i]!,u=i===1?[0,end]:i===cuts.length-1?[1-end,1]:[end,1-end]
        this.quad(m.cell,[at(a,-d),at(b,-d),at(b,d),at(a,d)],0,1,[1,1],false,u[0],u[1])
      }
      return
    }
    this.quad(m.cell,[at(-w,-d),at(w,-d),at(w,d),at(-w,d)],0,1,[1,1],m.flip)
  }
  /** Wheel tracks down every lane and dirt along both kerbs. near and far fade the two ends. */
  /** shared tells how a point of this road also lies on another: whose traffic wears it, and whether an edge is one at all. */
  lanes(r:Road,heights:number[],near:boolean,far:boolean,shared?:{edge(x:number,z:number):boolean;lane(x:number,z:number):boolean}){
    const n=r.points.length,normal:Point[]=[],along=[0]
    const dir=(i:number):Point=>{const a=r.points[i-1],b=r.points[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]}
    for(let i=0;i<n;i++){
      const p=dir(Math.max(1,i)),q=dir(Math.min(n-1,i+1)),dot=p[0]*q[0]+p[1]*q[1],scale=1/Math.max(1+dot,.5)
      normal.push([-(p[1]+q[1])*scale,(p[0]+q[0])*scale])
      if(i)along.push(along[i-1]+Math.hypot(r.points[i][0]-r.points[i-1][0],r.points[i][1]-r.points[i-1][1]))
    }
    const total=along[n-1],tile=9.5,count=Math.max(1,r.lanes),lane=r.width/count
    if(total<4)return
    const fade=(l:number)=>Math.min(near?Math.min(1,l/6):1,far?Math.min(1,(total-l)/6):1)
    for(let i=1;i<n;i++){
      const from=along[i-1],to=along[i]
      if(to-from<.01)continue
      const at=(l:number,side:number)=>{
        const t=(l-from)/(to-from),a=r.points[i-1],b=r.points[i],p=normal[i-1],q=normal[i]
        return [mix(a[0],b[0],t)+side*mix(p[0],q[0],t),.006+mix(heights[i-1],heights[i],t),mix(a[1],b[1],t)+side*mix(p[1],q[1],t)]
      }
      const cuts=[from]
      for(const l of [6,total-6])if(l>from&&l<to)cuts.push(l)
      for(let l=(Math.floor(from/tile)+1)*tile;l<to;l+=tile)cuts.push(l)
      cuts.push(to);cuts.sort((a,b)=>a-b)
      for(let j=1;j<cuts.length;j++){
        const p=cuts[j-1],q=cuts[j]
        if(q-p<.02)continue
        const k=Math.floor((p+q)/2/tile),v0=p/tile-k,v1=q/tile-k,alpha:[number,number]=[fade(p),fade(q)]
        const strip=(cell:'gutter'|'lane0'|'lane1'|'lane2',a:number,b:number,flip:boolean,test?:(x:number,z:number)=>boolean,side=0)=>{
          // Short steps only where another street lies across this one.
          const n=Math.max(1,Math.ceil((q-p)/.8)),held=Array.from({length:n+1},(_,i)=>{const [x,,z]=at(p+(q-p)*i/n,side);return !!test?.(x!,z!)})
          const steps=held.some(Boolean)?n:1
          for(let i=0;i<steps;i++){
            const l0=p+(q-p)*i/steps,l1=p+(q-p)*(i+1)/steps,h0=held[steps===1?0:i],h1=held[steps===1?n:i+1]
            if(h0&&h1)continue
            const e:[number,number]=[h0?0:fade(l0),h1?0:fade(l1)]
            this.quad(cell,[at(l0,a),at(l0,b),at(l1,b),at(l1,a)],v0+(v1-v0)*i/steps,v0+(v1-v0)*(i+1)/steps,steps===1?alpha:e,flip)
          }
        }
        for(let c=0;c<count;c++){
          const l=c*lane-r.width/2,pick=Math.abs(Math.imul(k*31+c*7+r.id%97,2654435761)>>>28)
          strip(`lane${(pick<9?0:pick<13?1:2) as 0|1|2}`,l,l+lane,!!(pick&1),shared?.lane,l+lane/2)
        }
        for(const s of [-1,1])strip('gutter',s*r.width/2,s*(r.width/2-.6),false,shared?.edge,s*(r.width/2-.05))
      }
    }
  }
  emit(group:Group){
    if(this.empty||typeof document==='undefined')return
    this.material.map=atlas??=paint()
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.xyz,3))
    g.setAttribute('uv',new Float32BufferAttribute(this.uv,2))
    g.setAttribute('color',new Float32BufferAttribute(this.rgb,4))
    g.setAttribute('normal',new Float32BufferAttribute(this.xyz.map((_,i)=>i%3===1?1:0),3))
    g.setIndex(this.index);g.computeBoundingSphere()
    const m=new Mesh(g,this.material);m.name='road wear';m.receiveShadow=true;m.renderOrder=1
    group.add(m)
  }
}
