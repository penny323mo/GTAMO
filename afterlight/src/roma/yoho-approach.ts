/** Underside, kerbs and supports only. Driving surfaces, junctions, elevation
 * and routing remain owned by the three existing OSM service roads. */
import type {Point} from '../world/types.ts'
import type {Scenery} from '../world/district.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Panels,local,rise,ground,len,lerp,yaw,silver,iron,bronze,warm} from './yoho-profile.ts'
import type {V} from './furnish-form.ts'

const stamped=new Map<number,Point[]>([
 [1249374778,[[-991.59,-217.56],[-991.72,-215.3],[-993.04,-211.05],[-995.55,-208.1],[-998.03,-206.09],
  [-1001.1,-205.24],[-1005.9,-205.12],[-1020.1,-207.61],[-1029.97,-210.13],[-1035.29,-212.29],
  [-1039.17,-215.05],[-1041.36,-218.69],[-1041.8,-223.03]]],
 [1205115421,[[-1041.8,-223.03],[-1040.6,-228.84],[-1039.8,-231.03],[-1039.28,-232.46],[-1037.35,-238.66],
  [-1035.39,-245.72],[-1035.06,-247.55],[-1033.07,-258.43],[-1031.23,-263.46],[-1029.14,-267.37],
  [-1026.17,-270.84],[-1021.38,-274.01],[-1016.01,-275.84],[-1011.44,-276.06],[-1006.06,-275.37],[-997.64,-272.55]]],
 [1249374782,[[-994.05,-204.93],[-996.18,-205.79],[-998.03,-206.09]]],
])
type Station={p:Point;y:number}
function corridor(data:Scenery){
  const ways:Station[][]=[]
  for(const [id,plan] of stamped){
    const rows=data.roads.filter(r=>r.id===id)
    if(rows.length!==1)return
    const r=rows[0]
    if(!r.bridge||r.tunnel||r.layer!==1||r.kind!=='service'||r.width!==3.8||!r.oneway||
      r.points.length!==plan.length||r.nodes.length!==plan.length||
      r.points.some(([x,z],j)=>x!==plan[j][0]||z!==plan[j][1]))return
    const way=r.points.map((p,i)=>({p:local(p),y:data.altitude.get(r.nodes[i])??NaN}))
    if(way.some(({y})=>!Number.isFinite(y)||y<0||y>5.21))return
    ways.push(way)
  }
  const [inside,outside,spur]=ways
  if(inside[12].y!==5.2||outside[0].y!==5.2||inside[4].y!==spur[2].y)return
  return [[...inside,...outside.slice(1)],spur]
}
// Miter vectors meet at the road vertices even on the tight exit curve.
function sections(path:Station[]){
  const dir=(i:number)=>{
    const a=path[i].p,b=path[i+1].p,d=len(a,b)
    return [(b[1]-a[1])/d,(a[0]-b[0])/d]
  }
  return path.map(({p,y},i)=>{
    const a=dir(Math.max(0,i-1)),b=dir(Math.min(i,path.length-2))
    const k=1/(1+a[0]*b[0]+a[1]*b[1])
    return (d:number,h:number):V=>[p[0]+(a[0]+b[0])*k*d,y+h,p[1]+(a[1]+b[1])*k*d]
  })
}
const stone=0xb8b2a5
export function approach(data:Scenery,q:Panels,boxes:Obstacle[]){
  const ways=corridor(data)
  if(!ways)return
  for(const [branch,path] of ways.entries()){
    const xs=sections(path)
    for(let j=1;j<path.length;j++){
      const a=xs[j-1],b=xs[j]
      // Keep the upper skin a few centimetres under the WASM road ribbon.
      // The short fork overlaps the rising lane on a different crossfall.
      // Its bearing sits beneath both road skins at their shared node.
      const bearing=branch?-.43:j===5?-.122:-.065
      for(const [h,colour] of [[bearing,0x615d5c],[-.503,0x665f52]]){
        q.shell.quad(a(-2.4,h),b(-2.4,h),b(2.4,h),a(2.4,h),colour)
      }
      for(const side of [-1,1]){
        const band=(lo:number,hi:number,d:number,color:number)=>
          q.shell.quad(a(side*d,lo),b(side*d,lo),b(side*d,hi),a(side*d,hi),color)
        band(-.503,bearing,2.4,stone)
        if(branch||j===1||j===path.length-1||side===1&&j<11||side===1&&j>=18&&j<=19)continue
        const u=side*2.354
        const point=(v:V):Point=>[v[0],v[2]]
        const p=point(a(u,0)),r=point(b(u,0))
        const [x,z]=ground(...lerp(p,r,.5)),height=Math.min(path[j-1].y,path[j].y)
        boxes.push({x,z,width:len(p,r),depth:.132,base:height,height:1.04+Math.abs(path[j-1].y-path[j].y),
          yaw:yaw-Math.atan2(r[1]-p[1],r[0]-p[0])})
        for(const d of [2.218,2.394])q.frames.quad(a(side*d,-.065),b(side*d,-.065),b(side*d,.162),a(side*d,.162),stone)
        q.frames.quad(a(2.2*side,.162),b(2.2*side,.162),b(2.395*side,.162),a(2.395*side,.162),silver)
        for(const h of [.46,.73,1])q.frames.pipe(a(u,h),b(u,h),.042,.042,silver,5,false)
        const count=Math.ceil(len(p,r)/2.42)
        for(let i=0;i<count;i++){
          const post=lerp(p,r,i/count),y=path[j-1].y+(path[j].y-path[j-1].y)*i/count
          q.frames.pipe(rise(post,y+.145),rise(post,y+1.025),.061,.061,silver,5,false)
        }
      }
    }
  }
  // Lower pier solids are independent of hotel walls. Their tops stop inside
  // the beam, so no support can project into the drivable part of the ramp.
  const main=ways[0],deck=sections(main)
  for(const j of [2,5,7,9,11,13,16,19,21,23,25,26]){
    const {p,y}=main[j],h=y-.48,[x,z]=ground(...p)
    boxes.push({x,z,width:1.16,depth:1.16,height:h,yaw})
    q.frames.pipe(rise(p,-.08),rise(p,h-.19),.54,.54,stone,10,false)
    q.frames.pipe(rise(p,h-.31),rise(p,h),.54,.86,stone,10,false)
    q.hardware.pipe(rise(p,-.03),rise(p,.17),.63,.62,iron,9,false)
    q.hardware.pipe(rise(p,h-.43),rise(p,h-.37),.55,.55,bronze,10,false)
  }
  // The hotel-side platform meets the door sill at 5.2 m. Its kerb follows
  // the actual road gradient while the building edge remains horizontal.
  const edge:Point[]=[[-42.5,7],[-43.5,12.2],[-49.5,25.2],[-54.5,34.7],[-60.9,41.6],[-61.7,44.5]]
  for(let i=0;i<edge.length-1;i++){
    const j=i+5,low=i===0?2.92:i===1?3.45:5.2,high=i===0?3.45:5.2
    const a=deck[j](2.27,-.058),b=deck[j+1](2.27,-.058),d=rise(edge[i],low),e=rise(edge[i+1],high)
    const down=([x,h,z]:V):V=>[x,h-.34,z]
    q.shell.quad(a,b,e,d,i<2?0xaaa190:0xc4bcb0)
    q.shell.quad(down(a),down(b),down(e),down(d),iron)
    q.frames.quad(a,b,down(b),down(a),stone)
    if(i===0||i===edge.length-2){
      const l=i===0?a:b,r=i===0?d:e
      q.frames.quad(l,r,down(r),down(l),stone)
    }
    if(i>=2){
      const k=deck[j](2.49,.025),l=deck[j+1](2.49,.025)
      q.lamps.quad(k,l,deck[j+1](2.57,.045),deck[j](2.57,.045),warm)
    }
  }
}
