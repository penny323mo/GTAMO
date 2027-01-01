import {trunkProfile} from '../render/tree-lens.ts'
import {captureInstances} from '../render/view-batches.ts'
import {cullRigidInstances} from '../render/instance-frustum.ts'
import {
 Color,DoubleSide,StaticDrawUsage,Group,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,Vector3,
} from 'three'
import {streetTree,barkMap,foliageMap} from '../city/street-trees.ts'
import {sharedSprays,sprays,type Bough} from '../city/leaf-sprays.ts'
import {contains} from '../world/index.ts'
import type {Obstacle} from '../sim/physics.ts'
import {projectToSegment,type Point} from '../world/types.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {awayFromDeck,lake,basin} from './plaza-profile.ts'
import {besideDriveWalk} from './plaza-drives.ts'
import {plazaWays} from './plaza-data.ts'

export const parkPaths=Object.entries(plazaWays)
 .filter(([s])=>![402108664,402108665,692801651,692801652,692801655,1124912240,297728776].includes(+s))
 .map(([id,points])=>({id:+id,points,width:[405596060,1115724761,1124600581].includes(+id)?6.05:2.34}))
function space(x:number,z:number,r:number){
 if(contains(x,z,lake)||contains(x,z,basin)||!awayFromDeck(x,z,r+.3))return false
 if(z<148&&Math.hypot(x+185.83,z-36.4)<13.3)return false
 for(const {points,width} of parkPaths)for(let i=1;i<points.length;i++){
   if(projectToSegment(x,z,points[i-1],points[i]).distance<width/2+r)return false
 }
 return true
}
export type Tree={x:number;z:number;size:number;phase:number;tint:number;near?:boolean;shown?:boolean}
export function grove(parent:Group,colliders:Obstacle[],sites:Tree[],range=Infinity){
 const boughs:[Bough[],Bough[]]=[[],[]],finished=typeof document!=='undefined'
 const near=streetTree(true,0,boughs[0]),far=streetTree(false,0,boughs[1])
 if(finished)for(const [i,t] of [near,far].entries()){t.leaves.dispose();t.leaves=sprays(boughs[i]!,!i,7741)}
 const bark=barkMap(),mask=finished?sharedSprays():foliageMap()
 const wood=new MeshStandardMaterial({map:bark,bumpMap:bark,bumpScale:.013,vertexColors:true,roughness:.91,color:finished?0x9fb0bb:0xa18f7a})
 const leaf=new MeshStandardMaterial({vertexColors:true,map:mask,roughness:.93,color:finished?0xd0d2b8:0x9eac89,alphaTest:.42,alphaToCoverage:true,side:DoubleSide})
 const batches=[near,far].map(({trunk,leaves},i)=>{
  const a=new InstancedMesh(trunk,wood,sites.length),b=new InstancedMesh(leaves,leaf,sites.length)
  for(const m of [a,b]){
    m.name='park · '+(i?'distant ':'')+(m===a?'bark':'foliage')
    m.castShadow=!i;m.receiveShadow=true;m.instanceMatrix.setUsage(StaticDrawUsage)
    parent.add(m)
  }
  return {a,b}
 })
 const m=new Matrix4(),scale=new Vector3(),tint=new Color()
 const place=(t:Tree)=>m.makeRotationY(t.phase).scale(scale.set(t.size*(1.59+.32*t.tint),t.size*(1.058+.131*Math.cos(t.phase)),
   t.size*(1.31+.23*Math.sin(t.phase)))).setPosition(t.x,-.009,t.z)
 const lens=trunkProfile(near.trunk)
 for(const t of sites){
   const item={x:t.x,z:t.z,width:.325*t.size,depth:.325*t.size,height:2.5*t.size,yaw:t.phase}
   colliders.push(item);lens(item,place(t))
 }
 let x=Infinity,z=Infinity
 if(finished){leaf.emissive.setHex(0x33501f);leaf.emissiveMap=mask}
 return (px:number,pz:number,night=0)=>{
  // By day the sun comes through the leaves, so the underside is never black.
  if(finished)leaf.emissiveIntensity=night*.08+(1-night)*.7
  if(Math.abs(px-x)+Math.abs(pz-z)<1.7)return
  x=px;z=pz
  let dirty=false
  for(const t of sites){
    const close=(t.x-x)**2+(t.z-z)**2 < (t.near?34:31)**2
    const shown=(t.x-x)**2+(t.z-z)**2<range*range
    if(close!==t.near||t.shown!==shown)dirty=true
    t.near=close;t.shown=shown
  }
  if(!dirty)return
  for(const {a,b} of batches)a.count=b.count=0
  for(const t of sites){
    if(!t.shown)continue
    const {a,b}=batches[t.near?0:1]
    place(t)
    a.setMatrixAt(a.count++,m)
    tint.setRGB(.72+t.tint*.67,.69+t.tint*.43,.435+t.tint*.25)
    b.setColorAt(b.count,tint);b.setMatrixAt(b.count++,m)
  }
  for(const {a,b} of batches)for(const mesh of [a,b]){
    mesh.visible=mesh.count>0
    mesh.instanceMatrix.needsUpdate=true
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    mesh.boundingSphere=null
    captureInstances(mesh)
  }
 }
}

