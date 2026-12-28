import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {refineAmaralApproach,refineMarineRoads} from '../src/world/marine-roads.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {Raycaster,Vector3} from 'three'
import {createStraits} from '../src/roma/straits-bridges.ts'
import {distance} from '../src/world/types.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const roads=refineAmaralApproach(refineMarineRoads(city.roads)),alt=gradedRoads(roads)
const road=roads.find(r=>r.id===22988070),d={roads:[road],water:[],land:[]}
const y=i=>alt.get(road.nodes[i])
// Independent control from the original OSM chord, increasing towards Taipa.
const [x0,z0]=road.points.at(-1),[xt,zt]=road.points[0]
const along=Math.hypot(xt-x0,zt-z0),dx=(xt-x0)/along,dz=(zt-z0)/along
const at=(s,u=0)=>[-1068.85+s*dx+u*dz,686+s*dz-u*dx]
const water=-1.7

test('Carvalho traffic clears the smooth crest and follows the published approach levels',t=>{
  // Vertical profile from Macau magazine 147. Levels are relative to the water datum.
  const controls=[[0,35],[36.5,34.615],[61.5,33.907],[86.5,32.838],[111.5,31.553],
    [136.5,30.267],[161.5,28.981],[186.5,27.695],[211.5,26.409],[236.5,25.123],
    [261.5,23.836],[286.5,22.55],[311.5,21.264],[336.5,19.978]]
  const grades=road.points.slice(1).map((p,i)=>(y(i+1)-y(i))/distance(road.points[i],p))
  const peak=Math.max(...grades.map(Math.abs))
  let worst=0,checks=0
  for(const sign of [-1,1])for(const [metres,value] of controls){
    const [x,z]=at(sign*metres)
    // Query from the current road itself even if the model is very far off the reference.
    const i=road.points.findIndex(p=>p[1]<=z)
    const ground=surface(d,alt,x,z,(y(i)+y(i-1))/2)
    assert.equal(ground.road?.id,road.id)
    worst=Math.max(worst,Math.abs(ground.y-water-value));checks++
  }
  t.diagnostic(JSON.stringify({checks,worst,peak,ends:[grades[0],grades.at(-1)]}))
  assert.ok(worst<.04,'published elevations differ by '+worst+' m')
  assert.ok(peak<.052,'peak grade '+peak)
  assert.equal(y(0),0)
  assert.equal(y(road.points.length-1),0)
  assert.ok(Math.abs(grades[0])<.01&&Math.abs(grades.at(-1))<.01)
})

function structure(t){
  const bridge=createStraits([road],alt)
  t.after(()=>bridge.dispose())
  bridge.updateMatrixWorld(true)
  return bridge.getObjectByName('carvalho / structure')
}
const hit=(mesh,s,u,h,dy,limit)=>{
  const [x,z]=at(s,u)
  const ray=new Raycaster(new Vector3(x,h,z),new Vector3(0,dy,0),0,limit)
  return ray.intersectObject(mesh,false)[0]?.point.y
}
test('the two Carvalho walks are level across the same strip of sloping asphalt',t=>{
  const mesh=structure(t),rise=[]
  for(const s of [-450,-300,-150,150,300,450]){
    const [x,z]=at(s)
    const i=road.points.findIndex(p=>p[1]<=z)
    const level=surface(d,alt,x,z,(y(i)+y(i-1))/2).y
    for(const side of [-1,1])rise.push(hit(mesh,s,side*3.91,level+.5,-1,1)-level)
  }
  t.diagnostic(JSON.stringify({min:Math.min(...rise),max:Math.max(...rise)}))
  assert.ok(rise.every(h=>Math.abs(h-.14)<.005))
})

