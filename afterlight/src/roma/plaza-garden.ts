/** Planted entrance, Alameda Dr. Carlos d'Assumpção. Geometry and colour are
 * original studies. See design/alameda-connection.md for dates and rights. */
import {DoubleSide,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial} from 'three'
import {foliageMap} from '../city/street-trees.ts'
import {sprayMap} from '../city/leaf-sprays.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {brick} from './public-stone.ts'
import {groundUV} from './plaza-stone.ts'
import {path,streetLamp} from './plaza-walk.ts'
import {brickRuns} from './plaza-garden-ground.ts'

// Contoured crowns carry the silhouette at a distance. Folded clusters and
// pointed leaves are separately batched, so the canopy survives the LOD cut.
function hedge(body:Form,leaves:Form,rng:()=>number,x:number,z:number,w:number,d:number,
 base:number,height:number,colour:number){
 const along=w>d,run=Math.max(w,d),r=Math.min(w,d)*.5,n=Math.ceil(run/.415)
 const place=(a:number,b:number,h:number):V=>along?[x+a,h,z+b]:[x+b,h,z+a]
 const tints=[.49,.72,.91,1,.86,.71,.48]
 let prev:V[]=[]
 const fine=typeof document!=='undefined',deep=fine?.55:1
 for(let i=0;i<=n;i++){
  const a=run*(i/n-.5),t=i/n,edge=Math.min(1,(run>6?.69:.096)+Math.min(i,n-i)*.415)
  const wave=.927+.104*Math.sin(4.1*a)+.064*Math.sin(1.78*a+.6)
  const sway=r*(.134*Math.sin(a*2.36)+.102*Math.sin(a*.9+.46))
  const row:V[]=[]
  for(const [q,k] of [[-.55,.004],[-.937,.37],[-.94,.778],[-.45,.994],[.236,1],[.738,.879],[.97,.43],[.65,0]]){
   const variance=.918+rng()*.156
   row.push(place(a,sway+q*r*variance*edge,base+height*k*wave*variance*edge))
  }
  if(!i||i===n)for(let j=0;j<3;j++)body.quad(row[j],row[j+1],row[6-j],row[7-j],colour,deep*(.64+j*.063))
  if(i){
   for(let j=0;j<7;j++)body.quad(prev[j],row[j],row[j+1],prev[j+1],colour,deep*tints[j]*(.86+rng()*.275))
   const gain=.78+.24*Math.sin(t*run*1.246)
   // A broad bed needs as many sprays to the metre as a narrow one.
   for(let k=0,all=fine?Math.round(6*Math.max(1,r/.36)):6;k<all;k++){
    const j=1+Math.floor(rng()*5),p=row[j],q=prev[j+1],mix=rng()
    const xx=p[0]+(q[0]-p[0])*mix,zz=p[2]+(q[2]-p[2])*mix,h=p[1]+(q[1]-p[1])*mix
    const a=rng()*tau,l=.18+.143*rng(),u=l*Math.sin(a),v=l*Math.cos(a)
    for(const sign of [-1,1]){
     const leaf=gain*(1.17+rng()*.88),tip=h+.051+rng()*.135
     if(fine){
      // A square card standing off the crown, so that a whole spray fits on it.
      const s=r>.45?1.6:1.25,ox=xx+sign*u*.12,oz=zz+sign*v*.12,lean=.55
      leaves.quad([ox,h-.1,oz],[ox+sign*s*(.5*u*lean-.5*v),h+.06,oz+sign*s*(.5*v*lean+.5*u)],[ox+sign*s*u*lean,tip+.07,oz+sign*s*v*lean],[ox+sign*s*(.5*u*lean+.5*v),h+.06,oz+sign*s*(.5*v*lean-.5*u)],colour,leaf)
      continue
     }
     leaves.quad([xx,h-.112,zz],[xx+sign*(.41*u-.53*v),h+.041,zz+sign*(.41*v+.53*u)],
      [xx+sign*u,tip,zz+sign*v],[xx+sign*(.61*u+.536*v),h+.065,zz+sign*(.61*v-.536*u)],colour,leaf)
    }
   }
  }
  prev=row
 }
}

