import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {Envelope,normalize} from '../src/city/footprint.ts'
import {napePreload} from '../src/world/district.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {addBowl,createLakePavilions,lakeShell} from '../src/roma/lake-pavilions.ts'

const data=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(data),gradedRoads(data.roads))
const [shed,bowl]=[640261101,960062015].map(id=>scenery.buildings.find(b=>b.id===id))
const x=-1707.23,z=288.69
const edge=new Vector3(-1393,1.6,357)
const amph=new Vector3(-1725.83,1.67,291.47)
const down=(x,z)=>new Raycaster(new Vector3(x,40,z),new Vector3(0,-1,0),0,45)
const fixture=t=>{
 const group=createLakePavilions(scenery.buildings)
 t.after(()=>group.dispose())
 group.update(edge,0,0);group.updateMatrixWorld(true)
 assert.equal(group.facades.size,2)
 return group
}
const bounds=m=>new Box3().setFromObject(m)
const meshes=o=>{
 const a=[]
 o.traverseVisible(m=>{if(m.isMesh)a.push(m)})
 return a
}

test('retain distinct surveyed parcels and reject reordered, renamed, conflicting or absent geometry',()=>{
 assert.equal(lakeShell(shed),'shed')
 assert.equal(lakeShell(bowl),'bowl')
 const before=JSON.stringify([shed,bowl])
 for(const b of [shed,bowl]){
   const duplicates=createLakePavilions([b,b])
   try{assert.deepEqual([...duplicates.facades],[b.id])}finally{duplicates.dispose()}
   const ring=structuredClone(b.points)
   ring[1][0]+=.01
   for(const attrs of [{points:ring},{points:b.points.slice().reverse()},{base:3},{levels:2},{height:13},
     {heightSource:'height'},{zh:'酒店'},{pt:'Hotel'},{kind:'office'},{id:192180013}]){
     const wrong={...b,...attrs}
     assert.equal(lakeShell(wrong),undefined)
     const rows=attrs.id?[wrong]:[wrong,b]
     const f=createLakePavilions(rows)
     try{assert.equal(f.facades.size,0);assert.equal(meshes(f).length,0)}finally{f.dispose()}
   }
 }
 assert.equal(JSON.stringify([shed,bowl]),before)
})
test('the same circular stage survives the local and distant envelope handoff above both underpasses',()=>{
 const heights=[]
 for(const ring of [bowl.points,normalize(bowl).points]){
   const shell=new Envelope()
   addBowl(shell,ring)
   const m=shell.mesh()
   try{
     const hit=down(x,z).intersectObject(m)[0]
     assert.ok(hit&&hit.point.y>2&&hit.point.y<3.1)
     heights.push(hit.point.y)
     assert.ok(!down(x+5,z).intersectObject(m).length,'not a flat roof over the seats')
     assert.ok(m.geometry.index.count<760)
   }finally{m.geometry.dispose();m.material.dispose()}
 }
 assert.ok(Math.abs(heights[0]-heights[1])<1e-6)
})
test('blue longitudinal gable has real sheet depth, open clerestory, a closed lower perimeter and trusses',t=>{
 const g=fixture(t),s=g.getObjectByName('觀光塔街 · 藍頂車棚')
 assert.ok(s)
 const b=bounds(s),H=b.max.y
 assert.ok(H>7.7&&H<10&&b.min.y<.1)
 const roof=s.getObjectByName('車棚 · folded roof')
 const open=s.getObjectByName('車棚 · base and trusses')
 assert.ok(roof?.isMesh&&open?.isMesh)
 const color=roof.geometry.attributes.color
 let blue=0
 for(let i=0;i<color.count;i++)if(color.getZ(i)>color.getX(i)*2)blue++
 assert.ok(blue>.6*color.count)
 const [a,d,e,h]=shed.points,at=(u,v)=>{
   const side=i=>(1-v)*((1-u)*a[i]+u*h[i])+v*((1-u)*d[i]+u*e[i])
   return [side(0),side(1)]
 }
 for(const u of [.07,.27,.48,.68,.93]){
   const y=v=>down(...at(u,v)).intersectObject(roof,false).map(hit=>hit.point.y)
   const center=y(.49)
   assert.ok(center.length>=2&&center[0]-center.at(-1)>.09,'thin roof')
   for(const v of [.035,.965])assert.ok(center[0]-y(v)[0]>1.35)
 }
 let high=0,low=0
 for(let i=0;i<80;i++){
   const u=(i+.4)/80,[x0,z0]=at(u,-.15),[x1,z1]=at(u,.1)
   const dir=new Vector3(x1-x0,0,z1-z0).normalize()
   const hit=y=>new Raycaster(new Vector3(x0,y,z0),dir,0,5).intersectObjects(meshes(s)).length>0
   if(hit(4.75))high++
   if(hit(1.45))low++
 }
 assert.ok(high<28&&low===80,'expected an open belt above the panels '+[high,low])
})
test('Sai Van white bowl has a raised back, an open fan of seats, concrete fins and low plaza approach',t=>{
 const g=fixture(t)
 g.update(amph,.1,0);g.updateMatrixWorld(true)
 const o=g.getObjectByName('西灣湖廣場 · 白碗')
 assert.ok(o)
 const main=o.getObjectByName('白碗 · outer shell'),seats=o.getObjectByName('白碗 · seating')
 assert.ok(main?.isMesh&&seats?.isMesh)
 const b=bounds(main),w=b.getSize(new Vector3())
 assert.ok(w.x>=18&&w.z>=18&&b.max.y<8&&b.max.y>5.5)
 const top=main.geometry.attributes.position
 let front=0,back=0
 for(let i=0;i<top.count;i++){
   if(top.getX(i)<x-6)front=Math.max(front,top.getY(i))
   if(top.getX(i)>x+6)back=Math.max(back,top.getY(i))
 }
 assert.ok(back-front>1.4&&front>2)
 assert.ok(!down(x,z).intersectObjects(meshes(o)).length,'resident detail cannot duplicate the stage')
 const steps=new Set()
 for(let i=0;i<55;i++){
   const radius=3+i*.1,hit=down(x+radius,z-radius*.12).intersectObject(seats,false)[0]
   if(hit)steps.add(hit.point.y.toFixed(2))
 }
 assert.ok(steps.size>=6,'step levels '+[...steps])
 const p=seats.geometry.attributes.position
 for(let i=0;i<p.count;i++)assert.ok(contains(p.getX(i),p.getZ(i),bowl.points))
})
test('structural silhouettes stay inside both parcels, including beside the private lanes and footways',t=>{
 const g=fixture(t)
 const near=[495057833,712473860,712473863,712473868,816508173,544692477,709204029,709204025]
 const list=[...data.paths,...data.roads].filter(r=>near.includes(r.id))
 assert.equal(list.length,8)
 const faces=[]
 for(const [name,source] of [['觀光塔街 · 藍頂車棚',shed],['西灣湖廣場 · 白碗',bowl]]){
   g.getObjectByName(name).traverse(m=>{
     if(!m.isMesh)return
     const p=m.geometry.attributes.position
     for(let i=0;i<p.count;i++){
       const x=p.getX(i),z=p.getZ(i)
       if(!contains(x,z,source.points))assert.fail(m.name+' exceeds '+source.id+' at '+[x,z])
     }
   })
   for(let j=0;j<source.points.length;j++)faces.push([source.points[j],source.points[(j+1)%source.points.length]])
 }
 let n=0,min=Infinity
 for(const r of list)for(let i=1;i<r.points.length;i++){
   const [x,z]=r.points[i-1],[u,v]=r.points[i]
   const count=Math.ceil(Math.hypot(x-u,z-v)/.11)
   for(let j=0;j<=count;j++){
     const xx=x+(u-x)*j/count,zz=z+(v-z)*j/count
     for(const [[ax,az],[bx,bz]] of faces){
       const dx=bx-ax,dz=bz-az
       const scale=Math.min(1,Math.max(0,((xx-ax)*dx+(zz-az)*dz)/(dx*dx+dz*dz)))
       const gap=Math.hypot(xx-ax-dx*scale,zz-az-dz*scale)-r.width/2
       min=Math.min(gap,min);assert.ok(gap>2.4)
     }
     n++
   }
 }
 assert.ok(n>3000)
 console.log('Pavilion road clearance', {n,min})
})
test('day and rain, approach and return reuse bounded buffers and free each resource once',t=>{
 const g=fixture(t),resources=new Map()
 const roof=g.getObjectByName('車棚 · folded roof').material,rough=roof.roughness
 const stone=g.getObjectByName('白碗 · outer shell').material,env=stone.envMapIntensity
 g.traverse(m=>{
   if(!m.isMesh)return
   for(const r of [m.geometry,m.material])if(!resources.has(r)){
     resources.set(r,0)
     r.addEventListener('dispose',()=>resources.set(r,resources.get(r)+1))
   }
   const {attributes:{position:pos},index}=m.geometry
   const a=new Vector3(),b=new Vector3(),c=new Vector3()
   for(let i=0;i<index.count;i+=3){
     a.fromBufferAttribute(pos,index.getX(i))
     b.fromBufferAttribute(pos,index.getX(i+1));c.fromBufferAttribute(pos,index.getX(i+2))
     if(!(b.sub(a).cross(c.sub(a)).length()>1e-8))assert.fail('degenerate face '+m.name+' '+i)
   }
 })
 for(const [p,max,budget] of [[edge,9,33000],[amph,9,33000],[new Vector3(-1600,3,314),9,33000],
   [new Vector3(-1189.29,1.24,356.69),4,5700],[edge,9,33000]]){
   g.update(p,.96,.89);g.updateMatrixWorld(true)
   assert.ok(roof.roughness<rough-.16&&stone.envMapIntensity<env-.2)
   const items=meshes(g)
   const tris=items.reduce((n,m)=>n+m.geometry.index.count/3,0)
   console.log('Pavilion batches',{meshes:items.length,tris})
   assert.ok(items.length>=4&&items.length<=max&&tris<=budget)
   for(const m of items)assert.ok(resources.has(m.geometry)&&resources.has(m.material))
 }
 g.dispose();g.dispose()
 assert.ok([...resources.values()].every(count=>count===1))
})

