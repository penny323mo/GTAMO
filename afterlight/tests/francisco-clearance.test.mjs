import {after,test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Triangle,Vector3} from 'three'
import {createVehicle} from '../src/actors/vehicle.ts'
import {Motor} from '../src/sim/motor.ts'
import {createFrancisco} from '../src/roma/francisco-viaduct.ts'
import {gradedRoads,makeKernel,ribbonData,surface} from '../src/world/street.ts'
import {distance,mix} from '../src/world/types.ts'
import {refineAmaralApproach,refineMarineRoads} from '../src/world/marine-roads.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
city.roads=refineAmaralApproach(refineMarineRoads(city.roads))
const h=gradedRoads(city.roads),kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
const get=id=>city.roads.find(r=>r.id===id)
const turn=get(1125564093),west=get(183827690),east=get(183827699)
const models=[false,true].map(far=>createFrancisco(city.roads,city.paths,h,kernel,undefined,far))
const coach=createVehicle('bus'),motor=new Motor(null,'bus',0,0,0)
const box=new Box3().setFromObject(coach.root,true)
const w=Math.max(motor.width/2,-box.min.x,box.max.x),l=Math.max(motor.length/2,-box.min.z,box.max.z)
const roof=Math.max(motor.spec.roof,box.max.y)
after(()=>{
 for(const {mesh} of models){mesh.geometry.dispose();mesh.material.dispose()}
 coach.dispose()
})

const heading=(a,b)=>Math.atan2(b[0]-a[0],b[1]-a[1])
function sweeps(){
 const before=get(206824315),after=get(192182431)
 assert.equal(before.nodes.at(-1),turn.nodes[0])
 assert.equal(after.nodes[0],turn.nodes.at(-1))
 const path=[before.points.at(-2),...turn.points,after.points[1]]
 const rows=[]
 for(let i=1;i<path.length-1;i++){
   const a=path[i-1],b=path[i],c=path[i+1],from=heading(a,b),to=heading(b,c)
   // A straight translation is exactly the centred box extended half
   // the segment length at each end. Include the approach and run-out.
   if(i===1)rows.push([(a[0]+b[0])/2,(a[1]+b[1])/2,from,0,distance(a,b)/2])
   rows.push([(b[0]+c[0])/2,(b[1]+c[1])/2,to,0,distance(b,c)/2])
   // Each intermediate orientation lies within half a step of its
   // midpoint. Bound even the farthest corner's full chord in X and Z.
   const delta=Math.atan2(Math.sin(to-from),Math.cos(to-from))
   const n=Math.max(1,Math.ceil(Math.abs(delta)/.012))
   const pad=2*Math.hypot(w,l)*Math.sin(Math.abs(delta)/(4*n))
   for(let j=0;j<n;j++)rows.push([b[0],b[1],from+delta*(j+.5)/n,pad,0])
 }
 return rows
}
function contacts(mesh,top){
 const g=mesh.geometry,p=g.getAttribute('position'),triangles=[]
 const rows=sweeps(),area=new Box3()
 for(const [x,z,,pad,extra] of rows){
   const radius=Math.hypot(w+pad,l+pad+extra)
   area.expandByPoint(new Vector3(x-radius,box.min.y,z-radius))
   area.expandByPoint(new Vector3(x+radius,top,z+radius))
 }
 for(let i=0;i<g.index.count;i+=3){
   const v=[0,1,2].map(k=>new Vector3().fromBufferAttribute(p,g.index.getX(i+k)))
   const t=new Triangle(...v)
   if(area.intersectsTriangle(t))triangles.push(t)
 }
 const body=new Box3(),t=new Triangle(),hits=[]
 for(const [x,z,yaw,pad,extra] of rows){
   const c=Math.cos(yaw),s=Math.sin(yaw)
   const local=(a,b)=>b.set((a.x-x)*c-(a.z-z)*s,a.y,(a.x-x)*s+(a.z-z)*c)
   body.min.set(-w-pad,box.min.y,-l-pad-extra)
   body.max.set(w+pad,top,l+pad+extra)
   for(const tri of triangles){
     local(tri.a,t.a);local(tri.b,t.b);local(tri.c,t.c)
     if(body.intersectsTriangle(t)){hits.push({x,z,yaw});break}
   }
 }
 return {count:rows.length,hits}
}

