import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {frames} from '../src/roma/straits-frames.ts'
import {crossings,refineMarineRoads,marinePart,isMarineRoad} from '../src/world/marine-roads.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
import {CityIndex} from '../src/world/index.ts'
import {selectView} from '../src/world/district.ts'
import {Physics} from '../src/sim/physics.ts'
import {Walker,wrap} from '../src/sim/walk.ts'
import {Motor} from '../src/sim/motor.ts'
import {MarineMotion} from '../src/sim/marine-motion.ts'

await Physics.init()
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const roads=refineMarineRoads(city.roads),sea=roads.filter(isMarineRoad),alt=gradedRoads(roads)
const index=new CityIndex({...city,roads}),motion=new MarineMotion(sea,alt)
const sections=Object.fromEntries(Object.keys(crossings).map(k=>[k,frames(k,sea.filter(r=>marinePart(r).bridge===k),alt)]))
const dt=1/60,dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
function sceneAt(t,key,z0,offset,side=1,kind='walker',lower=false){
  const s=sections[key].at(z0),[x,y,z]=s.p(offset,lower?-7.15:0)
  const a=simulation(t,x,z,y,Math.atan2(side*s.dz,-side*s.dx),kind)
  const lateral=()=>(a.body.x-s.x)*s.dz-(a.body.z-s.z)*s.dx
  return {...a,s,lateral}
}
function simulation(t,x,z,y,yaw,kind){
  const physics=new Physics()
  t.after(()=>physics.dispose())
  const drive=kind!=='walker'
  const body=drive?new Motor(physics,kind,x,z,yaw):new Walker(physics,x,z)
  let view,changes=0,fall=0,rejected=0,maxObstacles=0
  function stream(){
    if(view&&dist(body,view)<82)return
    view=selectView(index,alt,{id:++changes,x:body.x,z:body.z})
    const obs=motion.near(body.x,body.z)
    maxObstacles=Math.max(maxObstacles,obs.length)
    physics.replace(obs)
  }
  stream()
  const raw=()=>surface(view.district,view.altitude,body.x,body.z,drive?body.y:body.ground)
  if(drive){body.y=y;body.seated=true}
  else body.place(x,z,y)
  const start=motion.settle(body,x,z,raw())
  if(drive)body.y=start.y
  else body.place(x,z,start.y)
  function step(cmd={}){
    const oldX=body.x,oldZ=body.z,level=drive?body.y:body.ground
    body.step({forward:1,yaw,run:true,...cmd},dt)
    const h=motion.settle(body,oldX,oldZ,raw())
    if(h.kind==='sea'){
      body.x=oldX;body.z=oldZ
      if(drive)body.speed=0
      rejected++
    }else if(drive)body.y=h.y
    else body.followGround(h.y)
    fall=Math.max(fall,Math.abs((drive?body.y:body.ground)-level))
    stream()
    return h
  }
  return {body,start,physics,step,raw,stats:()=>({fall,rejected,changes,maxObstacles})}
}
test('actual pier-side land cannot swallow a vehicle in one frame, and waterfront steps remain supported',t=>{
  for(const z of [300,686])for(const side of [-1,1]){
    const car=sceneAt(t,'carvalho',z,0,side,'car')
    car.body.speed=26
    for(let i=0;i<110;i++)car.step()
    assert.ok(car.body.damage>.15&&car.body.speed<.1,'actual bumper must collide')
    assert.ok(Math.abs(car.lateral())+car.body.length/2<4.6,'nose crossed edge')
    assert.ok(car.stats().fall<.16&&car.stats().rejected===0)
    const run=sceneAt(t,'carvalho',z,0,side)
    for(let i=0;i<160;i++)run.step({jump:i===37})
    assert.ok(Math.abs(run.lateral())>3.65&&Math.abs(run.lateral())<4.26,'sidewalk not supported')
    assert.ok(run.body.y-run.start.y>.105&&run.body.y-run.start.y<.19)
    assert.equal(run.body.action,'idle')
    assert.ok(run.body.speed<.1&&run.stats().rejected===0)
    assert.ok(run.physics.sight({x:run.s.x,z:run.s.z,y:run.s.y+.9},
      {x:run.s.x+run.s.dz*7*side,z:run.s.z-run.s.dx*7*side,y:run.s.y+.9})<4.65)
  }
})
test('all four rails stop people and actual chassis while keeping upper and lower lanes separate',t=>{
  for(const [key,z,off] of [['carvalho',686,0],['amizade',686,4.5],['saiVan',735,7.35],['macau',1400,12.48]]){
    for(const side of [-1,1])for(const kind of ['walker','car','bike','bus']){
      if(kind==='bus'&&(key==='carvalho'||key==='amizade'))continue // The rigid 9.25 m bus cannot start sideways here.
      const a=sceneAt(t,key,z,side*off,side,kind)
      if(kind!=='walker')a.body.speed=kind==='bus'?17:kind==='bike'?23:26
      for(let i=0;i<175;i++)a.step({jump:i===43})
      const front=Math.abs(a.lateral())+(kind==='walker'?.31:a.body.length/2)
      const hint=JSON.stringify({key,side,kind,front,stats:a.stats(),speed:a.body.speed})
      assert.ok(front<=a.s.w+.04&&front>a.s.w-.85,hint)
      assert.ok(a.body.speed<.15&&a.stats().rejected===0&&a.stats().fall<.19,hint)
      if(kind!=='walker')assert.ok(a.body.damage>.05,hint)
    }
  }
  for(const side of [-1,1]){
    const a=sceneAt(t,'saiVan',735,side*1.15,side,'car',true)
    a.body.speed=18
    for(let i=0;i<90;i++)a.step()
    assert.ok(Math.abs(a.lateral())+a.body.length/2<6.62)
    assert.ok(a.body.damage>.05&&a.stats().rejected===0&&a.stats().fall<.14)
    assert.ok(a.s.y-a.body.y>6.8&&a.s.y-a.body.y<7.5)
  }
})
test('lost support restores this body only and a relocation invalidates its old bridge point',t=>{
  for(const kind of ['walker','car','bike','bus']){
    const a=sceneAt(t,'saiVan',735,7.35,1,kind)
    const p=a.body,{x,z,y}=p
    p.x+=20;p.z+=2;p.y=-1
    const recovered=motion.settle(p,x,z,{kind:'sea',y:-1.5})
    assert.notEqual(recovered.kind,'sea')
    assert.ok(Math.hypot(x-p.x,z-p.z,y-p.y)<.01&&p.speed===0)
    const land={kind:'land',y:0}
    p.x=24;p.z=-10.56;p.y=0
    assert.equal(motion.settle(p,p.x,p.z,land),land)
    const sea={kind:'sea',y:-1.5}
    assert.equal(motion.settle(p,p.x,p.z,sea),sea)
    assert.equal(p.x,24)
  }
  assert.deepEqual(motion.near(24,-10.56),[])
  assert.deepEqual(new MarineMotion([],new Map()).near(0,0),[])
})
function traverse(t,kind,ids,direction=1){
  const chain=ids.map(id=>sea.find(r=>r.id===id))
  const nodes=chain.flatMap(r=>r.points.map(([x,z],i)=>({x,z,y:alt.get(r.nodes[i])})))
    .filter((p,i,a)=>i===0||dist(p,a[i-1])>.002)
  if(direction<0)nodes.reverse()
  const total=nodes.slice(1).reduce((d,p,i)=>d+dist(p,nodes[i]),0)
  const [p,q]=nodes,drive=kind!=='walker'
  const a=simulation(t,p.x,p.z,p.y,Math.atan2(q.x-p.x,q.z-p.z),kind)
  const body=a.body
  let n=1,error=0,frames=0,steps=0,highest=-1e5,lowest=1e5,drift=0,stall=0
  const budget=Math.ceil(total*(drive?9:14))+100
  for(;frames<budget;frames++){
    const b=nodes[n],w=nodes[n-1],l=dist(w,b)
    const proj=((body.x-w.x)*(b.x-w.x)+(body.z-w.z)*(b.z-w.z))/(l*l)
    if(proj>=1||dist(body,b)<(drive?.38:.10)){
      if(++n>=nodes.length)break
      continue
    }
    const u=Math.max(0,proj),y=w.y+u*(b.y-w.y)
    const d=Math.hypot(body.x-w.x-u*(b.x-w.x),body.z-w.z-u*(b.z-w.z))
    drift=Math.max(drift,d)
    error=Math.max(error,Math.abs(body.y-y))
    highest=Math.max(highest,body.y);lowest=Math.min(lowest,body.y)
    let target=b
    if(drive){
      let look=kind==='bus'?9:kind==='bike'?4:6
      for(let i=n;i<nodes.length;i++){
        const from=i===n?body:nodes[i-1],to=nodes[i],len=dist(from,to)
        if(len>=look){
          target={x:from.x+(to.x-from.x)*look/len,z:from.z+(to.z-from.z)*look/len}
          break
        }
        look-=len
        target=to
      }
    }
    const yaw=Math.atan2(target.x-body.x,target.z-body.z)
    steps++
    const next=a.step(drive?{forward:body.speed<10?1:0,right:-Math.max(-1,Math.min(1,wrap(yaw-body.yaw)*2))}:{yaw})
    if(next.road&&marinePart(next.road)&&(marinePart(next.road).role==='lower')!==(marinePart(chain[0]).role==='lower')){
      assert.fail('unexpected level transition on '+ids+' at '+JSON.stringify({x:body.x,z:body.z,on:next.road.id}))
    }
    stall=body.speed<.1?stall+1:0
    if(stall>90||body.damage>.02||error>1||d>2)break
  }
  const summary={kind,ids,direction,n,count:nodes.length,steps,total,error,drift,highest,lowest,damage:body.damage,
    x:body.x,y:body.y,z:body.z,...a.stats()}
  assert.ok(n===nodes.length&&frames<budget&&error<.16&&drift<.95&&a.stats().fall<.155&&
    !a.stats().rejected&&(!drive||body.damage===0),JSON.stringify(summary))
  assert.ok(a.stats().changes>=Math.floor(total/89))
  return summary
}
test('real walkers climb and descend every crossing in both directions through repeated stream handoffs',t=>{
  const runs=[]
  for(const ids of [[22988070],[241886409],[698529420,46510094],[1319410182,635696593,1319410180]]){
    for(const direction of [1,-1])runs.push(traverse(t,'walker',ids,direction))
  }
  assert.ok(runs.every(r=>r.highest>32&&r.lowest<6))
  console.log('Foot crossings',JSON.stringify(runs))
})
test('motor steering follows the actual grades on both carriageways and stays on the selected Sai Van level',t=>{
  const runs=[]
  for(const ids of [[22988070],[241886409],[317670569],[698529420,46510094],[164166938,138279939],
    [1319410182,635696593,1319410180],[1319410178,1319920280,851359758,1319410181],[404512917],[404563703]]){
    runs.push(traverse(t,'car',ids))
  }
  for(const id of [983838949,983838954,635696635,635696636])runs.push(traverse(t,'bike',[id]))
  for(const ids of [[22988070],[317670569],[698529420,46510094],[1319410182,635696593,1319410180]]){
    runs.push(traverse(t,'bus',ids))
  }
  console.log('Motor crossings',JSON.stringify(runs))
})
test('the four split ramps remain clear where structure openings meet the carriageway',t=>{
  const runs=[138279940,404512916,867611259,867611257].map(id=>traverse(t,'car',[id]))
  console.log('Ramp crossings',JSON.stringify(runs))
})
test('a bad elevation sample cannot swap a live actor to the other Sai Van deck',t=>{
  for(const kind of ['walker','car'])for(const lower of [false,true]){
    const p=sceneAt(t,'saiVan',735,lower?1.15:7.35,1,kind,lower)
    const other=sceneAt(t,'saiVan',735,lower?7.35:1.15,1,kind,!lower)
    const {x,y,z}=p.body
    p.body.x=other.body.x;p.body.z=other.body.z;p.body.y=other.body.y
    const h=motion.settle(p.body,x,z,other.start)
    assert.ok(Math.abs(h.y-y)<.01&&dist(p.body,{x,z})<.01&&Math.abs(p.body.y-y)<.01,
      JSON.stringify({kind,lower,old:y,returned:h.y}))
  }
})
test('a full length bus approaches narrow bridge rails obliquely without swinging the nose through',t=>{
  for(const [key,offset] of [['carvalho',0],['amizade',4.5]])for(const side of [-1,1]){
    const s=sections[key].at(686),[x,y,z]=s.p(offset*side,0)
    const yaw=Math.atan2(s.dx,s.dz)+side*.27
    const a=simulation(t,x,z,y,yaw,'bus')
    const p=a.body
    p.speed=17
    let closest=Infinity
    for(let i=0;i<160;i++){
      a.step()
      for(const u of [-p.width/2,p.width/2])for(const v of [-p.length/2,p.length/2]){
        const x=p.x+u*Math.cos(p.yaw)+v*Math.sin(p.yaw)
        const z=p.z-u*Math.sin(p.yaw)+v*Math.cos(p.yaw)
        const section=sections[key].at(z)
        closest=Math.min(closest,section.w-Math.abs(x-section.x)*section.dz)
      }
    }
    assert.ok(closest>.01&&closest<.55&&p.damage>.001&&a.stats().rejected===0,
      JSON.stringify({key,side,closest,damage:p.damage,stats:a.stats()}))
  }
})
test('a rail blocks a door on the outward side but not the safe exit',t=>{
  const s=sections.carvalho.at(686),[x,y,z]=s.p(-3.25,0)
  const a=simulation(t,x,z,y,Math.atan2(s.dx,s.dz),'car')
  const walker=new Walker(a.physics,x,z)
  assert.ok(a.body.exit(walker))
  assert.ok((walker.x-s.x)*s.dz-(walker.z-s.z)*s.dx>-2.4)
  const v=selectView(index,alt,{id:4,x,z})
  const h=surface(v.district,v.altitude,walker.x,walker.z,walker.y)
  assert.equal(h.road?.id,22988070)
  assert.ok(Math.abs(h.y-walker.y)<.02)
})
test('vertical submersion restores the previous deck before the following simulation tick',t=>{
  for(const kind of ['walker','bike']){
    const a=sceneAt(t,'carvalho',686,0,1,kind),p=a.body
    const {x,y,z}=p
    p.y=-1.5
    if(kind==='walker')p.ground=-1.5
    const h=motion.settle(p,x,z,{kind:'sea',y:-1.5})
    assert.ok(h.kind==='road'&&Math.abs(p.y-y)<.001&&Math.abs(h.y-y)<.001)
    if(kind==='walker')assert.equal(p.ground,y)
  }
})
test('empty space in the two Macau merge cutouts is not a walkable shoulder',t=>{
  const physics=new Physics()
  t.after(()=>physics.dispose())
  for(const [z,offset] of [[476,14.04],[747,-14.22]]){
    const [x,y,q]=sections.macau.at(z).p(offset,0),p=new Walker(physics,x,q)
    p.place(x,q,y)
    const g=surface(index.select(x,q,220),alt,x,q,y)
    assert.equal(g.kind,'sea')
    assert.equal(motion.settle(p,x,q,g),g)
  }
})
test('the same XZ below a bridge stays at grade and collision batches stay local',t=>{
  const s=sections.carvalho.at(300),[x,,z]=s.p(4.45,0)
  const a=simulation(t,x,z,0,0,'walker')
  assert.equal(a.start.kind,'land')
  assert.equal(a.start.y,0)
  assert.ok(a.physics.isClear(x,0,z))
  assert.equal(a.physics.isClear(x,s.y,z),false)
  let peak=0
  for(const r of sea)for(const [px,pz] of r.points){
    const boxes=motion.near(px,pz)
    peak=Math.max(peak,boxes.length)
    for(const b of boxes){
      assert.ok(Number.isFinite(b.x+b.z+b.yaw+b.base+b.height+b.width+b.depth))
      assert.ok(b.height>0&&b.depth>0&&b.width>0&&!b.vault)
    }
  }
  assert.ok(peak>0&&peak<=250)
  console.log('Marine local collider peak',peak)
})
