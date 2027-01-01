/** 孫逸仙大馬路南側. Projected survey geometry © OpenStreetMap contributors,
 * ODbL 1.0. Clipping, offsets and planting estimates in design/roma/sun-verge.md. */
import {Color,DoubleSide,Float32BufferAttribute,Group,InstancedMesh,Matrix4,MeshStandardMaterial,Vector3} from 'three'
import {Faces,freeGroup} from '../render/geometry.ts'
import {pavementMaterial,type Surfaces} from '../render/materials.ts'
import type {Scenery} from '../world/district.ts'
import {contains} from '../world/index.ts'
import {projectToSegment,type Feature,type Point,type Road} from '../world/types.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {lawnTile} from './plaza-stone.ts'
import {turf} from '../render/weathering.ts'
import {zoneB} from './zone-b-data.ts'

// Coordinates of the sources used to cut the three beds. Never draw this version
// across a changed junction, realigned footway or newly mapped access road.
const alignment:[number,number,Point[]][]=[
  [708078919,6.95,[[-404.54,243.38],[-433.82,247.3],[-444.7,249.07],[-448.43,249.68],[-451.57,250.27]]],
  [708079739,6.95,[[-451.57,250.27],[-468.79,254.25]]],
  [562893034,6.95,[[-468.79,254.25],[-490.07,259.88],[-507.58,264.47],[-541.95,277.1]]],
  [753794122,6.95,[[-541.95,277.1],[-637.18,316.45],[-641.94,318.41],[-656.79,324.6]]],
  [1074845786,3.8,[[-637.18,316.45],[-639.02,319.91],[-640.74,321.77],[-642.79,323.18],[-647.61,325.53],[-690.55,341.99],[-693.73,343.89],[-696.35,345.9],[-698.56,348.67],[-699.63,351.24],[-700.76,354.68],[-700.91,357.74],[-700.67,361.0],[-700.08,364.62],[-697.99,370.48],[-692.2,385.83],[-691.78,387.01],[-689.91,392.22],[-685.48,404.62],[-684.32,407.87],[-679.48,429.48]]],
  [936392055,2.4,[[-447.34,232.37],[-446.25,239.24],[-444.7,249.07]]],
]
const plots:[number,Point[]][]=[
  [zoneB.grass.id,zoneB.grass.points],
  [948934250,[[-448.63,270.08],[-442.89,265.29],[-435.45,262.38],[-364.41,260.67],[-257.11,263.47],[-261.3,270.03],[-267.59,275.62],[-269.07,285.63],[-348.01,285.96],[-404.51,286.2],[-435.71,285.12],[-443.16,283.58],[-447.51,280.34],[-449.69,273.21]]],
  [1350302366,[[-376.15,258.96],[-209.24,263.03],[-219.19,254.04],[-237.35,246.87],[-382.24,248.48],[-385.06,252.11],[-419.21,254.63],[-440.12,260.82]]],
]

// Clockwise, clipped against the three survey outlines and protected through routes.
const beds:Point[][]=[
  [
    [-425.90753,262.1503],[-426.14005,260.41352],[-440.12,260.82],[-426.62064,256.82378],
    [-426.86821,254.9746],[-440.88788,258.47952],[-439.99269,264.15678],[-435.45,262.37986],
  ],
  [
    [-450.37501,269.8424],[-450.10757,269.6637],[-449.79211,269.60096],[-449.47665,269.6637],
    [-449.20921,269.8424],[-449.03052,270.10983],[-449.02458,270.13971],[-448.63,270.08],
    [-444.28701,266.45565],[-445.36811,259.59957],[-451.53666,261.14171],[-473.3806,273.82529],
    [-450.60728,270.3792],[-450.5537,270.10983],
  ],
  [
    [-467.10022,261.06964],[-488.28095,266.67338],[-505.47298,271.18003],[-539.39607,283.6458],
    // Chamfer the last corner to keep the full margin to the service lane end cap.
    [-627.25714,319.95088],[-627.28666,320.04964],[-625.42794,324.54789],[-608.14,318.58],[-520.53,280.96],
    [-479.95256,274.81977],[-452.61261,258.94496],[-452.29589,258.81643],[-445.74965,257.17987],
    [-445.87568,256.38059],[-447.21429,256.59951],[-450.12976,257.14732],
  ],
]
const aligned=(way:Feature,points:Point[])=>way.points.length===points.length&&
  way.points.every(([x,z],i)=>x===points[i][0]&&z===points[i][1])
