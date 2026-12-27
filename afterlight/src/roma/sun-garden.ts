import {DoubleSide,Group,Mesh,MeshStandardMaterial} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import {contains} from '../world/index.ts'
import {projectToSegment,type District,type Point} from '../world/types.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {coatGarden} from './median-leaves.ts'

// © OpenStreetMap contributors (ODbL). Preserve the nose, the first westward
// kerb bend and the existing street tree near x=-564. These are fitting
// points for an original planting bed, not surveyed tree locations.
const spine:Point[]=[[-489.14,254.98],[-495.16,256.64],[-501.5,258.39],[-507.8,260.13],
 [-511,261.18],[-519.25,264.09],[-529.15,267.60],[-537.5,270.57],[-542,272.22],[-550,275.3],[-557.4,278.14]]
const positions=[-492.45,-502.11,-511.68,-521.95,-531.5,-542.72,-552.93]
const boundary:Point[]=[[-737.12,348.39],[-727.55,345],[-695.25,332.72],[-557.83,276.87],[-522.17,264.03],
 [-497.5,255.79],[-473.2,249.6],[-471.48,250.16],[-471.61,251.59],[-473.8,252.92],
 [-480.22,254.04],[-499.79,259.6],[-519.21,265.53],[-575.67,287.74],[-726.17,347.49],
 [-734.28,350.6],[-735.82,350.7],[-737.39,350.38],[-737.88,349.12]]
const kerbs:[number,Point[]][]=[
 [138279929,[[-580.45,281.55],[-553.6,271.15],[-539.81,266.47],[-529.15,262.84],[-510.4,256.46],[-495.16,252],[-485.14,249.21]]],
 [562893034,[[-468.79,254.25],[-490.07,259.88],[-507.58,264.47],[-541.95,277.1]]],
 [753794122,[[-541.95,277.1],[-637.18,316.45]]]
]
type Site=Pick<District,'parks'|'roads'|'paths'|'land'|'water'|'crossings'>
const along=spine.slice(1).map((p,i)=>({a:spine[i],b:p}))
const near=(x:number,z:number,r:number)=>x< -489+r&&x> -558-r&&z>254-r&&z<279+r&&
  along.some(({a,b})=>projectToSegment(x,z,a,b).distance<r)

function suitable(d:Site,heights:ReadonlyMap<number,number>,occupied:readonly Obstacle[]){
 const grass=d.parks.find(p=>p.id===1300555545)
 if(!grass||grass.points.length!==boundary.length||boundary.some(([x,z],i)=>grass.points[i]?.[0]!==x||grass.points[i][1]!==z))return false
 // Keep the full bed on this lawn if a control point is moved. The hedge
 // extends at most 0.494 m either side along Z, including its outward tips.
 for(const {a,b} of along){
   const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.45)
   for(let i=0;i<=n;i++){
     const x=a[0]+(b[0]-a[0])*i/n,z=a[1]+(b[1]-a[1])*i/n
     if(!contains(x,z,grass.points)||!contains(x,z-.5,grass.points)||!contains(x,z+.5,grass.points))return false
   }
 }
 for(const [id,points] of kerbs){
   const r=d.roads.find(r=>r.id===id)
   if(!r||r.width!==6.95||!r.oneway||r.layer!==0||r.bridge||r.tunnel||r.kind!=='primary'||
      r.nodes.length!==r.points.length||r.points.length<2||r.nodes.some(n=>heights.get(n)!==0))return false
   const at=r.points.findIndex(([x,z])=>x===points[0][0]&&z===points[0][1])
   if(at<0||points.some(([x,z],i)=>r.points[at+i]?.[0]!==x||r.points[at+i][1]!==z))return false
 }
 if(spine.some(([x,z])=>!d.land.some(l=>contains(x,z,l.points))||d.water.some(w=>contains(x,z,w.points))))return false
 if(d.crossings.some(c=>near(...c.p,2.8))||occupied.some(o=>near(o.x,o.z,.55+.5*Math.hypot(o.width,o.depth))))return false
 // A later mapped cut, even one with both endpoints outside the grass,
 // must override this estimate. Sample the bed at less than half a metre.
 for(const ways of [d.roads,d.paths])for(const r of ways){
   if(r.bridge||r.tunnel||r.layer)continue
   const margin=r.width*.5+.68
   for(let i=1;i<r.points.length;i++){
     const p=r.points[i-1],q=r.points[i]
     if(Math.min(p[0],q[0])> -489+margin||Math.max(p[0],q[0])< -558-margin||
        Math.min(p[1],q[1])>279+margin||Math.max(p[1],q[1])<254-margin)continue
     for(const {a,b} of along){
       const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.45)
       for(let j=0;j<=n;j++){
         if(projectToSegment(a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n,p,q).distance<margin)return false
       }
     }
   }
 }
 return true
}