test('kit2b tower and lake projections keep both sites, with a lower skyline at each plotted footprint',t=>{
 const g=fixture(t)
 const views=[
   [[-1254.20053,1.04929,307.5428],[-1258.06506,1.263056,307.89158]],
   [[-1189.29168,1.24007,356.69671],[-1193.10479,1.263056,355.94732]],
 ]
 for(const [eye,target] of views){
   const camera=new PerspectiveCamera(59,1902/1170,.055,6200)
   camera.position.set(...eye);camera.lookAt(...target);camera.updateMatrixWorld()
   g.update(camera.position,.1,0);g.updateMatrixWorld(true)
   for(const [name,b] of [['觀光塔街 · 藍頂車棚',shed],['西灣湖廣場 · 白碗',bowl]]){
     const {points,height}=normalize(b)
     const old=points.map(([x,z])=>new Vector3(x,height,z).project(camera))
     const left=Math.min(...old.map(p=>p.x)),right=Math.max(...old.map(p=>p.x))
     const q=new Vector3()
     let top=-Infinity,l=Infinity,r=-Infinity
     for(const m of meshes(g.getObjectByName(name))){
       const pos=m.geometry.attributes.position
       for(let i=0;i<pos.count;i++){
         q.fromBufferAttribute(pos,i).project(camera)
         assert.ok(Math.abs(q.x)<1&&q.z>0&&q.z<1)
         top=Math.max(top,q.y);l=Math.min(l,q.x);r=Math.max(r,q.x)
       }
     }
     const delta=(Math.max(...old.map(p=>p.y))-top)*585
     assert.ok(delta>13&&Math.abs(l-left)<.009&&Math.abs(r-right)<.009)
     console.log('Kit2b projection',b.id,[Math.round((1+l)*951),Math.round((1+r)*951)],'skyline change',Math.round(delta))
   }
 }
})
