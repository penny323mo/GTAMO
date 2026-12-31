import type {Point,Position} from '../world/types.ts'
import type {DriverInput} from './motor.ts'

/** Takes the hero along a way across town, on foot or at the wheel. It only
 * works the same controls the player has: a heading and a pace, or the wheel
 * and two pedals. */
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
type Sample={x:number;z:number;s:number;yaw:number;bend:number}

export function sampleWay(route:readonly Point[],gap=1.5):Sample[]{
  const out:Sample[]=[]
  let s=0
  for(let i=1;i<route.length;i++){
    const [ax,az]=route[i-1]!,[bx,bz]=route[i]!,l=Math.hypot(bx-ax,bz-az)
    if(l<.02)continue
    const yaw=Math.atan2(bx-ax,bz-az),n=Math.max(1,Math.round(l/gap))
    for(let k=0;k<n;k++)out.push({x:ax+(bx-ax)*k/n,z:az+(bz-az)*k/n,s:s+l*k/n,yaw,bend:0})
    s+=l
  }
  const end=route.at(-1),last=out.at(-1)
  if(end&&last)out.push({x:end[0],z:end[1],s,yaw:last.yaw,bend:0})
  out.forEach((q,i)=>{
    const a=out[Math.max(0,i-3)]!,b=out[Math.min(out.length-1,i+3)]!
    q.bend=Math.abs(wrap(b.yaw-a.yaw))/Math.max(4,b.s-a.s)
  })
  return out
}

/** Where along the way somebody is. Never jumps ahead to a street that merely
 * passes close by, and never far back. */
export class Progress{
  readonly samples:Sample[]
  at=0
  constructor(route:readonly Point[]){this.samples=sampleWay(route)}
  update(p:Position){
    const list=this.samples,from=list[this.at]!.s
    let best=Infinity,at=this.at
    for(let i=Math.max(0,this.at-6);i<list.length&&list[i]!.s<from+28;i++){
      const q=list[i]!,d=Math.hypot(q.x-p.x,q.z-p.z)+Math.abs(q.s-from)*.02
      if(d<best){best=d;at=i}
    }
    this.at=at
    return Math.hypot(list[at]!.x-p.x,list[at]!.z-p.z)
  }
  get left(){return this.samples.at(-1)!.s-this.samples[this.at]!.s}
  ahead(metres:number){
    const list=this.samples,to=list[this.at]!.s+metres
    let i=this.at
    while(i<list.length-1&&list[i]!.s<to)i++
    return list[i]!
  }
}

type Free=(x:number,z:number)=>boolean
/** A short way round whatever stands between two points, on a fine grid. */
export function detour(from:Position,to:Position,free:Free,reach=13,cell=.45,pinned=false):Point[]|undefined{
  const n=Math.ceil(reach/cell),w=2*n+1,index=(i:number,j:number)=>(j+n)*w+i+n
  const gi=clamp(Math.round((to.x-from.x)/cell),-n,n),gj=clamp(Math.round((to.z-from.z)/cell),-n,n)
  const known=new Int8Array(w*w),cost=new Float32Array(w*w).fill(Infinity),back=new Int32Array(w*w).fill(-1),done=new Uint8Array(w*w)
  const ok=(i:number,j:number)=>{
    const k=index(i,j)
    // One may always leave the spot one is standing on.
    return (known[k]||=!i&&!j||pinned&&Math.abs(i)<2&&Math.abs(j)<2||free(from.x+i*cell,from.z+j*cell)?1:-1)>0
  }
  const open:{i:number;j:number;f:number}[]=[{i:0,j:0,f:0}]
  cost[index(0,0)]=0
  let near={i:0,j:0,d:Math.hypot(gi,gj)}
  for(let steps=0;open.length&&steps<2600;steps++){
    let m=0
    for(let k=1;k<open.length;k++)if(open[k]!.f<open[m]!.f)m=k
    const {i,j}=open[m]!
    open[m]=open.at(-1)!;open.pop()
    const k=index(i,j)
    if(done[k])continue
    done[k]=1
    const d=Math.hypot(gi-i,gj-j)
    if(d<near.d)near={i,j,d}
    if(d<1.5)break
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      if(!a&&!b)continue
      const u=i+a,v=j+b
      if(Math.abs(u)>n||Math.abs(v)>n||!ok(u,v)||a&&b&&(!ok(i+a,j)||!ok(i,j+b)))continue
      // Keep a hand's breadth from corners where there is room to.
      const tight=!ok(u+1<=n?u+1:u,v)||!ok(u-1>=-n?u-1:u,v)||!ok(u,v+1<=n?v+1:v)||!ok(u,v-1>=-n?v-1:v)
      const c=cost[k]!+Math.hypot(a,b)*(tight?2.2:1),q=index(u,v)
      if(c>=cost[q]!)continue
      cost[q]=c;back[q]=k;open.push({i:u,j:v,f:c+Math.hypot(gi-u,gj-v)})
    }
  }
  // No gain on where one already stands: walled in from this side.
  if(near.d>Math.hypot(gi,gj)-3&&near.d>1.5)return pinned?undefined:detour(from,to,free,reach,cell,true)
  const path:Point[]=[]
  for(let k=index(near.i,near.j);k>=0;k=back[k]!)path.push([from.x+(k%w-n)*cell,from.z+(Math.floor(k/w)-n)*cell])
  path.reverse()
  return path.length>1?path.slice(1):undefined
}