const side=([x,z]:Point,[a,b]:Point,[c,d]:Point)=>(a-x)*(d-z)-(b-z)*(c-x)
const gap=([x,z]:Point,a:Point,b:Point)=>projectToSegment(x,z,a,b).distance

function entersBed(road:Road){
  if(road.layer||road.bridge||road.tunnel)return false
  const w=road.width/2
  for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i]
    if(Math.max(a[0],b[0])+w<-628||Math.min(a[0],b[0])-w>-425||
       Math.max(a[1],b[1])+w<254||Math.min(a[1],b[1])-w>325)continue
    for(const ring of beds){
      if(contains(...a,ring)||contains(...b,ring))return true
      for(let j=0;j<ring.length;j++){
        const c=ring[j],d=ring[(j+1)%ring.length]
        if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)return true
        if(Math.min(gap(a,c,d),gap(b,c,d),gap(c,a,b),gap(d,a,b))<=w)return true
      }
    }
  }
  return false
}

function surveyed(data:Scenery){
  if(!data.ground)return false
  const {parks,paths}=data.ground
  for(const [id,points] of plots){
    const rows=parks.filter(f=>f.id===id)
    if(rows.length!==1||!aligned(rows[0],points))return false
  }
  // The eastern bed follows the old sea edge. Nam Van inserts nodes earlier
  // in the same mainland ring, so match this local run without an absolute index.
  const land=data.ground.land.filter(f=>f.id===1)
  if(land.length!==1)return false
  const line=land[0].points,rim=plots[1][1].slice(0,4)
  const first=line.findIndex(([x,z])=>x===rim[0][0]&&z===rim[0][1])
  if(first<0||rim.some(([x,z],i)=>x!==line[first+i]?.[0]||z!==line[first+i]?.[1]))return false
  for(const [id,width,points] of alignment){
    const rows=(id===936392055?paths:data.roads).filter(f=>f.id===id)
    if(rows.length!==1||rows[0].width!==width||!aligned(rows[0],points))return false
    const way=rows[0]
    if(way.layer||way.bridge||way.tunnel||way.nodes.some(n=>(data.altitude.get(n)??0)!==0))return false
  }
  return !data.roads.some(entersBed)&&!paths.some(entersBed)
}

// The drainage lip sits just inside the bed. Recessed shadow, two dressed
// stone edges and open joints are separate facets in one textured draw.
function channel(root:Group,materials:Surfaces){
  const faces=new Faces(),rgb:number[]=[],rng=random(562893034)
  const profile=[
    [.002,-.018,.009,.003,.60],[.009,.003,.026,.003,.98],[.026,.003,.029,-.012,.32],
    [.029,-.012,.044,-.012,.082],[.044,-.012,.047,.002,.41],[.047,.002,.062,.002,.84],
    [.062,.002,.069,-.018,.56],
  ]
  function add(a:Point,b:Point){
    const len=Math.hypot(a[0]-b[0],a[1]-b[1])
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
    const count=Math.ceil(len/1.12),step=(len-.35)/count
    for(let j=0;j<count;j++){
      const s=.175+j*step,e=s+step-.012,tint=.88+rng()*.16
      for(const [near,y,far,h,strength] of profile){
        const k=faces.xyz.length/3,l=tint*strength
        for(const [u,v,t] of [[s,near,y],[e,near,y],[e,far,h],[s,far,h]]){
          const x=a[0]+dx*u+dz*v,z=a[1]+dz*u-dx*v
          faces.vertex(x,t,z,x*.92,-z*.92)
          rgb.push(l*.91,l*.96,l*.97)
        }
        faces.indices.push(k,k+1,k+2,k,k+2,k+3)
      }
    }
  }
  // Keep clear of the flared ends, exposed tree well and the tapered ramp.
  for(const [bed,start,n] of [[0,4,1],[1,9,2],[2,13,7]]){
    const r=beds[bed]
    for(let j=start;j<start+n;j++)add(r[j%r.length],r[(j+1)%r.length])
  }
  const material=pavementMaterial(materials.slab)
  material.vertexColors=true;material.polygonOffset=true
  material.polygonOffsetFactor=-.6;material.polygonOffsetUnits=-2
  const rim=faces.addTo(root,material)
  rim.geometry.setAttribute('color',new Float32BufferAttribute(rgb,3))
  rim.name='Sun Yat Sen · inset slot and edging'
  return material
}

