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
  bus:[0,520,256,440],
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
    travelled+=len
  }
  return marks
}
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
    for(const [t,a] of [[0,0],[.1,.03],[.2,.19],[.3,.23],[.4,.06],[.5,.25],[.6,.06],[.7,.23],[.8,.19],[.9,.03],[1,0]])g.addColorStop(t,`rgba(24,23,22,${a})`)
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
  for(const [name,fill] of [['patch0','rgba(30,30,32,.62)'],['patch1','rgba(52,51,50,.6)'],['patch2','rgba(146,142,134,.42)']] as const)area(name,(w,h)=>{
    c.fillStyle=fill;c.beginPath();c.moveTo(7,8);for(let y=8;y<h-8;y+=16)c.lineTo(7+r()*1.6,y);c.lineTo(8,h-7);for(let x=8;x<w-8;x+=16)c.lineTo(x,h-8+r()*1.6);c.lineTo(w-7,h-8);for(let y=h-8;y>8;y-=16)c.lineTo(w-8+r()*1.6,y);c.closePath();c.fill()
    c.strokeStyle='rgba(12,12,12,.7)';c.lineWidth=3;c.stroke();speckle(w,h,500)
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
  area('bus',(w,h)=>{
    c.fillStyle='#d9aa35';c.textAlign='center';c.textBaseline='middle';c.font='900 100px Arial, sans-serif'
    for(const [text,y] of [['BUS',h*.75],['STOP',h*.27]] as const){c.save();c.translate(w/2,y);c.scale(.92*(w-24)/c.measureText(text).width,1.95);c.fillText(text,0,4);c.restore()}
    c.globalCompositeOperation='destination-out';for(let i=0;i<1500;i++){c.fillStyle=`rgba(0,0,0,${.2+r()*.7})`;c.fillRect(r()*w,r()*h,1+r()*2.6,1+r()*2.6)}
    c.globalCompositeOperation='source-over'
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
  private quad(cell:Cell,p:number[][],v0=0,v1=1,alpha:[number,number]=[1,1],flip=false){
    const [x,y,w,h]=cells[cell],n=this.xyz.length/3,l=(x+1)/size,q=(x+w-1)/size,at=(t:number)=>1-(y+h-1-t*(h-2))/size
    const [a,b]=flip?[q,l]:[l,q]
    for(const s of p)this.xyz.push(...s)
    this.uv.push(a,at(v0),b,at(v0),b,at(v1),a,at(v1))
    for(const o of [alpha[0],alpha[0],alpha[1],alpha[1]])this.rgb.push(1,1,1,o)
    this.index.push(n,n+1,n+2,n,n+2,n+3)
  }
  mark(m:Mark,height=(_x:number,_z:number)=>0){
    const s=Math.sin(m.yaw),k=Math.cos(m.yaw),y=m.cell==='bus'?.0045:m.cell.startsWith('patch')||m.cell.startsWith('crack')?-.004:.001
    const at=(a:number,l:number)=>{const x=m.x-a*k+l*s,z=m.z+a*s+l*k;return [x,y+height(x,z),z]}
    const w=m.across/2,d=m.along/2
    this.quad(m.cell,[at(-w,-d),at(w,-d),at(w,d),at(-w,d)],0,1,[1,1],m.flip)
  }
  /** Wheel tracks down every lane and dirt along both kerbs. near and far fade the two ends. */
  lanes(r:Road,heights:number[],near:boolean,far:boolean){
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
        for(let c=0;c<count;c++){
          const l=c*lane-r.width/2,pick=Math.abs(Math.imul(k*31+c*7+r.id%97,2654435761)>>>28)
          this.quad(`lane${(pick<9?0:pick<13?1:2) as 0|1|2}`,[at(p,l),at(p,l+lane),at(q,l+lane),at(q,l)],v0,v1,alpha,!!(pick&1))
        }
        for(const s of [-1,1])this.quad('gutter',[at(p,s*r.width/2),at(p,s*(r.width/2-.6)),at(q,s*(r.width/2-.6)),at(q,s*r.width/2)],v0,v1,alpha)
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
