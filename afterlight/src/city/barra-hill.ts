import {DoubleSide,Group,InstancedMesh,Matrix4,Color,MeshStandardMaterial} from 'three'
import type {Point} from '../world/types.ts'
import {barkMap,foliageMap,streetTree} from './street-trees.ts'
import {sharedSprays,sprays,type Bough} from './leaf-sprays.ts'
import {Stone} from './old-landmarks.ts'

/** The foot of Barra hill behind the A-Ma Temple, clear of every mapped house and path. */
const foot:readonly Point[]=[[-2149,-484],[-2134,-497],[-2131,-515],[-2124,-527],[-2096,-532],[-2070,-520],[-2068,-495],[-2074,-474],[-2092,-455],[-2104,-447],[-2109,-436],[-2104,-412],[-2135,-402],[-2146,-470]]
const middle:Point=[-2113,-480]
/** Terraces of rough granite, each one low enough to climb on to. */
export const terraces:readonly {points:Point[];base:number;height:number}[]=[[1,1.7],[.88,3.6],[.75,5.6],[.61,7.7],[.46,9.9],[.3,12]].map(([k,top],i,all)=>({
  points:foot.map(([x,z]):Point=>[middle[0]+(x-middle[0])*k!,middle[1]+(z-middle[1])*k!]),base:i?all[i-1]![1]!-.3:-.1,height:top!}))

/** Solid boxes that fill the terraces: one behind every length of wall and one in the heart. */
export const blocks=terraces.flatMap((t,i)=>{
  const base=Math.max(0,t.base),height=t.height-base,turn=Math.sign(t.points.reduce((n,p,k)=>{const q=t.points[(k+1)%t.points.length]!;return n+p[0]*q[1]-q[0]*p[1]},0)),deep=7
  const out=t.points.map((a,k)=>{const b=t.points[(k+1)%t.points.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]),ix=-(b[1]-a[1])/l*turn,iz=(b[0]-a[0])/l*turn
    return {x:(a[0]+b[0])/2+ix*deep/2,z:(a[1]+b[1])/2+iz*deep/2,width:l,depth:deep,yaw:Math.atan2(-(b[1]-a[1]),b[0]-a[0]),base,height}})
  return i===terraces.length-1?[...out,{x:middle[0],z:middle[1],width:10,depth:20,yaw:0,base,height}]:out
})