/** Curved, feathered palm fronds, each cut into individual leaflets. */
export function palm(){
 const f=new Form(),rng=random(583403)
 for(let k=0;k<18;k++){
   const h=6.1*k/18,w=.177-.065*k/18+(k<2?.07:0)
   f.pipe([.17*Math.sin(h*.42),h,0],[.17*Math.sin((h+.34)*.42),h+.343,0],w,w*.876,k%3===0?0x807363:0x877c6e,8,false)
 }
 f.column(.105,0,[[5.84,.192],[6.4,.23],[6.55,.124]],0x626634)
 for(let j=0;j<14;j++){
  const angle=j*2.39996,d=1.77+rng()*1.23,u=Math.sin(angle),v=Math.cos(angle)
  const h=.69+rng()*1.66,dy=1.46+rng()*2.6
  const at=(t:number,side:number,drop:number):V=>[.105+u*d*t+side*v,6.46+h*t*1.7-dy*t*t-drop,v*d*t-u*side]
  const hue=[0x42592b,0x4e6932,0x5d7938,0x537332][j%4]
  for(let i=0;i<16;i++){
    const t=i/16,q=(i+1)/16
    f.pipe(at(t,0,0),at(q,0,0),.038*(1-t)+.008,.038*(1-q)+.008,0x84904a,4,false)
    const w=(.045+.435*Math.sin(Math.PI*t)**.63)*(.93+.12*rng())
    for(const s of [-1,1]){
      // Two narrow leaflets that end in a point. One broad one looks like folded paper.
      const shade=.82+.41*rng()
      for(const [o,long] of [[0,1],[.031,.9]] as const)f.quad(at(t+o,0,0),at(t+o+.022,0,0),at(t+o+.118,s*w*long*.97,w*long*.7),at(t+o+.108,s*w*long,w*long*.68),hue,shade*(o?.93:1))
    }
  }
 }
 return f.geometry()
}

/** A full clump of strap leaves: many narrow blades that rise, fold along the
 * rib and arch over, dark at the heart where they shade each other. */