function kerb(box:Form,solids:Obstacle[],x:number,z:number,w:number,d:number,h:number){
 const high=h>.22
 box.casting(x,z,[[-.019,w,d,.125],[h-.064,w,d,.125],[h-.057,w-.022,d-.022,.119]],high?0x9f9a8e:0x77796d)
 box.casting(x,z,[[h-.057,w+.014,d+.014,.125],[h-.015,w+.014,d+.014,.125],[h,w-.014,d-.014,.12]],0xc3bfb0)
 box.block(x,h-.003,z,w-.208,.015,d-.205,0x4a3c2e)
 if(high){
  const count=Math.ceil(Math.max(w,d)/1.495)
  for(let i=1;i<count;i++){
   const q=i/count-.5
   if(w>d)box.block(x+q*w,h*.45,z,.013,h*.88,d+.004,0x736f66)
   else box.block(x,h*.45,z+q*d,w+.004,h*.88,.013,0x736f66)
  }
 }
 solids.push({x,z,width:w,depth:d,height:h,yaw:0})
}

function entrance(body:Form,leaves:Form,metal:Form,lens:Form,solids:Obstacle[]){
 const rng=random(1124745026)
 const bed=(x:number,z:number,w:number,d:number,base:number,h:number,c:number)=>
  hedge(body,leaves,rng,x,z,w,d,base,h,c)
 // The outer strip follows the three-lane road. Leave a broad mouth at
 // the crossing, then a narrower throat inside the taller stone returns.
 for(const [a,b] of [[-37.62,-11.8],[-11.77,11.8],[11.83,33.83],[38.97,56.49]]){
  const z=(a+b)/2,d=b-a,x=-155.66+z*.0045
  kerb(body,solids,x,z,.857,d,.129)
  bed(x,z,.758,d-.15,.127,.229,0x8b9a57)
 }
 for(const [a,b] of [[-37.17,-9.4],[-9.37,14.12],[14.15,34.96],[37.88,49.66]]){
  const z=(a+b)/2,d=b-a,x=a>36?-160.22:-159.997
  kerb(body,solids,x,z,1.39,d,.42)
  bed(x+.412,z,.427,d-.26,.416,.198,0x8d904e)
  bed(x-.135,z,.825,d-.28,.416,.46,0x3e621e)
 }
 for(const z of [34.45,38.39]){
  const high=z>36,sign=high?1:-1,x=high?-162.745:-162.627,w=high?3.64:3.83
  kerb(body,solids,x,z,w,1.026,.42)
  bed(x,z-sign*.259,w-.21,.34,.415,.178,0x8e9445)
  bed(x,z+sign*.11,w-.225,.541,.414,.346,0x674337)
 }
 // Mounded mixed beds at the inside corners, low enough to see the
 // diagonals. Plant rows step back in height and taper at both ends.
 for(const s of [-1,1]){
  const z=36.39+3.01*s
  bed(-172.8,z,4.137,.918,-.024,.27,0x879741)
  bed(-172.74,z+.735*s,4.56,1.23,-.021,.382,0x784355)
  bed(-172.77,z+1.74*s,4.91,1.51,-.014,.735,0x4c772b)
  bed(-171.44,z+2.84*s,4.16,.941,-.024,.593,0x51732e)
  bed(-163.1,36.4+s*6.13,2.74,.88,.017,.492,0x456223)
  bed(-163.72,36.4+s*7.06,1.91,.81,.02,.336,0x7d594b)
 }
 // Two dark green anti-parking posts, with a clear centre walk.
 for(const z of [35.57,37.19]){
  const x=-155.29
  metal.column(x,z,[[-.01,.088],[.055,.089],[.069,.072],[.738,.073],[.81,.081],[.842,.062]],0x1c4136,9)
  metal.column(x,z,[[.706,.074],[.738,.075]],0x6a9380,9)
  solids.push({x,z,width:.165,depth:.165,height:.849,yaw:0})
 }
 for(const [x,z] of [[-162.06,32.28],[-162.03,40.87]]){
  for(let j=0;j<3;j++){
   const a=j*tau/3+.12
   const at=(r:number,y:number):V=>[x+Math.cos(a)*r,y,z+Math.sin(a)*r]
   metal.pipe(at(.946,.012),at(.132,1.689),.032,.028,0x2b7e6d,6)
   metal.pipe(at(.952,0),at(.905,.176),.04,.035,0x21463f,6)
  }
  metal.column(x,z,[[1.533,.145],[1.631,.14]],0x295849,8)
  solids.push({x,z,width:1.51,depth:1.5,height:1.33,yaw:0})
 }
 for(const [x,z] of [[-163.81,30.89],[-161.18,44.82]]){
  streetLamp(metal,lens,x,z)
  solids.push({x,z,width:.238,depth:.238,height:4.15,yaw:0})
 }
 for(const [x,z] of [[-169.32,34.69],[-173.54,38.16],[-172.98,25.87],[-172.11,46.94]]){
  metal.column(x,z,[[-.014,.104],[.09,.103],[.116,.085],[.69,.082],[.726,.099]],0x263330,9)
  lens.column(x,z,[[.725,.085],[.856,.087]],0xffdfae,9)
  metal.column(x,z,[[.856,.106],[.919,.107],[.944,.058]],0x2b3535,9)
  solids.push({x,z,width:.204,depth:.21,height:.947,yaw:0})
 }
}