function planting(faces:Faces){
  const rng=random(708078919),f=new Form()
  for(let i=0;i<9;i++){
    const a=i*2.4+rng()*.28,dx=Math.cos(a),dz=Math.sin(a)
    const h=.15+.145*rng(),w=.011+.014*rng(),r=.06+.052*rng()
    const at=(d:number,y:number,t:number):V=>[dx*d+dz*t,y,dz*d-dx*t]
    const c=[0x8a9b4f,0x809047,0xa4a761,0x648040,0x89984c][i%5]
    const l=f.vertex(at(.032,-.002,-w),c,.39),b=f.vertex(at(.032,-.002,w),c,.39)
    const u=f.vertex(at(r,h*.64,w*.76),c,.89),v=f.vertex(at(r,h*.64,-w*.76),c,.82)
    const tip=f.vertex(at(r*2.1,h,w*.32),c,1.22)
    f.tri(l,u,b);f.tri(u,l,v);f.tri(u,v,tip)
  }
  const out=new InstancedMesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,roughness:.95,side:DoubleSide}),288)
  const matrix=new Matrix4(),scale=new Vector3(),tint=new Color()
  const q=faces.indices,p=faces.xyz
  let n=0
  for(let i=0;i<q.length;i+=3){
    const a=q[i]*3,b=q[i+1]*3,c=q[i+2]*3
    const dx=p[b]-p[a],dz=p[b+2]-p[a+2],ex=p[c]-p[a],ez=p[c+2]-p[a+2]
    const seeds=Math.floor(Math.abs(dx*ez-dz*ex)/8.1+rng())
    for(let j=0;j<seeds&&n<out.instanceMatrix.count;j++){
      const u=Math.sqrt(rng()),v=rng()*u
      const x=p[a]+dx*(u-v)+ex*v,z=p[a+2]+dz*(u-v)+ez*v
      if(beds.some(r=>r.some((w,i)=>projectToSegment(x,z,w,r[(i+1)%r.length]).distance<.43)))continue
      const k=.68+.55*rng(),dry=(1+Math.sin(x*.31+Math.cos(z*.6)))*.5
      matrix.makeRotationY(tau*rng()).scale(scale.setScalar(k)).setPosition(x,-.019,z)
      out.setMatrixAt(n,matrix);out.setColorAt(n++,tint.setRGB(.79+.42*dry,.92+.05*dry,.75+.09*dry))
    }
  }
  out.name='Sun Yat Sen · verge sedges'
  out.count=n;out.computeBoundingSphere();out.receiveShadow=true
  return out
}

export function createSunVerge(data:Scenery,materials:Surfaces){
  const root=new Group()
  root.name='孫逸仙大馬路 · 南側步行帶'
  if(!surveyed(data))return Object.assign(root,{
    update(_camera:Vector3,_night:number,_wet:number){},dispose(){root.removeFromParent()},
  })
  const faces=new Faces()
  for(const ring of beds)faces.polygon(ring,-.019,1)
  const tile=materials.grass??lawnTile()
  const grass=turf(new MeshStandardMaterial({map:tile,bumpMap:tile,bumpScale:.029,
    roughness:.98,polygonOffset:true,polygonOffsetFactor:-.3,polygonOffsetUnits:-1}))
  faces.addTo(root,grass).name='Sun Yat Sen · planted verge'
  const rim=channel(root,materials),leaves=planting(faces)
  root.add(leaves)
  let disposed=false
  return Object.assign(root,{
    update(camera:Vector3,night:number,wet:number){
      if(disposed)return
      const d=Math.hypot(Math.max(0,-628-camera.x,camera.x+425),Math.max(0,254-camera.z,camera.z-325))
      root.visible=d<(root.visible?327:302)
      leaves.visible=d<(leaves.visible?68:59)
      if(!root.visible)return
      grass.roughness=.98-.37*wet
      grass.color.setRGB(.91,.84,.69).multiplyScalar(1-.27*wet)
      rim.roughness=.94-.49*wet
      rim.color.setScalar(1.1-.29*wet)
      leaves.material.roughness=.95-.26*wet
      leaves.material.color.setScalar(1-.24*wet-.065*night)
    },
    dispose(){
      if(disposed)return
      disposed=true;freeGroup(root)
    },
  })
}
