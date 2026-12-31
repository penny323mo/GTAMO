import type {Obstacle} from '../sim/physics.ts';
import {contains} from '../world/index.ts';
import {things,type Thing,type ThingKind} from './street-things.ts';
import type {View} from '../world/stream.ts';
import {projectToSegment,type Feature,type Marker,type Point,type Road} from '../world/types.ts';

export interface Pose { x:number; z:number; yaw:number }
export interface Plant extends Pose { seed:number }
export interface Light extends Pose { road:Pick<Road,'id'|'zh'|'pt'|'oneway'> }
export interface Stop extends Pose { marker:Marker; kind:'shelter'|'post' }
export type StreetLocation=Pose & {width:number;depth:number};

export function sitePoint(site:Pose,u:number,v:number) {
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw);
  return {x:site.x+u*c+v*s,z:site.z-u*s+v*c};
}

type Edge={a:Point;b:Point;road:Road;dx:number;dz:number;length:number};
type Area={points:Point[];x0:number;x1:number;z0:number;z1:number};
function bounds(feature:Pick<Feature,'points'>):Area {
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const [x,z] of feature.points) {
    x0=Math.min(x,x0);z0=Math.min(z,z0);x1=Math.max(x,x1);z1=Math.max(z,z1);
  }
  return {x0,x1,z0,z1,points:feature.points};
}
// A single street plan tests many sites against the same long coastline.
// Index only edges that can cross the site's horizontal ray, in ring order.
export function landTest(feature:Pick<Feature,'points'>) {
  const {x0,x1,z0,z1,points}=bounds(feature);
  const inBounds=(x:number,z:number)=>x>=x0&&x<=x1&&z>=z0&&z<=z1;
  const scan=(x:number,z:number)=>inBounds(x,z)&&contains(x,z,points);
  if(points.length<128||!(z1>z0)||!Number.isFinite(z1-z0))return scan;
  const rows:number[][]=Array.from({length:32},()=>[]);
  const row=(z:number)=>Math.min(rows.length-1,Math.floor((z-z0)/(z1-z0)*rows.length));
  let entries=0;
  for(let i=0,j=points.length-1;i<points.length;j=i++){
    const a=points[i][1],b=points[j][1];
    if(a===b)continue;
    const first=row(Math.min(a,b)),last=row(Math.max(a,b));
    // Avoid multiplying storage for long, repeatedly crossing edges.
    entries+=last-first+1;
    if(entries>3*points.length)return scan;
    for(let k=first;k<=last;k++)rows[k].push(i);
  }
  return (x:number,z:number)=>{
    if(!inBounds(x,z))return false;
    let inside=false;
    const edges=rows[row(z)];
    for(let k=0;k<edges.length;k++){
      const i=edges[k],a=points[i],b=points[i?i-1:points.length-1];
      if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    }
    return inside;
  };
}
function overlaps(a:StreetLocation,b:StreetLocation,pad:number) {
  const dx=a.x-b.x,dz=a.z-b.z;
  // The sum of both axis extents bounds either world-space displacement.
  const reach=a.width+a.depth+b.width+b.depth+2*pad;
  if(Math.abs(dx)>reach||Math.abs(dz)>reach)return false;
  const ca=Math.cos(a.yaw),sa=Math.sin(a.yaw),cb=Math.cos(b.yaw),sb=Math.sin(b.yaw);
  const c=Math.abs(ca*cb+sa*sb),s=Math.abs(sa*cb-ca*sb);
  return Math.abs(dx*ca-dz*sa)<(a.width+b.width*c+b.depth*s)/2+pad &&
    Math.abs(dx*sa+dz*ca)<(a.depth+b.depth*c+b.width*s)/2+pad &&
    Math.abs(dx*cb-dz*sb)<(b.width+a.width*c+a.depth*s)/2+pad &&
    Math.abs(dx*sb+dz*cb)<(b.depth+a.depth*c+a.width*s)/2+pad;
}

