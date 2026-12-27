import {DoubleSide,Group,Mesh,MeshStandardMaterial,type Vector3} from 'three'
import type {Scenery} from '../world/district.ts'
import type {Obstacle} from '../sim/physics.ts'
import {Form,random,type V} from './furnish-form.ts'
import {approachPalms} from './amaral-approach-palms.ts'
import {coatGarden} from './median-leaves.ts'
import {groundRange} from './ground-range.ts'
import {frames} from './straits-frames.ts'
import type {Approach} from './amaral-approach.ts'

// Each clipping run has softly irregular shoulders and a denser lower skirt.
// Break the sweep at missing samples so it never spans a real path or curb.
function shrubbery({beds}:Approach){
 const f=new Form(),rng=random(27238)
 const colours=[0x638838,0x759640,0x537737,0x789852,0x4d762f]
 const profile=[[-.71,0],[-.96,.48],[-.78,.86],[-.3,.98],[.3,.98],[.79,.85],[.97,.45],[.71,0]]
 for(let i=0;i<beds.length;){
  const start=i
  while(i+1<beds.length&&beds[i+1].run===beds[start].run&&Math.hypot(beds[i+1].x-beds[i].x,beds[i+1].z-beds[i].z)<1.54)i++
  const end=i++,ink=colours[Math.floor(rng()*colours.length)]
  let last:number[]=[]
  for(let j=start;j<=end;j++){
   const bed=beds[j],{x,z,radius:r}=bed
   const a=beds[Math.max(start,j-1)],b=beds[Math.min(j+1,end)]
   const angle=Math.atan2(b.z-a.z,b.x-a.x),u=Math.cos(angle),v=Math.sin(angle)
   const h=a.height*.25+bed.height*.5+b.height*.25
   const point=(d:number,w:number,y:number):V=>[x+r*(u*d+v*w),y,z+r*(v*d-u*w)]
   const slice=(d:number,breadth:number,rise:number)=>{
    const ring=profile.map(([w,k])=>f.vertex(point(d,w*breadth,k===0?-.017:k*h*rise*(.97+.055*rng())),ink,
     (.57+.8*k)*(.89+.225*rng())))
    if(last.length)for(let q=0;q<ring.length-1;q++){
     f.tri(last[q],ring[q],ring[q+1]);f.tri(last[q],ring[q+1],last[q+1])
    }
    if(d)for(let q=1;q<ring.length-1;q++)f.tri(ring[0],ring[q],ring[q+1])
    last=ring
   }
   if(j===start)slice(-.72,.52,.67)
   slice(0,1,1)
   if(j===end)slice(.72,.52,.67)
   // Sparse clusters of folded bracts, kept below the road sight line.
   // Colours are illustrative and do not assert completion of the IAM works.
   if((j+bed.run)%6===0){
    const tint=bed.run%3===0?0xe54931:0xffab22
    for(let k=0;k<4;k++){
     const shift=(k-1.5)*.27,side=.22*Math.sin(k*2.38),length=h*(1.13+.07*Math.cos(k))
     const base=point(shift,side,h*.89)
     for(const sign of [-1,1]){
      f.quad(base,point(shift+.076*sign,side+.062,h*1.04),
       point(shift+.159*sign,side-.14,length),point(shift+.024*sign,side-.082,h*1.051),tint,1.61)
     }
    }
   }
   if(rng()>.53)continue
   const side=rng()>.5?1:-1
   for(let k=0;k<7;k++){
    const a=k*2.39996+angle,c=Math.cos(a),s=Math.sin(a)
    const leaf=(l:number,w:number,y:number)=>point(l*c+w*s,side*.24+l*s-w*c,h*y)
    const colour=k%3?0x99af4c:0x647f27
    const tip=leaf(.57,0,.96+.2*rng()),mid=leaf(.29,0,1.17),bud=leaf(0,0,.88)
    f.quad(bud,leaf(.31,-.107,1.04),tip,mid,colour,1.52)
    f.quad(bud,mid,tip,leaf(.31,.107,1.04),colour,1.15)
   }
  }
 }
 return f
}

// Add the white vertical infill seen on the existing bridge only. The deck
// owns both horizontal handrails and the posts. Do not fence the junction or
// continue beyond the road-to-footpath transitions at node 8527090224.
function railing(data:Scenery){
 const f=new Form()
 const bridge=data.roads.find(r=>r.id===22988070),landing=data.roads.find(r=>r.id===1463993665)
 if(!bridge?.bridge||bridge.width!==6.8||bridge.nodes.at(-1)!==8527090224||
    bridge.points.at(-1)?.[0]!==-930.64||bridge.points.at(-1)?.[1]!==-72.62||
    !landing||landing.nodes[0]!==8527090224||landing.width!==6.8||
    bridge.nodes.some(n=>!Number.isFinite(data.altitude.get(n))))return f
 const run=frames('carvalho',[bridge],data.altitude)
 for(const side of [-1,1]){
  const edge=4.47*side
  for(let i=0;i<24;i++){
   const z=run.start+i*2.5,a=run.at(z),b=run.at(z+2.5)
   // Independent base channel and frost-white cap on the existing tube.
   f.pipe(a.p(edge,.283),b.p(edge,.283),.042,.042,0xdedfdc,5,false)
   f.pipe(a.p(edge,1.322),b.p(edge,1.322),.027,.027,0xe9e9e3,5,false)
   for(let j=0;j<14;j++){
    const s=run.at(z+2.5*(j+.5)/14)
    f.pipe(s.p(edge,.277),s.p(edge,1.267),.0185,.0185,0xe1e5e0,5,false)
   }
   if(i===0){
    f.pipe(a.p(edge,.154),a.p(edge,1.31),.077,.067,0xe1e3df,8)
    f.pipe(a.p(edge,.157),a.p(edge,.261),.099,.093,0x98a19e,8)
   }
  }
 }
 return f
}

export function addApproach(root:Group,data:Scenery,layout:Approach,colliders:Obstacle[]){
 // Use separate instance data and seed so adding palms in this district
 // cannot shift the random rotations or colour of other promenades.
 const fronds=approachPalms(root,layout.palms)
 for(const [x,z] of layout.palms)colliders.push({x,z,width:.38,depth:.38,yaw:0,height:5.7})
 const parts:{update:(v:Vector3,wet:number)=>void}[]=[]
 function batch(f:Form,green:boolean){
  if(f.empty)return
  const mat=new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:green?.86:.52,metalness:green?0:.29})
  const mesh=new Mesh(f.geometry(),mat)
  if(green)coatGarden(mesh.geometry,mat)
  mesh.name=green?'亞馬喇 · 綠化帶':'嘉樂庇 · 澳門端欄杆'
  mesh.receiveShadow=true
  root.add(mesh)
  const range=green?groundRange(205,273,mesh):groundRange(116,165,mesh)
  parts.push({update(v,wet){
   const d=green?Math.hypot(v.x+901,v.z+156):Math.hypot(v.x+936,v.z+43)
   const active=range(d)
   mesh.castShadow=active&&d<(green?66:51)
   mat.roughness=green?.86-.27*wet:.52-.31*wet
  }})
 }
 batch(shrubbery(layout),true)
 batch(railing(data),false)
 return (eye:Vector3,wet:number)=>{
  fronds?.(eye.x,eye.z)
  for(const p of parts)p.update(eye,wet)
 }
}