// Reuse the procedural street-tree stencil for small, overlapping clusters.
// The opaque core uses its luminance for mottling, keeping stone neutral.
/** Whole sprays in grey: each bed keeps its own colour. */
function greySprays(){
 const map=sprayMap(128),d=map.image.data as Uint8Array
 for(let i=0;i<d.length;i+=4)d[i]=d[i+1]=d[i+2]=Math.min(255,62+1.35*(.3*d[i]!+.6*d[i+1]!+.1*d[i+2]!))
 map.name='plaza:hedge-sprays';return map
}
function plantedMeshes(body:Form,sprays:Form){
 const fine=typeof document==='undefined'?undefined:greySprays()
 const map=foliageMap(),pixels=map.image.data as Uint8Array
 for(let i=0;i<pixels.length;i+=4){
  const value=pixels[i+3]?Math.min(255,84+pixels[i+1]):149
  pixels[i]=pixels[i+1]=pixels[i+2]=value
 }
 for(let j=0;j<12;j++)for(let i=0;i<12;i++)pixels.fill(255,(256*j+i)*4,(256*j+i)*4+3)
 const mesh=(form:Form,cutout:boolean)=>{
  const g=form.geometry(),p=g.attributes.position,c=g.attributes.color,uv=new Float32Array(p.count*2)
  const rng=random(518)
  for(let i=0;i<p.count;i++){
   if(cutout){
    if(i%4)continue
    const a=rng(),b=rng()
    // One spray to a card, never a random scrap of the sheet cut by the card's edge.
    if(fine){const u=a<.5?0:.5,v=b<.5?0:.5;uv.set([u+.25,v+.01,u+.49,v+.25,u+.25,v+.49,u+.01,v+.25],i*2);continue}
    uv.set([a,b,a+.16,b+.018,a+.195,b+.252,a-.036,b+.24],i*2)
   }else if(c.getY(i)>c.getX(i)*1.13||c.getZ(i)>c.getY(i)*1.24){
    uv[i*2]=p.getX(i)*.934+.53*p.getY(i)
    uv[i*2+1]=p.getZ(i)*.987-.82*p.getY(i)
   }else uv[i*2]=uv[i*2+1]=.021
  }
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  return new Mesh(g,new MeshStandardMaterial({map:cutout&&fine||map,vertexColors:true,side:DoubleSide,
   roughness:.91,alphaTest:cutout?.36:0,alphaToCoverage:cutout}))
 }
 return {base:mesh(body,false),leaves:mesh(sprays,true)}
}

export function eastGarden(parent:Group,metal:Form,lens:Form,solids:Obstacle[]){
 const body=new Form(),foliage=new Form(),clay=new Form()
 entrance(body,foliage,metal,lens,solids)
 for(const [i,line] of brickRuns.entries())path(clay,line,2.161,.0049+.00041*i,i===0?0xfce5d9:0xf9e9de)
 const material=brick()
 material.vertexColors=true
 const red=new Mesh(groundUV(clay.geometry()),material)
 const {base,leaves}=plantedMeshes(body,foliage)
 red.name='park · east garden brick';base.name='park · garden verge';leaves.name='park · garden leaves'
 for(const mesh of [base,leaves,red]){mesh.receiveShadow=true;parent.add(mesh)}
 return {red,update(x:number,z:number,wet:number){
  const d=Math.hypot(x+164,Math.max(0,Math.abs(z-10)-46))
  base.visible=d<258;leaves.visible=d<(leaves.visible?61:54)
  base.castShadow=d<68;material.roughness=.879-.49*wet
  base.material.roughness=.91-.24*wet;leaves.material.roughness=.89-.15*wet
 }}
}