function sections(mesh,h,u){
  const [x,z]=at(0,u)
  const ray=new Raycaster(new Vector3(x-dx*800,h,z-dz*800),new Vector3(dx,0,dz),0,2500)
  const spans=[]
  for(const {distance:d} of ray.intersectObject(mesh,false)){
    const s=d-800,last=spans.at(-1)
    if(!last||s-last[1]>4)spans.push([s,s])
    else last[1]=s
  }
  return spans.map(([a,b])=>({s:(a+b)/2,depth:b-a}))
}
test('actual channel piers frame the 73 m opening, 25 m side spans and 18 m approaches',t=>{
  const mesh=structure(t),north=(686-z0)/dz,south=(zt-686)/dz
  for(const u of [-2.5,2.5]){
    const piers=sections(mesh,water+.19,u)
    const positive=piers.filter(p=>p.s>0),negative=piers.filter(p=>p.s<0).reverse()
    t.diagnostic(JSON.stringify({u,count:piers.length,north:north+negative.at(-1).s,
      south:south-positive.at(-1).s,opening:positive[0].s-negative[0].s}))
    for(const [row,sign,length] of [[negative,-1,north],[positive,1,south]]){
      assert.ok(length-sign*row.at(-1).s<18.5,'floating approach: '+(length-sign*row.at(-1).s))
      assert.ok(sign*row.at(-1).s<length)
      assert.ok(Math.abs(sign*row[0].s-36.5)<.05)
      assert.ok(row[0].depth>row[1].depth+.4,'main channel footings must be thicker')
      for(let i=1;i<row.length;i++){
        const m=(row[i].s-row[i-1].s)*sign
        assert.ok(Math.abs(m-(i<=22?25:18))<.05,'bay '+i+' at '+row[i].s+': '+m)
      }
    }
  }
})

test('the ordinary deck rests on four distinct beams and open X-braced pairs',t=>{
  const mesh=structure(t)
  for(const sign of [-1,1]){
    // Shoot beside the X junction to see both diagonals of each brace.
    const [x,z]=at(sign*86.5,.74),up=new Raycaster(new Vector3(x,1.1,z),new Vector3(0,1,0),0,26)
    const bands=up.intersectObject(mesh,false).map(h=>h.distance).filter((v,i,a)=>!i||v-a[i-1]>.6)
    assert.ok(bands.length>=12,'missing paired braces, saw '+bands.length+' members')
    const samples=[]
    for(let i=-40;i<=40;i++)samples.push(hit(mesh,sign*174,i/10,water+.1,1,38))
    assert.ok(samples.every(Number.isFinite))
    const slab=Math.max(...samples),webs=samples.map(h=>slab-h>.44)
    const n=webs.filter((v,i)=>v&&!webs[i-1]).length
    t.diagnostic(JSON.stringify({sign,webs:n,braceHits:bands.length}))
    assert.equal(n,4)
  }
})

test('the box under the central cantilevers deepens at both P23 and P24 and leaves the channel clear',t=>{
  const mesh=structure(t)
  for(const k of [-1,1]){
    const depth=[0,12,24,34,44,56].map(n=>{
      const [x,z]=at(k*n)
      const level=surface(d,alt,x,z,33).y
      return level-hit(mesh,k*n,0,water+.1,1,38)
    })
    t.diagnostic(JSON.stringify({k,depth}))
    assert.ok(depth.every(Number.isFinite))
    assert.ok(depth[3]>depth[0]+1.22&&depth[3]>depth[5]+1.22)
    assert.ok(depth[3]>depth[2]&&depth[2]>depth[1]&&depth[3]>depth[4]&&depth[4]>depth[5])
  }
  for(let s=-34;s<=34;s+=2)for(const u of [-3,0,3]){
    assert.ok(hit(mesh,s,u,water+.1,1,38)-water>30,'channel at '+s+','+u)
  }
})

