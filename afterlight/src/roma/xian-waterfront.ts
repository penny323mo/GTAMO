import {DoubleSide,Group,Mesh,MeshStandardMaterial} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import type {Tree} from './plaza-green.ts'
import {Form,random,tau,type V} from './furnish-form.ts'
import {groundUV} from './plaza-stone.ts'
import {herringbone,insetAggregate} from './xian-waterfront-materials.ts'
import {eastRim,firstRow,lastRow,tileEdge,tileHeight,westRim,xianKerb} from './xian-waterfront-profile.ts'

// Four grates are already supplied by Avenue. Retain those trees, stagger
// the remaining street row and keep the two pool crossings free of trunks.
const grates=[[142.33,-17.48],[142.44,7.77],[142.52,28.77],[142.61,49.77]]
const pits=[
 [143,-11.75],[143.31,17.62],[143.39,39.16],[143.45,59.35],[143.55,81.16],
 [149.13,-21.35],[149.28,-10.5],[149.12,5.66],[149.29,15.02],[149.2,25.22],
 [149.47,35.64],[149.26,46.71],[149.4,58.06],[149.48,68.27],[149.43,81.84]
]
const cast=0x293432
function paving(f:Form){
 const sites=[...grates,...pits],cols=17
 const row=(z:number)=>{
   const a=xianKerb(z),b=tileEdge(z)
   return Array.from({length:cols+1},(_,j)=>{
     const x=a+(b-a)*j/cols
     // Baked contact under trunks stays visible on devices without shadow maps.
     let gain=.99+.046*Math.sin(z*.31+x*.79)
     for(const [u,v] of sites){
       const r=(u-x)**2+(v-z)**2
       if(r<32)gain*=1-.24*Math.exp(-r/9)-.55*Math.exp(-r/.83)
     }
     return f.vertex([x,tileHeight(x,z),z],0xffffff,gain)
   })
 }
 let prev=row(firstRow)
 for(let z=firstRow+.5;z<=lastRow;z+=.5){
   const next=row(z)
   for(let j=1;j<=cols;j++){
     f.tri(prev[j-1],next[j-1],next[j]);f.tri(prev[j-1],next[j],prev[j])
   }
   prev=next
 }
 // Northern landing, before the limestone wave starts.
 f.quad([tileEdge(firstRow),.014,firstRow],[tileEdge(2.2),.014,2.2],
   [westRim(2.2),.014,2.2],[westRim(firstRow),.014,firstRow],0xe0d6bc)
}
function garden(f:Form,trees:Tree[]){
 const rng=random(297728952)
 for(const [x,z] of pits){
   trees.push({x,z,size:1.12+rng()*.25,tint:.17+.63*rng(),phase:tau*rng()})
   const y=tileHeight(x,z)
   f.block(x,y+.002,z,1.44,.017,1.54,0x4c4334)
   for(const sign of [-1,1]){
     f.block(x+sign*.706,y+.017,z,.079,.049,1.59,0x8e8270)
     f.block(x,y+.017,z+sign*.757,1.335,.049,.078,0x988c7b)
   }
   // Exposed root flare, with no plant pot or tree inside the basin.
   for(let j=0;j<6;j++){
     const a=(j+rng()*.53)*tau/6,d=.41+rng()*.25
     f.pipe([x,y+.19,z],[x+Math.cos(a)*d,y+.009,z+Math.sin(a)*d],.092,.016,0x5a4432,5,false)
   }
 }
}
function chain(f:Form,colliders:Obstacle[],start:number,end:number){
 const x=(z:number)=>xianKerb(z)+.416
 const n=Math.ceil((end-start)/2.1),gap=(end-start)/n
 const midway=(start+end)*.5
 colliders.push({x:x(midway),z:midway,width:.145,depth:end-start+.12,height:.71,yaw:Math.atan(.0042)})
 for(let j=0;j<=n;j++){
   const z=start+j*gap,y=tileHeight(x(z),z)
   f.column(x(z),z,[[y,.091],[y+.076,.09],[y+.132,.063],[y+.514,.032],
     [y+.563,.066],[y+.621,.05],[y+.64,.015]],cast,7)
   if(j===n)continue
   const curve:V[]=[]
   for(let k=0;k<=7;k++){
     const t=k/7,v=z+t*gap
     curve.push([x(v),tileHeight(x(v),v)+.558-.65*t*(1-t),v])
   }
   f.line(curve,.012,0x303330,4)
 }
}
function doubleLantern(f:Form,glass:Form,colliders:Obstacle[],z:number){
 const x=xianKerb(z)+1.04
 f.column(x,z,[[.038,.149],[.145,.148],[.25,.103],[.701,.085],[.772,.058],[3.4,.049],[3.52,.083],[3.65,.015]],cast,8)
 colliders.push({x,z,width:.25,height:3.56,depth:.25,yaw:0})
 for(const sign of [-1,1]){
   const u=x+sign*.58
   f.line([[x,2.86,z],[x+sign*.23,3.014,z],[u,3.12,z],[u,3.24,z]],.034,cast)
   f.pipe([x,3.28,z],[u,3.2,z],.021,.02,cast,6,false)
   f.column(u,z,[[3.22,.054],[3.31,.139],[3.354,.143]],cast,6)
   glass.column(u,z,[[3.343,.138],[3.686,.201]],0xf7e2c1,6)
   f.column(u,z,[[3.68,.23],[3.735,.229],[3.845,.055],[3.94,.014]],cast,6)
   for(let j=0;j<6;j++){
     const a=j*tau/6,col=Math.cos(a),row=Math.sin(a)
     f.pipe([u+col*.14,3.33,z+row*.14],[u+col*.203,3.689,z+row*.203],.012,.011,cast,4,false)
   }
 }
}
// A short dark inset around the junction. It does not add a parallel lane
// or assert permanent parking rights or an engineered driveway boundary.
function inset(f:Form,fixtures:Form){
 // Radiused returns join the road with two short, unobstructed mouths.
 const at=(x:number,z:number):V=>[x+xianKerb(z),tileHeight(x+xianKerb(z),z)+.005,z]
 const edges=[1.69,2.1,2.61,3.22,3.76,4.25,4.69]
 const strips=[.92,.77,.94,.96,.82,.92]
 const strip=(a:V[],b:V[])=>{
   for(let i=0;i<edges.length-1;i++)f.quad(a[i],b[i],b[i+1],a[i+1],0xffffff,strips[i])
   for(const i of [0,a.length-1])fixtures.pipe(a[i],b[i],.034,.034,0xbeb5a2,5,false)
 }
 const bend=(sign:number,j:number)=>{
   const theta=j*Math.PI/24
   const centre=sign<0?-4:1.47
   return edges.map(r=>at(j===13?0:.62+r*Math.cos(theta),centre+sign*r*Math.sin(Math.min(theta,Math.PI/2))))
 }
 strip(bend(-1,0),bend(1,0))
 for(const sign of [-1,1])for(let j=0;j<=12;j++)strip(bend(sign,j),bend(sign,j+1))
}
function eastBank(f:Form){
 const bands=[0,.32,.395,.54,1.67,1.78,1.86,2.46]
 const colors=[0xaea090,0x51483e,0xdfcba6,0xe7dbc8,0xae8f76,0x575048,0xf2e4cb]
 const line=(z:number,d:number):V=>[Math.min(eastRim(z)+d,161.03+.0033*z),.015,z]
 for(let i=0;i<colors.length;i++){
   const a=bands[i],b=bands[i+1]
   f.quad(line(8.33,a),line(77.15,a),line(77.15,b),line(8.33,b),colors[i])
 }
}
// Contact lighting follows the actual crossfall and stops at the kerb.
// Six lantern pairs share one additive draw with the underwater LEDs.
function warmSpill(f:Form,z:number){
 const n=10,m=14
 for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const depth=(j/m-.5)*8.6,row=z+depth,dx=5.2*i/n,x=xianKerb(row)+dx
   const r=((dx-1.32)**2+depth*depth)/15
   const strength=Math.max(0,1-r)**2*Math.min(1,dx*2.2)
   const v=f.vertex([x,tileHeight(x,row)+.012,row],0xffac51,strength)
   if(i&&j){f.tri(v-n-2,v-1,v);f.tri(v-n-2,v,v-n-1)}
 }
}
export function addXianWalk(root:Group,fixtures:Form,spill:Form,colliders:Obstacle[],trees:Tree[],limestone:MeshStandardMaterial){
 const ground=new Form(),lights=new Form(),apron=new Form(),asphalt=new Form()
 paving(ground)
 garden(fixtures,trees)
 inset(asphalt,fixtures)
 for(const [a,b] of [[-24.54,-10.21],[7.1,63.27],[68.35,71.45],[75.72,87.69]])
   chain(fixtures,colliders,a,b)
 for(const z of [-21.65,1.04,21.36,43.54,62.04,85.23]){
   doubleLantern(fixtures,lights,colliders,z)
   warmSpill(spill,z)
 }
 eastBank(apron)
 const shore=new Mesh(groundUV(apron.geometry()),limestone)
 const bay=new Mesh(groundUV(asphalt.geometry()),insetAggregate())
 const tiles=new Mesh(groundUV(ground.geometry()),herringbone())
 const lamps=new Mesh(lights.geometry(),new MeshStandardMaterial({
   emissive:0xffcc7b,roughness:.4,vertexColors:true,side:DoubleSide
 }))
 shore.receiveShadow=bay.receiveShadow=tiles.receiveShadow=true
 bay.name='冼星海 · inset';shore.name='冼星海 · museum bank'
 lamps.name='冼星海 · double lanterns';tiles.name='冼星海 · herringbone'
 root.add(tiles,lamps,bay,shore)
 return (near:boolean,wet:number,night:number)=>{
   shore.visible=bay.visible=tiles.visible=lamps.visible=near
   bay.material.roughness=.86-.46*wet
   tiles.material.roughness=.86-.51*wet
   lamps.material.emissiveIntensity=.04+2.34*night
 }
}