/** The way out of a pocket whose mouth lies farther off than a detour looks,
 * such as a railed ramp. Ripples outwards, a little in each tick. */
export class WayOut{
  private readonly n:number
  private readonly w:number
  private readonly back:Int32Array
  private readonly queue:number[]=[]
  private at=0
  private readonly from:Position
  private readonly to:Position
  private readonly free:Free
  private readonly cell:number
  constructor(from:Position,to:Position,free:Free,reach=42,cell=.6){
    this.from={x:from.x,z:from.z};this.to={x:to.x,z:to.z};this.free=free;this.cell=cell
    this.n=Math.ceil(reach/cell);this.w=2*this.n+1
    // -2 not looked at, -3 shut, -1 the start, otherwise where it was reached from.
    this.back=new Int32Array(this.w*this.w).fill(-2)
    const k=this.n*this.w+this.n;this.back[k]=-1;this.queue.push(k)
  }
  private spot(k:number):Point{return [this.from.x+(k%this.w-this.n)*this.cell,this.from.z+(Math.floor(k/this.w)-this.n)*this.cell]}
  /** Room to walk past, not just to stand: close by a corner one gets caught.
   * Where one is, and where one is going, may be as tight as they are. */
  private roomy(x:number,z:number){
    const {free,from,to}=this
    if(!free(x,z))return false
    if(Math.hypot(x-from.x,z-from.z)<1.3||Math.hypot(x-to.x,z-to.z)<1.3)return true
    return free(x+.5,z)&&free(x-.5,z)&&free(x,z+.5)&&free(x,z-.5)
  }
  /** Undefined while still looking; an empty way when there is none. */
  run(looks:number):Point[]|undefined{
    const {n,w,back,queue}=this
    while(this.at<queue.length){
      if(looks<=0)return
      const k=queue[this.at++]!,[x,z]=this.spot(k)
      if(Math.hypot(x-this.to.x,z-this.to.z)<this.cell){
        const path:Point[]=[];for(let j=k;j>=0;j=back[j]!)path.push(this.spot(j))
        return path.reverse()
      }
      const i=k%w,j=Math.floor(k/w),ok=(u:number,v:number)=>{
        if(u<0||v<0||u>2*n||v>2*n)return false
        const q=v*w+u
        if(back[q]===-2){looks--;const [a,b]=this.spot(q);if(this.roomy(a,b))return true;back[q]=-3}
        return back[q]!==-3
      }
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]] as const){
        if(!ok(i+a,j+b)||a&&b&&(!ok(i+a,j)||!ok(i,j+b)))continue
        const q=(j+b)*w+i+a
        if(back[q]===-2){back[q]=k;queue.push(q)}
      }
    }
    return []
  }
}