function spider(f:Form,rng:()=>number){
 const greens=[0x2c4a1c,0x3a5f26,0x4b7030,0x35552a,0x5a7a38]
 for(let i=0;i<62;i++){
   const ring=i/62,a=2.39996*i+rng()*.3,u=Math.sin(a),v=Math.cos(a),long=.5+.45*rng(),lean=.35+ring*.95+rng()*.2,wide=.022+.02*rng(),sway=(rng()-.5)*.25,hex=greens[i%5]!
   const at=(t:number,side:number):V=>{
     // A blade bends more the further it reaches: integrate the lean in closed form.
     const r=.03+long*(.34*t*lean+.5*t*t*lean*.8),y=long*(1.25*t-.72*t*t*lean),w=wide*Math.sin(Math.PI*Math.min(1,.12+t*.88))**.6*side,s=sway*t*t
     return [r*u+v*(w+s),Math.max(.01,y+Math.abs(side)*wide*.45),r*v-u*(w+s)]
   }
   for(const side of [-1,1]){
     let p=at(0,0),q=at(0,side)
     for(const t of [.25,.5,.75,1]){const k=at(t,side),n=at(t,0);f.quad(p,q,k,n,hex,(side<0?.85:1.08)*(.35+t*.7));p=n;q=k}
   }
 }
 for(let i=0;i<9;i++){
   const at=(k:number,r:number,y:number):V=>{const a=k*tau/9;return [Math.sin(a)*r*(1+.16*Math.sin(k%9*2.3)),y,Math.cos(a)*r*(1+.16*Math.sin(k%9*2.3))]}
   f.quad(at(i,.3,.004),at(i+1,.3,.004),at(i+1,.08,.05),at(i,.08,.05),0x33281c,1)
 }
 return f.geometry()
}
/** The same clump set down wherever a street wants it. */
export function leafClumps(list:readonly {x:number;z:number;yaw:number;size:number}[]){
 const m=new InstancedMesh(spider(new Form(),random(5515)),new MeshStandardMaterial({vertexColors:true,roughness:.8,side:DoubleSide}),list.length),at=new Matrix4()
 m.name='lawn clumps';m.receiveShadow=true
 for(const [i,p] of list.entries())m.setMatrixAt(i,at.makeRotationY(p.yaw).scale(new Vector3(p.size,p.size,p.size)).setPosition(p.x,0,p.z))
 m.computeBoundingSphere();return m
}
/** Clumps of broad, arching pond leaves. Their centre ribs curl to different
 * lengths and tilt each blade independently, including geometry below the lip. */
export function understory(lush=typeof document!=='undefined'){
 const f=new Form(),rng=random(5515)
 if(lush)return spider(f,rng)
 for(let i=0;i<24;i++){
   // Every third leaf lies low, so the clump spreads at its foot.
   const low=i%3===1,a=2.39996*i,u=Math.sin(a),v=Math.cos(a),h=(.38+.61*rng())*(low?.34:1),r=(.27+.48*rng())*(low?1.3:1)
   const l=.073+.072*rng(),hex=[0x395920,0x4c772b,0x6b8c39,0x789143,0x497038][i%5]
   const droop=.29+rng()*.45,bend=(rng()-.5)*.466,tilt=(rng()-.5)*.16
   const at=(t:number,side:number):V=>{
     const f=Math.sin(t*Math.PI)**.73,w=(.009+l*f)*side
     const s=.05+r*(.42*t*t+.58*t),y=h*(1.52*t-droop*t*t)+f*.16-.027
     return [s*u+v*(t*t*bend+w),y-.066*f*Math.abs(side)+f*side*tilt,s*v-u*(t*t*bend+w)]
   }
   for(const side of [-1,1]){
     let p=at(0,0),q=at(0,side)
     for(const t of [.29,.64,.883,1]){
       const k=at(t,side),n=at(t,0)
       f.quad(p,q,k,n,hex,(side<0?.89:1.17)*(.5+t*.57))
       p=n;q=k
     }
   }
 }
 // Turned earth about the stems.
 for(let i=0;i<9;i++){
   const at=(k:number,r:number,y:number):V=>{const a=k*tau/9;return [Math.sin(a)*r*(1+.16*Math.sin(k%9*2.3)),y,Math.cos(a)*r*(1+.16*Math.sin(k%9*2.3))]}
   f.quad(at(i,.36,.004),at(i+1,.36,.004),at(i+1,.09,.075),at(i,.09,.075),0x4a3a28,1)
 }
 return f.geometry()
}
export function plants(parent:Group,name:string,geometry:ReturnType<typeof palm>,locations:Point[],size:number,rng:()=>number,skip?:ReadonlySet<Point>){
 const mat=new MeshStandardMaterial({vertexColors:true,roughness:.85,side:DoubleSide})
 const mesh=new InstancedMesh(geometry,mat,locations.length)
 const m=new Matrix4(),s=new Vector3(),c=new Color()
 const instanceData:{model:Matrix4;colour:Color;x:number;z:number}[]=[]
 mesh.receiveShadow=true;mesh.castShadow=name==='palm';mesh.name='park · '+name
 if(name==='palm')cullRigidInstances(mesh)
 locations.forEach(([x,z],i)=>{
   const k=size*(.82+rng()*.36)
   m.makeRotationY(tau*rng()).scale(s.set(k,k*(.81+.39*rng()),k)).setPosition(x,0,z)
   c.setScalar(.64+.51*rng())
   // Keep the random sequence for unrelated plants stable across this edit.
   if(skip?.has(locations[i]))return
   mesh.setMatrixAt(instanceData.length,m);mesh.setColorAt(instanceData.length,c)
   instanceData.push({model:m.clone(),colour:c.clone(),x,z})
 })
 mesh.count=instanceData.length
 parent.add(mesh)
 let px=Infinity,pz=Infinity
 const radius=name==='palm'?437:98
 return (x:number,z:number)=>{
   if(Math.abs(x-px)+Math.abs(z-pz)<2.4)return
   px=x;pz=z
   mesh.count=0
   for(const t of instanceData){
     if((x-t.x)**2+(z-t.z)**2>radius*radius)continue
     mesh.setMatrixAt(mesh.count,t.model);mesh.setColorAt(mesh.count++,t.colour)
   }
   mesh.visible=mesh.count>0;mesh.instanceMatrix.needsUpdate=true
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
   mesh.boundingSphere=null
   captureInstances(mesh)
 }
}