test('curved Carvalho fenders run through the surveyed bends, with open piles and both daymarks',t=>{
  const mesh=structure(t),rgb=mesh.geometry.getAttribute('color')
  // Midpoints of separate projected OSM segments, on the bends and on the straight.
  const controls=[
    [-1123.88,634.84],[-1090.05,646.535],[-1025.37,658.235],[-985.34,650.33],
    [-1161.99,736.305],[-1119.25,714.81],[-1031.985,730.285],[-1001.245,775.975],
  ]
  let found=0
  for(const [x,z] of controls){
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,4)
    const ok=[0,.26,-.26].some(a=>[0,.26,-.26].some(b=>{
      ray.ray.origin.set(x+a,4,z+b)
      return ray.intersectObject(mesh,false).some(h=>h.point.y>.95)
    }))
    if(ok)found++
  }
  t.diagnostic(JSON.stringify({onPlan:found}))
  assert.equal(found,controls.length)
  for(const k of [-1,1]){
    const view=(u,h,origin,sign,limit)=>{
      const [x,z]=at(origin,u)
      return new Raycaster(new Vector3(x,h,z),new Vector3(dx*sign,0,dz*sign),0,limit)
        .intersectObject(mesh,false)[0]
    }
    let piles=0,gaps=0,paint=0,white=0,min=Infinity
    for(let i=0;i<=100;i++){
      const u=18+i*.25
      if(view(u,-1,0,k,47))piles++
      else gaps++
      const h=view(u,1.15,k*47,-k,14)
      if(!h)continue
      const [r,g,b]=[rgb.getX(h.face.a),rgb.getY(h.face.a),rgb.getZ(h.face.a)]
      if(Math.min(r,g,b)>.45)white++
      else if(k<0?g>2*r:r>2*g)paint++
    }
    for(let u=-62;u<=62;u+=2)for(const h of [-1,.75,1.15]){
      const first=view(u,h,0,k,60)
      if(first)min=Math.min(min,first.distance)
    }
    t.diagnostic(JSON.stringify({k,piles,gaps,paint,white,min}))
    assert.ok(piles>16&&gaps>32,'independent piles with daylight in between')
    assert.ok(white>24&&paint>24,'alternating harbour-facing stripes')
    assert.ok(min>=34.95&&min<37,'channel width')
  }
})

test('the two real Sun Yat-Sen ways and their footway have unobstructed width below Carvalho',t=>{
  const mesh=structure(t),details=[]
  for(const id of [138279927,138279930,1485574267]){
    const r=[...roads,...city.paths].find(r=>r.id===id)
    const checks=new Raycaster(new Vector3(),new Vector3(0,1,0),0,r.kind==='footway'?2.2:4.1)
    const across=([x,z])=>dz*(x+1068.85)-dx*(z-686)
    let blocked=0,samples=0
    for(let i=1;i<r.points.length;i++){
      const p=r.points[i-1],q=r.points[i],a=across(p),b=across(q)
      if(a*b>0)continue
      const len=distance(p,q),vx=(q[0]-p[0])/len,vz=(q[1]-p[1])/len
      const x=p[0]+vx*len*a/(a-b),z=p[1]+vz*len*a/(a-b)
      const n=Math.ceil(r.width/.5)
      for(let j=-12;j<=12;j++)for(let k=0;k<=n;k++){
        const off=(k/n-.5)*r.width
        checks.ray.origin.set(x+.4*j*vx+off*vz,.015,z+.4*j*vz-off*vx)
        if(checks.intersectObject(mesh,false).length)blocked++
        samples++
      }
    }
    details.push({id,samples,blocked})
  }
  t.diagnostic(JSON.stringify(details))
  assert.ok(details.every(r=>r.samples>=150&&r.blocked===0))
})

test('Carvalho lights line one verge and bend inwards above their projected receivers',t=>{
  const span=createStraits([road],alt)
  t.after(()=>span.dispose())
  span.updateMatrixWorld(true)
  const mesh=span.getObjectByName('carvalho / structure')
  let east=0,elbows=0
  for(const lamp of span.lamps){
    const {x,y,z}=lamp
    if((x+1068.85)*dz-(z-686)*dx>0)east++
    const ray=new Raycaster(new Vector3(x+dz*1.7,y+1,z-dx*1.7),new Vector3(0,-1,0),0,2)
    const arm=ray.intersectObject(mesh,false)[0]
    if(arm&&arm.point.y>y-.21)elbows++
  }
  t.diagnostic(JSON.stringify({lamps:span.lamps.length,east,elbows}))
  assert.ok(span.lamps.length>=70)
  assert.equal(east,span.lamps.length)
  assert.equal(elbows,span.lamps.length)
})