// A curved mass with overlapping scalloped lobes. The folded tips grow
// directly from surface vertices and do not need transparent leaf cards.
function crown(f:Form,[x,y,z]:V,r:number,h:number,rng:()=>number,tint:number){
 const count=9,phase=rng()*tau,fringe=random(Math.round(x*9357+z*6381))
 const top=f.vertex([x,y+h,z],tint,1.18),bottom=f.vertex([x,y-h,z],tint,.46)
 let previous:number[]=[]
 for(let j=0;j<3;j++){
   const ring:number[]=[]
   for(let i=0;i<count;i++){
     const a=phase+tau*(i+.21*j)/count,u=Math.cos(a),v=Math.sin(a)
     const w=r*(.85+rng()*.24)*(j===1?1:.74)
     const px=x+u*w,py=y+h*(.60*(j-1)+.23*(rng()-.5)),pz=z+v*w*.92
     const k=f.vertex([px,py,pz],tint,.61+.19*j+.19*rng())
     ring.push(k)
     if(j===1)for(const sign of [-1,1]){
       const azimuth=a+sign*(.26+.74*fringe()),dx=Math.cos(azimuth),dz=Math.sin(azimuth)
       const reach=.27+.53*fringe(),drop=-.45+.64*fringe()
       const shade=fringe()>.5?0x526e30:0x617d36
       const edge=.09+.10*fringe()
       const px2=px+dx*reach*.56,pz2=pz+dz*reach*.56
       const left=f.vertex([px2+dz*edge,py+drop*.6-.034,pz2-dx*edge],shade,.68)
       const right=f.vertex([px2-dz*edge,py+drop*.57-.064,pz2+dx*edge],shade,.87)
       const rib=f.vertex([px2,py+drop*.41+.06,pz2],shade,.98)
       const end=f.vertex([px+dx*reach,py+drop,pz+dz*reach],shade,1.08)
       f.tri(k,left,rib);f.tri(rib,left,end);f.tri(k,rib,right);f.tri(right,rib,end)
     }
     if(j===1||j===2&&i%2===0){
       const sway=.13+.12*rng(),colour=j===2?0x759240:0x52753b
       const mid=f.vertex([px+u*.19,py+sway,pz+v*.19],colour,.84)
       const tip=f.vertex([px+u*.36,py+sway*.59,pz+v*.36],colour,1.07)
       for(const s of [-.117,.117]){
         const side=f.vertex([px+u*.165+s*v,py+sway*.44,pz+v*.165-s*u],colour,.68+rng()*.25)
         if(s>0){f.tri(k,mid,side);f.tri(side,mid,tip)}
         else{f.tri(k,side,mid);f.tri(side,tip,mid)}
       }
     }
   }
   for(let i=0;i<count;i++){
     const k=(i+1)%count
     if(!j)f.tri(bottom,ring[i],ring[k])
     else{f.tri(previous[i],ring[i],ring[k]);f.tri(previous[i],ring[k],previous[k])}
     if(j===2)f.tri(top,ring[k],ring[i])
   }
   previous=ring
 }
}

function shade(wood:Form,leaf:Form,x:number,z:number,rng:()=>number){
 const bark=0x76604a,lean=(rng()-.5)*.22,r=.119+rng()*.041
 const base:V=[x,-.03,z],flare:V=[x,.42,z],knot:V=[x+lean,2.5+rng()*.55,z-.026]
 const fork:V=[x-lean,4.76,z+.055],tip:V=[x+lean,6.3+rng()*1.25,z+.066]
 wood.pipe(base,flare,r*1.54,r,bark,10,false,.147)
 wood.pipe(flare,knot,r,r*.76,bark,10,false,.095)
 wood.pipe(knot,fork,r*.76,r*.59,0x695341,8,false,.1)
 wood.pipe(fork,tip,r*.59,.034,0x554431,7,false)
 for(let i=0;i<5;i++){
   const a=i*tau/5+rng()*.32
   wood.pipe([x+Math.cos(a)*.28,-.036,z+Math.sin(a)*.28],[x,.29,z],.061,.084,0x64503b,5,false)
 }
 // The lower crotch follows the long axis. Branches only spread over
 // traffic after the 4.5 m clearance plane.
 const start=rng()*tau
 for(let i=0;i<8;i++){
   const a=start+i*2.39996,u=Math.cos(a),v=Math.sin(a),span=1.29+.95*rng()
   const elbow:V=[x+.68*u,4.98+.65*rng(),z+.59*v]
   const end:V=[x+u*span,5.88+(i%3)*.47+.38*rng(),z+v*span*.88]
   wood.pipe(fork,elbow,.071,.049,bark,6,false)
   wood.pipe(elbow,end,.049,.022,0x5c4939,5,false)
   crown(leaf,end,.97+rng()*.53,.83+rng()*.48,rng,[0x416939,0x496c36,0x345932,0x4b713b][i%4])
 }
 crown(leaf,tip,1.78+.35*rng(),1.33+.37*rng(),rng,0x50783b)
}