test('the 38-node lower turn stays at grade and both axle supports stay level',()=>{
 assert.deepEqual([turn.nodes.length,turn.layer,turn.bridge,turn.tunnel,turn.oneway],[38,0,false,false,true])
 assert.ok(box.max.y>3&&box.max.y<=3.09&&w>1.4&&l>4.62)
 assert.equal(roof,3.09)
 for(const [i,[x,z]] of turn.points.entries()){
   assert.equal(h.get(turn.nodes[i]),0)
   assert.equal(surface(city,h,x,z,0).y,0)
   const a=turn.points[Math.max(0,i-1)],b=turn.points[Math.min(37,i+1)]
   motor.x=x;motor.z=z
   const support=motor.support({district:city,altitude:h},heading(a,b))
   assert.equal(support?.y,0)
   assert.equal(support.grade,0)
 }
})
for(const {mesh} of models)test(mesh.name+' clears the full bus including mirrors, overhang, bends and 30 mm roof allowance',t=>{
 const {count,hits}=contacts(mesh,roof+.03)
 t.diagnostic(JSON.stringify({count,hits:hits.length,first:hits[0],last:hits.at(-1),w,l,roof}))
 assert.ok(count>250)
 assert.equal(hits.length,0,'bridge penetrates the swept coach envelope')
 // A taller gauge must hit a real soffit, even without near-only detail.
 assert.ok(contacts(mesh,3.8).hits.length>0)
})

const up=(mesh,x,z)=>new Raycaster(new Vector3(x,.25,z),new Vector3(0,1,0),0,8)
 .intersectObject(mesh,false).map(q=>q.point.y)
test('both approaches keep the same upper grades and a continuous slab on their bearings',()=>{
 for(const [r,i,lo,hi,depth] of [[west,0,62,85,.73],[east,east.points.length-2,60,83,.61]]){
   const a=r.points[i],b=r.points[i+1],len=distance(a,b)
   const low=r===west?a:b,high=r===west?b:a
   for(let j=lo*4;j<=hi*4;j++){
     const s=j/4,x=mix(low[0],high[0],s/len),z=mix(low[1],high[1],s/len),grade=5.2*s/len
     assert.ok(Math.abs(surface(city,h,x,z,grade).y-grade)<.0001)
     // Arrow paint and centre stripes are above the asphalt. Exclude
     // these from the structural depth measurement.
     const depths=models.map(({mesh})=>grade-up(mesh,x,z).filter(y=>y<grade).at(-1))
     for(const v of depths){
       assert.ok(v>.30&&v<=depth+.001,'slab depth '+v+' at '+r.id+' '+s)
     }
     assert.ok(Math.abs(depths[0]-depths[1])<.001)
     if(s<64||s>81){
       // The miter skews the lower face diagonals by several mm at
       // centre. Check exact section depth along the straight shoulder.
       const strip=ribbonData(kernel,r,h,-r.width/2,r.width/2),j=i*7
       const t=r===west?s/len:1-s/len
       const component=k=>mix(mix(strip[j+k],strip[j+3+k],.6301/r.width),
         mix(strip[j+7+k],strip[j+10+k],.6301/r.width),t)
       for(const {mesh} of models){
         const y=up(mesh,component(0),component(2))
         assert.ok(y.some(v=>Math.abs(component(1)-v-depth)<.001),'shoulder at '+s)
       }
     }
   }
 }
 const piers=models[0].obstacles.filter(p=>p.x> -667&&p.x< -644&&p.z> -460&&p.z< -450)
 assert.equal(piers.length,2)
 for(const p of piers){
   const station=p.x< -655?84:63
   const grade=5.2*station/distance(west.points[0],west.points[1])
   assert.ok(Math.abs(surface(city,h,p.x,p.z,p.height+.51).y-grade)<.003)
   assert.ok(Math.abs(p.height+.51-grade)<.001)
   for(const {mesh} of models){
     // Vertical casts through the hollow visual shaft still hit the slab.
     const y=up(mesh,p.x,p.z).filter(v=>v<grade).at(-1)
     assert.ok(y<p.height&&y>p.height-.25,'detached bearing at '+p.x)
   }
 }
})