test('the main cantilever flanks meet the overhead slab on both edges without a bright seam',t=>{
  const mesh=structure(t)
  let connected=0
  for(const s of [-58,-34,-10,0,10,34,58])for(const k of [-1,1]){
    const [x,z]=at(s),[a,b]=at(s,3.31*k)
    const level=surface(d,alt,x,z,33).y
    const ray=new Raycaster(new Vector3(a,level-.31,b),new Vector3(k*dz,0,-k*dx),0,.354)
    if(ray.intersectObject(mesh,false).length)connected++
  }
  t.diagnostic(JSON.stringify({connected}))
  assert.equal(connected,14)
})

test('four crossings stay inside the night geometry cap even between the fixed review cameras',t=>{
  const spans=createStraits(roads,alt),position=new Vector3()
  t.after(()=>spans.dispose())
  let peak=0,calls=0,checked=0
  for(const m of spans.children.filter(m=>m.name.includes(' / rail '))){
    const {x,y,z}=m.geometry.boundingSphere.center
    for(let offset=-120;offset<=120;offset+=10){
      spans.update(position.set(x,y,z+offset),1,.52)
      let tris=0,draws=0
      spans.traverseVisible(part=>{
        if(part.isMesh){tris+=part.geometry.index.count/3;draws++}
      })
      checked++
      peak=Math.max(peak,tris)
      calls=Math.max(calls,draws)
    }
  }
  t.diagnostic(JSON.stringify({checked,peak,calls}))
  assert.ok(checked>=1000&&peak>8000&&peak<=96000&&calls<=18)
})

test('striped fender posts are closed when viewed from the driving deck',t=>{
  const mesh=structure(t)
  const probes=[[-1097.44,644.54],[-1029,656.93],[-1107.1,716.26],[-1038.66,728.75]]
  const tops=probes.map(([x,z])=>{
    const ray=new Raycaster(new Vector3(x,32,z),new Vector3(0,-1,0),0,34)
    return ray.intersectObject(mesh,false)[0]?.point.y
  })
  t.diagnostic(JSON.stringify({tops}))
  assert.ok(tops.every(y=>y>3.6&&y<5))
})

test('tide marks, pale bearing legs and sheltered deck recesses stay distinct on both sides',t=>{
 const m=structure(t),rgb=m.geometry.attributes.color
 const tint=(s,u,y,nx,ny,nz)=>{
  const [x,z]=at(s,u)
  const ray=new Raycaster(new Vector3(x,y,z),new Vector3(nx,ny,nz),0,32)
  const h=ray.intersectObject(m,false)[0]
  assert.ok(h?.face,'missed concrete at '+[s,u,y])
  if(ny<0)assert.ok(h.point.y>30.7&&h.point.y<32,'must hit the top of the walkway')
  if(ny>0)assert.ok(h.point.y>29&&h.point.y<30.6,'must hit the bottom of a beam')
  const {a,b,c}=h.face
  const luma=i=>rgb.getX(i)*.2126+rgb.getY(i)*.7152+rgb.getZ(i)*.0722
  const bary=h.barycoord
  return luma(a)*bary.x+luma(b)*bary.y+luma(c)*bary.z
 }
 for(const sign of [-1,1]){
  const s=sign*86.5
  const sample=y=>tint(s,8,y,-dz,0,dx)
  const low=sample(-1.45),wet=sample(-.9),dry=sample(.5)
  const walk=tint(s+8,3.8,48,0,-1,0),girder=tint(s+8,1.28,1,0,1,0)
  t.diagnostic(JSON.stringify({low,wet,dry,walk,girder}))
  assert.ok(low<wet&&wet<dry*.58)
  assert.ok(girder<walk*.5)
 }
})