/** Granite terraces under old trees, with the great boulders between them. */
export function barraHill(){
  const s=new Stone(),group=new Group();group.name='Barra hill'
  let n=77;const r=()=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d);n=Math.imul(n^(n>>>12),0x297a2d39);n^=n>>>15;return (n>>>0)/4294967296}
  s.f={x:0,z:0,c:1,s:0}
  const area=foot.reduce((t,p,i)=>{const q=foot[(i+1)%foot.length]!;return t+p[0]*q[1]-q[0]*p[1]},0)
  for(const [i,t] of terraces.entries()){
    const ring=area<0?t.points:[...t.points].reverse(),up=terraces[i+1]
    for(let j=0;j<ring.length;j++){
      const a=ring[j]!,b=ring[(j+1)%ring.length]!,m=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/2.1))
      // Courses of cut granite, with a paler coping along the top.
      const rows=4,low=Math.max(0,t.base),step=(t.height-.16-low)/rows
      for(let q=0;q<rows;q++)for(let k=0;k<m;k++){
        const off=q%2*.5,p=(u:number):Point=>{const v=Math.max(0,Math.min(m,u))/m;return [a[0]+(b[0]-a[0])*v,a[1]+(b[1]-a[1])*v]},c=p(k?k-off:0),d=p(k===m-1?m:k+1-off),y=low+q*step,hex=[0x615f56,0x67645a,0x5c5a51,0x6c695f][Math.floor(r()*4)]!
        s.face([[c[0],y,c[1]],[d[0],y,d[1]],[d[0],y+step,d[1]],[c[0],y+step,c[1]]],hex)
      }
      s.face([[a[0],t.height-.16,a[1]],[b[0],t.height-.16,b[1]],[b[0],t.height,b[1]],[a[0],t.height,a[1]]],0x7c786d)
      // Earth and leaf litter between this wall and the next one in.
      if(up){const ring2=area<0?up.points:[...up.points].reverse(),c=ring2[j]!,d=ring2[(j+1)%ring.length]!;s.face([[a[0],t.height,a[1]],[b[0],t.height,b[1]],[d[0],t.height,d[1]],[c[0],t.height,c[1]]],j%2?0x4f5a38:0x566040)}
      else s.face([[a[0],t.height,a[1]],[b[0],t.height,b[1]],[middle[0],t.height,middle[1]]],0x566040)
    }
  }
  const rocks:{x:number;z:number;w:number;h:number;y:number}[]=[{x:-2140,z:-478,w:4.6,h:9,y:1.6},{x:-2131,z:-462,w:3.4,h:6.5,y:3.5},{x:-2127,z:-497,w:3,h:5.4,y:3.5},{x:-2122,z:-474,w:4,h:8.5,y:7.6},{x:-2133,z:-424,w:2.6,h:3.6,y:1.6}]
  for(const b of rocks){
    const rows=5,cols=9,bump=Array.from({length:(rows+1)*cols},()=>.82+r()*.3),at=(j:number,i:number)=>{const a=(i%cols)*Math.PI*2/cols,t=j/rows,q=Math.cos(t*Math.PI/2)**.55*bump[j*cols+i%cols]!;return [b.x+b.w/2*q*Math.sin(a),b.y+b.h*Math.sin(t*Math.PI/2)-.4,b.z+b.w/2*q*Math.cos(a)] as const}
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++)s.face([at(j,i),at(j,i+1),at(j+1,i+1),at(j+1,i)],[0x8f8b80,0x9b968a,0x827e74][(i+j*2)%3]!)
  }
  const stone=s.mesh(new MeshStandardMaterial({vertexColors:true,roughness:.97,side:DoubleSide}),'Barra hill · granite');stone.castShadow=stone.receiveShadow=true;group.add(stone)
  const drawn=typeof document!=='undefined',boughs:Bough[]=[],tree=streetTree(false,1,boughs)
  if(drawn){tree.leaves.dispose();tree.leaves=sprays(boughs,false,6113)}
  const places:{x:number;y:number;z:number;k:number;a:number;t:number}[]=[]
  for(const [i,t] of terraces.entries()){
    const up=terraces[i+1],count=[14,12,11,9,6,4][i]!
    for(let j=0;j<count;j++){
      const q=(j+.2+r()*.6)/count*t.points.length,e=Math.floor(q)%t.points.length,a=t.points[e]!,b=t.points[(e+1)%t.points.length]!,c=(up??{points:t.points.map(():Point=>middle)}).points[e]!,w=q%1,g=.3+r()*.35
      const x=a[0]+(b[0]-a[0])*w,z=a[1]+(b[1]-a[1])*w
      places.push({x:x+(c[0]-a[0])*g,z:z+(c[1]-a[1])*g,y:t.height-.1,k:1.55+r()*.95,a:r()*6.28,t:r()})
    }
  }
  // Shrubs spill over the front of every wall: two or three low boughs each.
  const shrubs:typeof places=[]
  for(const t of terraces)t.points.forEach((a,e)=>{const b=t.points[(e+1)%t.points.length]!,l=Math.hypot(b[0]-a[0],b[1]-a[1]);for(let d=1+r()*2.5;d<l;d+=4+r()*6){const w=d/l,x=a[0]+(b[0]-a[0])*w,z=a[1]+(b[1]-a[1])*w,q=Math.hypot(middle[0]-x,middle[1]-z),k=.8+r()*.8;shrubs.push({x:x+(middle[0]-x)/q*.55,z:z+(middle[1]-z)/q*.55,y:t.height-.1,k,a:r()*6.28,t:r()})}})
  const mask=drawn?sharedSprays():foliageMap(),bark=drawn?barkMap():undefined
  const wood=new InstancedMesh(tree.trunk,new MeshStandardMaterial({vertexColors:true,map:bark??null,roughness:.95,color:drawn?0xb9d0e2:0xffffff}),places.length),crown=new InstancedMesh(tree.leaves,new MeshStandardMaterial({vertexColors:true,map:mask,roughness:.95,color:0xaab392,alphaTest:.4,side:DoubleSide,alphaToCoverage:true,emissive:0x2c491d,emissiveIntensity:.3,emissiveMap:mask}),places.length),m=new Matrix4(),c=new Color()
places.forEach((p,i)=>{m.makeRotationY(p.a);const e=m.elements;for(const k of [0,2,8,10])e[k]!*=p.k*1.12;e[5]=p.k;m.setPosition(p.x,p.y,p.z);wood.setMatrixAt(i,m);crown.setMatrixAt(i,m);crown.setColorAt(i,c.setRGB(.62+p.t*.3,.74+p.t*.2,.55+p.t*.2))})
  const low:Bough[]=[{at:[0,.42,0],size:[.95,.62,.85],light:1,minor:false},{at:[.8,.25,.25],size:[.62,.45,.55],light:.9,minor:true},{at:[-.7,.22,-.1],size:[.6,.4,.6],light:.95,minor:true}]
  const bush=new InstancedMesh(sprays(low,false,907),crown.material,drawn?shrubs.length:0)
  if(drawn)shrubs.forEach((p,i)=>{m.makeRotationY(p.a);const e=m.elements;for(const k of [0,2,5,8,10])e[k]!*=p.k;m.setPosition(p.x,p.y,p.z);bush.setMatrixAt(i,m);bush.setColorAt(i,c.setRGB(.6+p.t*.3,.74+p.t*.22,.5+p.t*.2))})
  bush.name='Barra hill · shrubs'
  wood.name='Barra hill · trunks';crown.name='Barra hill · leaves';crown.castShadow=true;wood.receiveShadow=crown.receiveShadow=true
  for(const o of [wood,crown,bush]){o.computeBoundingSphere();group.add(o)}
  return {group,blocks,rocks,night(k:number){(crown.material as MeshStandardMaterial).emissiveIntensity=.3*(1-k)+.05*k},dispose(){bark?.dispose();if(!drawn)mask.dispose()}}
}