export function greenery(parent:Group,colliders:Obstacle[]){
 const rng=random(168581),sites:Tree[]=[],palms:Point[]=[],ground:Point[]=[]
 // Paired shade trees overhang the axial walk. The east and west footpaths and diagonal spurs stay clear.
 for(let j=0;j<=31;j++)for(const side of [-1,1]){
  const z=-134+j*6.97+rng(),x=-186.2+.0034*z+side*(4.23+.95*rng())
  if(space(x,z,.58))sites.push({x,z,size:1.26+.64*rng(),phase:tau*rng(),tint:rng()})
 }
 // Mature trees close the view above the north landing while the bridge itself stays clear.
 for(const p of [[-191.53,83.9],[-180.38,85.45],[-191.74,77.84],[-178.7,77.1],[-174.15,97.94],
  [-174.06,107.7],[-173.4,114.1],[-169.54,129.18],[-198.56,120],[-201.3,91.4]]){
   const [x,z]=p
   if(space(x,z,.47)&&!sites.some(t=>Math.hypot(t.x-x,t.z-z)<3.17))sites.push({x,z,size:1.42+.41*rng(),phase:rng()*tau,tint:rng()})
 }
 for(let z=-137;z<144;z+=8.67)for(const row of [-212,-202,-197,-173,-162]){
   const x=row+(rng()-.5)*4.27,t=z+2.7*rng()
   if(!space(x,t,1.14)||sites.some(p=>Math.hypot(p.x-x,p.z-t)<5.53))continue
   sites.push({x,z:t,size:.89+rng()*.69,phase:rng()*tau,tint:rng()})
 }
 for(let j=0;j<6;j++)for(const side of [-1,1]){
   const p:Point=[-186.24+side*(13.7+j*.42),171+j*9.21]
   if(!space(...p,.32))continue
   palms.push(p);colliders.push({x:p[0],z:p[1],width:.43,depth:.43,yaw:0,height:6.22})
 }
 for(let i=0;i<510;i++){
   const z=rng()*284-143,x=-214+rng()*55
   if(!space(x,z,.43))continue
   ground.push([x,z])
 }
 for(const sign of [-1,1])for(let i=0;i<215;i++){
   const z=i*1.022-135+.28*rng(),x=-185.96+.0035*z+sign*(3.95+rng()*.805)
   if((i%17<3)||!space(x,z,.42)||[19.5,1.4,56.6,80,-127,-102,-62,-24].some(t=>Math.abs(t-z)<1.34))continue
   ground.push([x,z])
 }
 for(const [x,z] of lake){
   const a=(x+185.6),b=(z-115),r=Math.hypot(a,b)
   for(let j=0;j<3;j++){
     const q:Point=[x+a/r*(.71+j*.36)+rng()*.56,z+b/r*(.71+j*.57)+rng()*.39]
     if(q[1]<140&&space(...q,.23))ground.push(q)
   }
 }
 for(let i=0;i<16;i++){
   const a=i*2.4,p:Point=[-180.28+Math.cos(a)*1.36,114.3+Math.sin(a)*1.63]
   if(contains(...p,lake)&&awayFromDeck(...p,.72))ground.push(p)
 }
 for(const [x,z] of [[-193.7,110.72],[-191.71,125.4],[-177.27,124.86]]){
    for(let j=0;j<14;j++){
      const p:Point=[x+(rng()-.5)*2.54,z+(rng()-.5)*2.28]
      if(contains(...p,lake)&&awayFromDeck(...p,.71))ground.push(p)
    }
 }
 // Move only the trees touching the rerouted paths. Do this after
 // deterministic planting so unrelated tree colours and positions stay fixed.
 for(const t of sites){
   if(!besideDriveWalk(t.x,t.z,.45))continue
   let placed=false
   for(let n=1;n<=22&&!placed;n++)for(const shift of [0,-1,1,-2,2]){
     const x=t.x+Math.sign(-186-t.x)*n*.51,z=t.z+shift*.91
     if(!space(x,z,.74)||besideDriveWalk(x,z,.54))continue
     if(sites.some(q=>q!==t&&Math.hypot(x-q.x,z-q.z)<3.1))continue
     t.x=x;t.z=z;placed=true;break
   }
 }
 for(let i=ground.length-1;i>=0;i--){
   const [x,z]=ground[i]
   if(besideDriveWalk(x,z,.4))ground.splice(i,1)
 }
 // The transversal walk is not in plazaWays. Reserve it after the original
 // seeded planting pass so other districts keep their canopy and colours.
 for(let i=sites.length-1;i>=0;i--){
  const t=sites[i]
  if(t.x< -177.2||t.z< -37.5||t.z>51)continue
  if(t.z>29.9&&t.z<43.4){sites.splice(i,1);continue}
  if(t.x> -161.12)t.x=-162.63
 }
 const reserved=new Set(ground.filter(([x,z])=>Math.abs(z-36.4)<1.97||
  (x> -161.4&&z> -37.7&&z<50.2)||(x> -175.9&&z>29.2&&z<43.76)))
 for(const [x,z,size,phase] of [[-162.06,32.28,.59,.7],[-162.03,40.87,.62,2.9],
  [-170.61,31.62,1.68,1.77],[-171.34,42.12,1.45,4.12],[-173.61,39.62,.74,2.6]]){
  sites.push({x,z,size,phase,tint:.67})
 }
 const trees=grove(parent,colliders,sites)
 const palmTrees=plants(parent,'palm',palm(),palms,1.05,rng)
 const shrubs=plants(parent,'broadleaf',understory(),ground,1.041,rng,reserved)
 const gatePalm:Point=[-169.34,39.28]
 const nearPalm=plants(parent,'garden palm',palm(),[gatePalm],.503,random(506))
 palms.push(gatePalm)
 colliders.push({x:gatePalm[0],z:gatePalm[1],width:.265,depth:.265,yaw:0,height:3.14})
 return {sites,ground:ground.filter(p=>!reserved.has(p)),palms,update(x:number,z:number,night=0){
   trees(x,z,night);palmTrees(x,z);shrubs(x,z);nearPalm(x,z)
 }}
}