export type WalkWorld={
  /** Room for a standing person, against everything fixed. */
  free:Free
  /** Room between the people and vehicles of this moment. */
  open:Free
  cars:readonly (Position&{yaw:number;speed:number})[]
}
export type Step={yaw:number;push:number}|'there'|'stuck'
export class WalkPilot{
  private readonly way:Progress
  private path?:Point[]
  private think=0
  private held=0
  private wait=0
  private best=Infinity
  private away=0
  private turned=0
  private hand=1
  private search?:WayOut
  private searches=0
  /** Seconds left to walk a long way round. */
  private round=0
  constructor(route:readonly Point[]){this.way=new Progress(route)}
  get left(){return this.way.left}
  step(p:Position&{yaw:number;speed:number},world:WalkWorld,dt:number):Step{
    const {way}=this,off=way.update(p),end=way.samples.at(-1)!
    const gap=Math.hypot(end.x-p.x,end.z-p.z)
    if(gap<1.1||way.left<2.5&&gap<3&&this.held>1.5)return 'there'
    // Held up: no closer to the end for a while.
    const remain=way.left+off
    if(remain<this.best-.4){this.best=remain;this.held=0}else this.held+=dt
    if(this.round>0){
      this.round-=dt;this.held=0
      if(!this.path||this.round<=0){this.round=0;this.best=Infinity}
    }
    if(this.held>22)return way.left<5?'there':'stuck'
    const aim=way.ahead(off>3?3:4.5)
    const line=(a:Position,x:number,z:number)=>{
      const l=Math.hypot(x-a.x,z-a.z)
      // Finely at first: the corner that stops a body is the one beside it.
      for(let d=.04;d<l;d+=d<.6?.08:.25)if(!world.free(a.x+(x-a.x)*d/l,a.z+(z-a.z)*d/l))return false
      return true
    }
    /** Clear for the shoulders as well, so that no corner catches them. */
    const wide=([x,z]:Point)=>{
      const l=Math.hypot(x-p.x,z-p.z)||1,u=(z-p.z)/l*.3,v=(p.x-x)/l*.3
      return line({x:p.x+u,z:p.z+v},x+u,z+v)&&line({x:p.x-u,z:p.z-v},x-u,z-v)
    }
    // Only for what stays where it is: cars and people move on.
    if(this.held>6&&!this.search&&this.searches<2&&!line(p,aim.x,aim.z)){
      let to=end
      for(let m=5;m<13;m+=1.5){const q=way.ahead(m);if(world.free(q.x,q.z)){to=q;break}}
      this.searches++;this.search=new WayOut(p,to,world.free)
    }
    if(this.search){
      const found=this.search.run(250)
      if(!found)return {yaw:p.yaw,push:0}
      this.search=undefined
      if(found.length>1){this.path=found;this.round=found.length*.8+10}
    }
    this.think-=dt
    if(this.think<=0&&!this.round){
      this.think=this.path?.5:.2
      if(line(p,aim.x,aim.z)&&this.held<3)this.path=undefined
      else if(!this.path||this.held>2&&this.held%2<.5){
        // The way itself may run through a stall or a bed of shrubs: join it
        // again at the first place beyond where one can stand.
        let to=aim
        for(let m=5;m<13;m+=1.5){const q=way.ahead(m);if(world.free(q.x,q.z)){to=q;break}}
        const loose=this.held<8
        this.path=detour(p,to,(x,z)=>world.free(x,z)&&(!loose||world.open(x,z)))
      }
    }
    let x=aim.x,z=aim.z
    if(this.path){
      const {path}=this
      // A step aside may have carried one past some of a long way round.
      if(this.round){
        let near=0,best=Infinity
        for(let i=0;i<Math.min(12,path.length);i++){const d=Math.hypot(path[i]![0]-p.x,path[i]![1]-p.z);if(d<best&&line(p,path[i]![0],path[i]![1])){best=d;near=i}}
        path.splice(0,near)
      }
      while(path.length>1){
        const d=Math.hypot(path[0]![0]-p.x,path[0]![1]-p.z)
        if(d<.12||d<.75&&line(p,path[1]![0],path[1]![1]))path.shift()
        else break
      }
      if(path.length===1&&Math.hypot(path[0]![0]-p.x,path[0]![1]-p.z)<.7)this.path=undefined
      else{
        // Cut across the grid's steps where there is room to.
        let k=0
        while(k<path.length-1&&k<7&&line(p,path[k+1]![0],path[k+1]![1])&&(!this.round||wide(path[k+1]!)))k++
        ;[x,z]=path[k]!
      }
    }
    const goal=Math.atan2(x-p.x,z-p.z)
    // Let a car go by first instead of stepping out before it.
    const v=Math.max(1.5,p.speed)
    const danger=world.cars.some(c=>{
      const speed=Math.abs(c.speed)
      if(speed<1.2)return false
      const cs=Math.sin(c.yaw),cc=Math.cos(c.yaw)
      for(let t=.4;t<=2;t+=.4){
        const dx=p.x+Math.sin(goal)*v*t-c.x-cs*c.speed*t,dz=p.z+Math.cos(goal)*v*t-c.z-cc*c.speed*t
        if(Math.abs(dx*cc-dz*cs)<1.6&&Math.abs(dx*cs+dz*cc)<3.6){
          // Already in front of it: do not stop there.
          const nx=p.x-c.x,nz=p.z-c.z
          if(Math.abs(nx*cc-nz*cs)<=1.5)return false
          // In a steady stream nobody would ever cross. After a fair wait
          // only a car that could no longer brake is let by.
          return this.wait<3||nx*cs+nz*cc<c.speed*c.speed/7+3.4
        }
      }
      return false
    })
    this.wait=danger?this.wait+dt:Math.max(0,this.wait-dt*.5)
    if(danger&&this.wait<9){this.held=Math.max(0,this.held-dt);return {yaw:goal,push:0}}
    // Step round people and cars without leaving the way. Against a door or a
    // bumper already, first come away from it: that may mean a step back.
    const room=(a:number,list:readonly number[])=>list.every(d=>{const u=p.x+Math.sin(a)*d,w=p.z+Math.cos(a)*d;return world.free(u,w)&&world.open(u,w)})
    const pressed=!world.open(p.x,p.z),far=pressed?[.75,1.1]:[.45,.8,1.2]
    let yaw=goal
    this.turned-=dt
    if(this.turned>0&&room(this.away,pressed?[.75]:[.45,.8]))yaw=this.away
    else if(pressed||!room(goal,far.slice(0,2)))for(const turn of [0,.45,-.45,.9,-.9,1.35,-1.35,1.8,-1.8,2.3,-2.3,3.1]){
      const side=turn*this.hand
      if(!room(goal+side,far))continue
      yaw=goal+side
      // Keep to one side of a car, or he would dither before its bonnet.
      if(turn){this.away=yaw;this.turned=.6;this.hand=side<0?-1:1}
      break
    }
    return {yaw,push:1}
  }
}