/** Segment test against a footprint in its own basis. Covers thin slivers through an edge. */
function crosses(site:StreetLocation,a:Point,b:Point,pad:number) {
  const c=Math.cos(site.yaw),s=Math.sin(site.yaw);
  const ax=(a[0]-site.x)*c-(a[1]-site.z)*s,az=(a[0]-site.x)*s+(a[1]-site.z)*c;
  const bx=(b[0]-site.x)*c-(b[1]-site.z)*s,bz=(b[0]-site.x)*s+(b[1]-site.z)*c;
  const w=site.width/2+pad,d=site.depth/2+pad;
  if(Math.min(ax,bx)>w||Math.max(ax,bx)<-w||Math.min(az,bz)>d||Math.max(az,bz)<-d)return false;
  let low=0,high=1;
  if(Math.abs(bx-ax)>1e-8){
    const i=(-w-ax)/(bx-ax),j=(w-ax)/(bx-ax);low=Math.max(low,Math.min(i,j));high=Math.min(high,Math.max(i,j));
  }
  if(Math.abs(bz-az)>1e-8){
    const i=(-d-az)/(bz-az),j=(d-az)/(bz-az);low=Math.max(low,Math.min(i,j));high=Math.min(high,Math.max(i,j));
  }
  return low<=high;
}
function blockedBy(site:StreetLocation,a:Area,radius:number) {
  const {x,z}=site;
  if(x+radius<a.x0||x-radius>a.x1||z+radius<a.z0||z-radius>a.z1)return false;
  const ring=a.points;
  if(contains(x,z,ring))return true;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++)if(crosses(site,ring[i],ring[j],.075))return true;
  return false;
}

/** Lamp posts by their solid. A car at speed brings one down. */
export const posts=new WeakMap<Obstacle,Light>();
/** Small street furniture by its solid. It goes flying sooner than a lamp post. */
export const loose=new WeakMap<Obstacle,Thing>();
const movable=new Set<ThingKind>(['bollard','meter','sign','bin','mail','hydrant','bins','crates','rail']);

export class StreetPlan {
  readonly obstacles:Obstacle[]=[];
  readonly lamps:{x:number;y:number;z:number}[]=[];
  readonly poles:Light[]=[];
  readonly trees:Plant[]=[];
  readonly stops:Stop[]=[];
  readonly plaques:Light[]=[];
  readonly rails:Obstacle[]=[];
  readonly things:Thing[]=[];
  private roads:Edge[]=[];
  private barriers:Area[];
  private land:ReturnType<typeof landTest>[];
  private occupied:StreetLocation[]=[];
  private crossings:Marker[];

  constructor(view:View){
    const {district}=view;
    this.barriers=[...district.buildings.filter(b=>(b.base??0)<4),...district.water].map(bounds);
    this.land=district.land.map(landTest);
    this.crossings=district.crossings;
    for(const road of district.roads){
      if(road.tunnel||road.bridge||road.layer!==0||['proposed','construction'].includes(road.kind))continue;
      for(let i=1;i<road.points.length;i++){
        const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
        if(length>.005)this.roads.push({a,b,road,dx:dx/length,dz:dz/length,length});
      }
    }
  }

  private fits(site:StreetLocation) {
    const {x,z,width,depth}=site;
    if(!Number.isFinite(x+z+site.yaw+width+depth)||width<=0||depth<=0)return false;
    const radius=.09+Math.hypot(width,depth)/2;
    if(this.land.length && !this.land.some(test=>test(x,z)))return false;
    if(this.barriers.some(b=>blockedBy(site,b,radius)))return false;
    if(this.occupied.some(b=>overlaps(site,b,.28)))return false;
    if(this.crossings.some(q=>(q.p[0]-x)**2+(q.p[1]-z)**2<(radius+1.9)**2))return false;
    for(const {a,b,road,dx,dz,length} of this.roads){
      const margin=road.width/2+.125;
      if(Math.min(a[0],b[0])-x>radius+margin||x-Math.max(a[0],b[0])>radius+margin||
         Math.min(a[1],b[1])-z>radius+margin||z-Math.max(a[1],b[1])>radius+margin)continue;
      const center=(x-a[0])*dx+(z-a[1])*dz;
      if(center<-radius-margin||center>length+radius+margin)continue;
      // Only the curb-facing profile counts. Inflating a rotated rectangle by the whole
      // road width would incorrectly exclude narrow paths beside a diagonal segment.
      const along=Math.min(length,Math.max(0,center)),px=x-a[0]-along*dx,pz=z-a[1]-along*dz;
      const d=Math.hypot(px,pz);
      if(d<=margin)return false;
      if(d>margin+radius)continue;
      const c=Math.cos(site.yaw),s=Math.sin(site.yaw);
      const reach=(width*Math.abs(px*c-pz*s)+depth*Math.abs(px*s+pz*c))/(2*d);
      if(d<margin+reach)return false;
    }
    return true;
  }

