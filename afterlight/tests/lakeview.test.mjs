import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Box3,Raycaster,Vector3} from 'three'
import {contains} from '../src/world/index.ts'
import {residentWalls} from '../src/city/footprint.ts'
import {createLakeView} from '../src/roma/lakeview.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const id=346900296,b=city.buildings.find(o=>o.id===id)
const eye=new Vector3(-962,1.7,-306)
function build(t){
  const g=createLakeView(city.buildings)
  t.after(()=>g.dispose())
  g.update(eye,0,0);g.updateMatrixWorld(true)
  assert.deepEqual([...g.claimed],[id])
  return g
}
function batches(g){
  const list=[]
  g.traverseVisible(o=>{if(o.isMesh)list.push(o)})
  return list
}
const ray=(g,x,y,z,dx,dy,dz)=>new Raycaster(new Vector3(x,y,z),new Vector3(dx,dy,dz).normalize(),0,175).intersectObjects(batches(g),false)[0]
test('only the complete unnamed residential survey binds, with the original 24 collision segments',t=>{
  const snapshot=JSON.stringify(b),g=build(t)
  assert.equal(g.colliders.length,24)
  assert.deepEqual(g.colliders,residentWalls([b],new Set([id]))[0].walls)
  const duplicate=createLakeView([b,structuredClone(b)])
  assert.deepEqual(duplicate.colliders,g.colliders)
  duplicate.dispose()
  for(const change of [{kind:'office'},{height:112.7},{heightSource:'levels'},{levels:29},{base:.1},{zh:'湖畔名門'},{pt:'Lake View'},
    {points:b.points.slice(1)},...b.points.map((_,i)=>({points:b.points.map(([x,z],j)=>[x,z+Number(i===j)*.01])}))]){
    const stale={...b,...change}
    for(const rows of [[stale],[stale,b],[b,stale]]){
      const q=createLakeView(rows)
      assert.equal(q.children.length+q.claimed.size+q.colliders.length,0)
      q.dispose()
    }
  }
  assert.equal(JSON.stringify(b),snapshot)
})
test('the curved glazed bow, setback terraces, broad eaves and two distinct wings are built into the silhouette',t=>{
  const g=build(t),front=(x,y)=>ray(g,x,y,-240,0,0,-1)?.point.z
  const bow=Array.from({length:11},(_,i)=>front(-1018+4*i,48))
  assert.ok(bow.every(Number.isFinite))
  assert.ok(Math.max(...bow)-bow[0]>10&&Math.max(...bow)-bow.at(-1)>5,'rounded lake nose')
  const gaps=[]
  for(let y=19.25;y<103;y+=1){
    const z=front(-996,y)
    assert.ok(Number.isFinite(z),'wall not sealed at '+y)
    if(z<front(-996,48)-1.25&&(!gaps.length||y-gaps.at(-1)>6))gaps.push(y)
  }
  assert.ok(gaps.length>=4,'four distinct recessed bands '+gaps)
  assert.ok(front(-996,112.55)-front(-996,109)>2,'roof overhang')
  const top=(x,z)=>ray(g,x,140,z,0,-1,0)?.point.y
  for(const [x,z] of [[-1035,-342],[-969,-353],[-995,-309]])assert.ok(top(x,z)>105)
  assert.equal(top(-1005,-352),undefined,'rear court stays open to the sky')
  assert.ok(Math.abs(new Box3().setFromObject(g).max.y-b.height)<.001)
})
test('the glazed corner and its stone pilasters have real depth at eye level and above',t=>{
  const g=build(t)
  for(const y of [1.55,8.6]){
    const rows=Array.from({length:50},(_,i)=>ray(g,-1006+i*.4,y,-272,0,0,-1))
    assert.ok(rows.every(Boolean))
    const hits=new Set(rows.map(h=>h.object.name))
    assert.ok([...hits].some(n=>n.includes('玻璃'))&&[...hits].some(n=>n.includes('石')),[...hits].join(','))
    assert.ok(rows.slice(1).some((v,i)=>Math.abs(v.distance-rows[i].distance)>.38))
  }
})
test('every visible vertex has a valid normal and lies inside the measured footprint at all heights',t=>{
  const g=build(t)
  for(const m of batches(g)){
    const {position:p,normal:n}=m.geometry.attributes
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(!contains(x,z,b.points)||y<0||y>b.height+.001)assert.fail(m.name+' outside survey '+[x,y,z])
      if(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)>.001)assert.fail('degenerate face '+m.name+' '+[x,y,z])
    }
  }
})
test('actual footpaths, P4 landing and the commercial avenue keep clear for a 4.5 m high envelope',t=>{
  const g=build(t)
  const routes=[...city.paths,...city.roads].filter(r=>r.layer===0&&!r.tunnel).flatMap(r=>r.points.slice(1).map(([x,z],i)=>{
    const [a,c]=r.points[i],w=r.width/2
    return {id:r.id,x,z,a,c,w,x0:Math.min(a,x)-w,x1:Math.max(a,x)+w,z0:Math.min(c,z)-w,z1:Math.max(c,z)+w}
  })).filter(r=>r.x1> -1075&&r.x0< -930&&r.z0< -255&&r.z1> -387)
  for(const id of [826813145,988494136,1205115419,205784551,490989136,296932054,802356960,1256924437])
    assert.ok(routes.some(r=>r.id===id),'missing route '+id)
  function distance(x,z,a,c,u,v){
    const dx=u-a,dz=v-c,t=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz||1)))
    return Math.hypot(x-a-dx*t,z-c-dz*t)
  }
  function edge(x,z,u,v){
    for(const r of routes){
      if(Math.min(x,u)>r.x1||Math.max(x,u)<r.x0||Math.min(z,v)>r.z1||Math.max(z,v)<r.z0)continue
      const dx=r.x-r.a,dz=r.z-r.c,s=dx*(v-z)-dz*(u-x)
      if(s){
        const j=((x-r.a)*(v-z)-(z-r.c)*(u-x))/s,k=((x-r.a)*dz-(z-r.c)*dx)/s
        assert.ok(!(j>0&&j<1&&k>0&&k<1),'through way '+r.id)
      }
      assert.ok(Math.min(distance(x,z,r.a,r.c,r.x,r.z),distance(u,v,r.a,r.c,r.x,r.z),
        distance(r.a,r.c,x,z,u,v),distance(r.x,r.z,x,z,u,v))>r.w,'overlaps '+r.id)
    }
  }
  for(const {points} of g.colliders)points.forEach((p,i)=>edge(...p,...points[(i+1)%points.length]))
  const a=new Vector3(),c=new Vector3()
  let examined=0
  for(const m of batches(g)){
    const {index,attributes:{position:p}}=m.geometry
    for(let i=0;i<index.count;i+=3)for(let j=0;j<3;j++){
      a.fromBufferAttribute(p,index.getX(i+j)).applyMatrix4(m.matrixWorld)
      c.fromBufferAttribute(p,index.getX(i+(j+1)%3)).applyMatrix4(m.matrixWorld)
      if(Math.min(a.y,c.y)>4.5)continue
      if(a.y>4.5)a.lerp(c,(4.5-a.y)/(c.y-a.y))
      if(c.y>4.5)c.lerp(a,(4.5-c.y)/(a.y-c.y))
      edge(a.x,a.z,c.x,c.z);examined++
    }
  }
  assert.ok(examined>600)
})
test('distant skyline keeps real glass and roof, scales back hardware, responds to rain and releases every allocation once',t=>{
  const g=build(t),near=batches(g)
  const stats=list=>list.reduce((n,o)=>n+o.geometry.index.count/3,0)
  const assets=new Set(near.flatMap(m=>[m.geometry,m.material,m.material.map,m.material.emissiveMap]).filter(Boolean))
  let released=0
  for(const o of assets)o.addEventListener('dispose',()=>released++)
  const glass=near.find(m=>m.material.emissiveMap).material
  const day=[glass.roughness,glass.emissiveIntensity]
  g.update(new Vector3(-170,1.6,-95),1,1)
  const far=batches(g)
  assert.ok(far.length<=3&&stats(far)<12000&&stats(near)<43000&&stats(far)<stats(near)*.65,JSON.stringify({near:stats(near),far:stats(far)}))
  assert.ok(far.some(m=>m.material===glass)&&ray(g,-996,112.5,-250,0,0,-1))
  assert.ok(glass.roughness<day[0]&&glass.emissiveIntensity>day[1]+.2)
  g.dispose();g.dispose()
  assert.equal(g.children.length+g.colliders.length,0)
  assert.equal(released,assets.size)
})
test('the Mário Soares corner turns progressively below the cantilever instead of a square return',t=>{
  const g=build(t),east=y=>Array.from({length:20},(_,i)=>ray(g,-920,y,-365+i,-1,0,0).point.x)
  const side=east(66),slopes=side.slice(1).map((x,i)=>x-side[i])
  const change=slopes.slice(1).map((s,i)=>Math.abs(s-slopes[i]))
  assert.ok(Math.max(...change)<.55&&slopes.filter(s=>Math.abs(s)<.41).length>=3,'sharp corner '+Math.max(...change))
  assert.ok(Math.max(...east(112.5))-Math.max(...side)>1.7)
})
test('a pale metal soffit reaches the leading edge, with the dark reveal confined to the seam',t=>{
  const g=build(t)
  for(const x of [-996,-995,-994]){
    const hit=ray(g,x,109,-292.58,0,1,0)
    assert.ok(hit&&hit.point.y>111&&hit.point.y<=112.4,'missing forward canopy')
    const paint=hit.object.geometry.getAttribute('color')
    const light=(paint.getX(hit.face.a)+paint.getY(hit.face.a)+paint.getZ(hit.face.a))/3
    assert.ok(light>.32,'underside covered by dark reveal '+light)
  }
})