export type RoadWorld={
  cars:readonly (Position&{yaw:number;speed:number})[]
  people:readonly Position[]
  signals:readonly (Position&{yaw:number;state:string})[]
}
export type Wheel=DriverInput|'there'|'stuck'
export class DrivePilot{
  private readonly way:Progress
  private still=0
  private back=0
  private tries=0
  private side=1
  private pass=0
  private until=0
  private red=false
  constructor(route:readonly Point[]){this.way=new Progress(route)}
  get left(){return this.way.left}
  /** Metres from the planned lane; far off, a new way is wanted. */
  astray=0
  step(m:Position&{yaw:number;speed:number},world:RoadWorld,dt:number):Wheel{
    const {way}=this,v=Math.abs(m.speed),s=Math.sin(m.yaw),c=Math.cos(m.yaw)
    this.astray=way.update(m)
    if(way.left<3.5||way.left<9&&this.still>3)return v<.15?'there':{brake:true,right:0,stick:true}
    const local=(q:Position)=>{const dx=q.x-m.x,dz=q.z-m.z;return {along:dx*s+dz*c,across:dx*c-dz*s}}
    const aim=way.ahead(4.5+v*.55)
    let x=aim.x,z=aim.z
    // What the road ahead allows: bends, then the end of the way.
    let want=15
    for(let d=0;d<8+v*2.2;d+=1.5){
      const q=way.ahead(d),bend=Math.sqrt(3.4/Math.max(.004,q.bend))
      want=Math.min(want,Math.sqrt(bend*bend+2*3*Math.max(0,d-2)))
    }
    want=Math.min(want,Math.sqrt(2*2.4*Math.max(0,way.left-2.5))+.6)
    // Distance to anything standing or moving in the strip about to be driven.
    let room=Infinity,lead=0,blocked=false
    for(let d=2;d<9+v*1.9;d+=1.5){
      const q=way.ahead(d),qs=Math.sin(q.yaw),qc=Math.cos(q.yaw)
      for(const o of world.cars){
        const dx=o.x-q.x,dz=o.z-q.z
        if(Math.abs(dx*qs+dz*qc)>1.2||Math.abs(dx*qc-dz*qs)>1.75)continue
        const {along}=local(o)
        if(along<1||along-4.9>room)continue
        room=along-4.9;lead=Math.max(0,o.speed*Math.cos(o.yaw-q.yaw));blocked=lead<.4
      }
      for(const o of world.people){
        const dx=o.x-q.x,dz=o.z-q.z
        if(Math.abs(dx*qs+dz*qc)>1.1||Math.abs(dx*qc-dz*qs)>1.5)continue
        const {along}=local(o)
        if(along>1&&along-3.6<room){room=along-3.6;lead=0;blocked=false}
      }
    }
    if(room<Infinity&&!(this.pass>0&&blocked))want=Math.min(want,Math.sqrt(lead*lead+2*3.2*Math.max(0,room-1)))
    // Red lamps that face this car.
    this.red=false
    for(const l of world.signals){
      if(l.state==='green')continue
      const {along,across}=local(l)
      if(along<1.5||along>10+v*2.4||Math.abs(across)>8||Math.cos(l.yaw-m.yaw)<.8)continue
      // Too late to stop for amber.
      if(l.state==='amber'&&along<v*v/7)continue
      this.red=true
      want=Math.min(want,Math.sqrt(2*3*Math.max(0,along-3)))
    }
    // Standing behind something that will not move: go round it, then back out.
    const stopped=v<.5&&!this.red
    this.still=stopped?this.still+dt:v>2?0:this.still
    if(v>5)this.tries=0
    if(this.pass>0){
      this.pass-=dt
      // Back into the lane once well past what stood in it.
      if(way.left<this.until)this.pass=0
    }
    if(blocked&&this.still>4&&this.pass<=0&&this.back<=0){this.pass=25;this.until=way.left-room-14;this.still=0;this.side=this.clearSide(m,world);if(room<7)this.back=2.6}
    else if(this.still>3.2&&this.back<=0&&!blocked&&room>2){
      if(++this.tries>7)return 'stuck'
      this.back=1.3+Math.min(3,this.tries)*.5;this.still=0
    }else if(this.still>30)return 'stuck'
    if(this.pass>0){const q=way.ahead(5+v*.5);x=q.x+Math.cos(q.yaw)*3.1*this.side;z=q.z-Math.sin(q.yaw)*3.1*this.side;want=Math.min(want,5)}
    const off=wrap(Math.atan2(x-m.x,z-m.z)-m.yaw)
    if(this.back>0){
      this.back-=dt
      const straight=this.pass>0
      return {forward:m.speed<-2.6?0:-.6,right:straight?0:clamp(off*2,-1,1),stick:true,brake:false}
    }
    if(Math.abs(off)>.6)want=Math.min(want,4.5)
    const right=clamp(-off*2.6,-1,1),over=m.speed-want
    // A stop has to be firm; a bend only wants the pedal lifted.
    if(want<.4&&v<1.2||over>(want<7?.5:2.2))return {forward:0,right,stick:true,brake:true}
    return {forward:over>0?0:clamp(-over*.45+.12,0,.85),right,stick:true,brake:false}
  }
  /** Which side of a standing car has the room. +1 is the car's own left. */
  private clearSide(m:Position,world:RoadWorld){
    const count=(side:number)=>{
      let n=0
      for(let d=3;d<16;d+=2){const q=this.way.ahead(d),x=q.x+Math.cos(q.yaw)*3.1*side,z=q.z-Math.sin(q.yaw)*3.1*side
        for(const o of world.cars)if(Math.hypot(o.x-x,o.z-z)<2.3)n++
        for(const o of world.people)if(Math.hypot(o.x-x,o.z-z)<1.6)n++}
      return n
    }
    // Traffic keeps left, so the open road is normally on the right.
    return count(-1)<=count(1)?-1:1
  }
}