  private stop(marker:Marker){
    const [x,z]=marker.p;
    let closest:Edge|undefined,dist=17,px=x,pz=z;
    for(const edge of this.roads){
      const {a,b,road}=edge;
      if(['motorway','motorway_link','service','construction'].includes(road.kind))continue;
      const nearest=projectToSegment(x,z,a,b);
      if(nearest.distance<dist){dist=nearest.distance;closest=edge;px=nearest.x;pz=nearest.z;}
    }
    if(!closest)return;
    const {dx,dz,road}=closest;
    // A centreline marker is assigned to the left curb of the normalized direction.
    const side=(x-px)*(-dz)+(z-pz)*dx>.05?1:-1;
    const yaw=Math.atan2(-dz,dx)+(side>0?Math.PI:0);
    for (const kind of ['shelter','post'] as const) {
      const covered=kind==='shelter';
      const offset=side*(road.width/2+(covered?1.64:.82));
      const width=covered?4.94:.4, depth=covered?1.84:.4;
      for(const correction of [0,-.65,.65,-1.3,1.3]){
        const pose={x:px-dz*offset+dx*correction,z:pz+dx*offset+dz*correction,yaw};
        const site={...pose,width,depth};
        if(!this.fits(site))continue;
        const next={...pose,kind,marker};
        this.stops.push(next);
        this.occupied.push(site);
        if(!covered)this.obstacles.push({...pose,width:.19,depth:.19,height:2.9});
        else {
          const barrier=(u:number,v:number,width:number,depth:number,height:number,base=0)=>
            this.obstacles.push({...sitePoint(pose,u,v),yaw,width,depth,height,base});
          barrier(0,-.751,4.47,.13,2.44);
          barrier(-2.16,-.16,.12,1.22,2.32);
          barrier(2.16,-.16,.12,1.22,2.32);
          barrier(-.32,-.353,2.54,.53,.9);
          barrier(1.52,-.601,.765,.17,2.15);
          barrier(0,0,4.94,1.84,.32,2.44);
        }
        return;
      }
    }
  }

  collect(view:View,lamps:Light[],trees:Plant[],rails:Obstacle[],fittings:readonly Thing[]=[]){
    for(const rail of rails){
      this.obstacles.push(rail);this.rails.push(rail);this.occupied.push(rail);
    }
    const stops=view.district.stops.filter(m=>Math.hypot(m.p[0]-view.x,m.p[1]-view.z)<=204);
    for(const marker of stops.sort((a,b)=>a.id-b.id))this.stop(marker);
    for(const light of lamps){
      const site={...light,width:.34,depth:.34};
      if(!this.fits(site))continue;
      this.occupied.push(site);
      this.poles.push(light);
      this.lamps.push({...sitePoint(light,0,1.36),y:5.914});
      const solid:Obstacle={x:light.x,z:light.z,yaw:light.yaw,width:.235,depth:.235,height:6.24};
      this.obstacles.push(solid);posts.set(solid,light);
    }
    for(const tree of trees){
      const site={...tree,width:1.19,depth:1.18};
      if(!this.fits(site))continue;
      this.occupied.push(site);
      this.trees.push(tree);
      this.obstacles.push({x:tree.x,z:tree.z,yaw:tree.yaw,width:.296,depth:.296,height:3.21});
    }
    // Lamps, stops and trees have first call on the kerb.
    const shore:StreetLocation[]=[];
    for(const t of fittings){
      const {u,v,h}=things[t.kind],site={x:t.x,z:t.z,yaw:t.yaw,width:u,depth:v};
      // Both landings of a crossing stay open, however wide the road.
      const c=Math.cos(t.yaw),s=Math.sin(t.yaw);
      if(this.crossings.some(({p})=>Math.abs((p[0]-t.x)*c-(p[1]-t.z)*s)<u/2+2.3&&Math.abs((p[0]-t.x)*s+(p[1]-t.z)*c)<11))continue;
      if(!this.fits(site))continue;
      // Lengths of the same railing touch; anything else keeps its distance.
      if(t.kind==='quay')shore.push(site);else this.occupied.push(site);
      this.things.push(t);
      const solid:Obstacle=t.kind==='quay'?{...site,height:h,rail:true}:{...site,height:h};
      this.obstacles.push(solid);if(movable.has(t.kind))loose.set(solid,t);
      if(t.kind==='planter'){
        this.trees.push({x:t.x,z:t.z,yaw:t.yaw,seed:t.seed});
        this.obstacles.push({x:t.x,z:t.z,yaw:t.yaw,width:.296,depth:.296,height:3.21});
      }
    }
    this.occupied.push(...shore);
    for(const light of this.poles){
      const {zh,pt}=light.road;
      if(!zh?.trim()||!pt?.trim())continue;
      if(this.plaques.some(p=>p.road.zh===zh&&Math.hypot(p.x-light.x,p.z-light.z)<52))continue;
      this.plaques.push(light);
    }
    // Bounded local texture allocation. The nearest unambiguous bilingual names take priority.
    this.plaques.sort((a,b)=>Math.hypot(a.x-view.x,a.z-view.z)-Math.hypot(b.x-view.x,b.z-view.z));
    this.plaques.length=Math.min(this.plaques.length,22);
  }
}