// Close the trimmed hedge around a low soil bed. The bottom ring extends
// 6 mm through the rendered lawn at -0.019 m, including the bend joints.
function hedge(f:Form,rng:()=>number){
 const profile=[[-.77,-.025,0x533f2f],[-.8,.106,0x493e23],[-1,.48,0x657f2c],[-.86,.9,0x94ae36],
   [-.39,1,0xa8c744],[.34,1,0xa9c94b],[.87,.89,0x9abb40],[1,.47,0x78912e],[.77,.1,0x493e23],[.77,-.025,0x533f2f]]
 let previous:number[]=[],section=0
 for(const {a,b} of along){
   const count=Math.ceil((a[0]-b[0])/.36)
   for(let j=previous.length?1:0;j<=count;j++){
     const t=j/count,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t
     const w=.351+.034*rng()+.027*Math.sin(x*.54)
     const h=.388+.052*Math.sin(x*.71)+.053*rng()+.036*Math.cos(x*.32)
     const ring=profile.map(([u,y,c],k)=>{
       const level=y<=0?y:h*y
       const p:V=[x,level,z+u*w],id=f.vertex(p,c,.86+.23*rng())
       if((k===3||k===6)&&section%2===0){
         const sign=Math.sign(u)
         const q=f.vertex([x+.07,level+.043,p[2]+sign*.082],0xb5ca4a)
         const mid=f.vertex([x+.035,level+.06,p[2]+sign*.035],0x9bb33e)
         const side=f.vertex([x-.023,level+.013,p[2]+sign*.048],0x9bb33e)
         f.tri(id,mid,side);f.tri(side,mid,q)
       }
       return id
     })
     for(let i=1;i<ring.length;i++){
       if(previous.length){
         f.tri(previous[i-1],ring[i-1],ring[i]);f.tri(previous[i-1],ring[i],previous[i])
       }
     }
     if(!previous.length||b===spine.at(-1)&&j===count){
       const end=f.vertex([x,.17,z],0x768833)
       for(let i=0;i<ring.length;i++){
         const k=(i+1)%ring.length
         if(!previous.length)f.tri(end,ring[i],ring[k]);else f.tri(end,ring[k],ring[i])
       }
     }
     previous=ring;section++
   }
 }
}

export function createSunGarden(d:Site,heights:ReadonlyMap<number,number>,occupied:readonly Obstacle[]=[]){
 if(!suitable(d,heights,occupied))return
 const root=new Group(),wood=new Form(),plants=new Form(),rng=random(1300555545)
 root.name='Sun Yat-Sen · western planting'
 const obstacles:Obstacle[]=[]
 hedge(plants,rng)
 for(const {a,b} of along){
   const dx=b[0]-a[0],dz=b[1]-a[1],yaw=Math.atan2(dx,dz)
   obstacles.push({x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,width:.80,depth:Math.hypot(dx,dz),yaw,height:.44})
   for(const x of positions)if(x<=a[0]&&x>b[0]){
     const z=a[1]+dz*(x-a[0])/dx
     shade(wood,plants,x,z,rng)
     obstacles.push({x,z,yaw,width:.355,depth:.355,height:4.5})
   }
 }
 function attach(form:Form,name:string){
   const mesh=new Mesh(form.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.91,side:DoubleSide}))
   if(form===plants)coatGarden(mesh.geometry,mesh.material)
   mesh.name=name;mesh.castShadow=mesh.receiveShadow=true
   root.add(mesh)
 }
 attach(wood,'Median · root flares and branches')
 attach(plants,'Median · clipped hedge and canopy')
 return {root,obstacles}
}
