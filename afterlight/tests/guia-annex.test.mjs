import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {Form} from '../src/roma/furnish-form.ts'
import {fortress} from '../src/roma/guia-fort.ts'
import {edge} from '../src/roma/guia-stone.ts'
import {footprint,rampart} from '../src/roma/guia-survey.ts'
import {projectToSegment} from '../src/world/types.ts'

const w={stone:new Form(),middle:new Form(),detail:new Form(),colliders:[]}
fortress(w)
const material=new MeshBasicMaterial({side:DoubleSide})
const meshes=[w.stone,w.middle,w.detail].map(f=>new Mesh(f.geometry(),material))
const big=footprint[230576210],small=footprint[1046208156].toReversed()
const wings=[[big,4.43],[small,2.88]]
function surface(point,direction,targets=meshes){
  const ray=new Raycaster(new Vector3(...point),new Vector3(...direction).normalize())
  const hit=ray.intersectObjects(targets,false)[0]
  assert.ok(hit,'no hit from '+point)
  const rgb=new Vector3().fromBufferAttribute(hit.object.geometry.attributes.color,hit.face.a)
  return {depth:hit.distance,y:hit.point.y,light:(rgb.x+rgb.y+rgb.z)/3,rgb}
}
function elevation(p,i,s,y){
  const {at,len}=edge(p[i],p[(i+1)%4])
  const pos=at(s*len,y,.45),target=at(s*len,y,0)
  return surface(pos,target.map((v,i)=>v-pos[i]))
}

for(const [p,h] of wings)test('continuous lengthwise ridge and two terracotta slopes on '+(p===big?230576210:1046208156),()=>{
  function sample(u,v,targets){
    const [x,z]=p[0].map((n,i)=>(n*(1-v)+p[1][i]*v)*(1-u)+(p[3][i]*(1-v)+p[2][i]*v)*u)
    return surface([x,103,z],[0,-1,0],targets)
  }
  for(const targets of [meshes,meshes.slice(0,1)]){
    const ridge=[.08,.5,.92].map(u=>sample(u,.5,targets).y)
    assert.ok(Math.max(...ridge)-Math.min(...ridge)<.17,'ridge varies '+ridge)
    for(const v of [.07,.93]){
      const {y,rgb}=sample(.5,v,targets)
      assert.ok(y>=90+h&&Math.min(...ridge)-y>(p===big?1.12:.56),'eave '+y+' ridge '+ridge)
      assert.ok(rgb.x>rgb.y*1.5&&rgb.y>rgb.z)
    }
  }
})

test('west gable has a recessed oculus with a raised light ring in four quadrants',()=>{
  const s=.5,y=95.12,span=edge(big[0],big[1]).len
  const core=elevation(big,0,s,y)
  for(const [dx,dy]of [[0,.49],[.49,0],[0,-.49],[-.49,0]]){
    const lip=elevation(big,0,s+dx/span,y+dy)
    assert.ok(lip.light>core.light*2&&core.depth-lip.depth>.12,'flat or missing oculus')
  }
})

test('upper court openings have actual returns, projecting trim and distinct wall finishes',()=>{
  for(const [p,i,axis,half]of [[big,1,.48,.68],[small,0,.5,.57]]){
    const span=edge(p[i],p[(i+1)%4]).len
    const opening=elevation(p,i,axis,91.39)
    const wall=elevation(p,i,.07,91.39)
    assert.ok(opening.depth-wall.depth>.055&&opening.light<wall.light*.5,'not recessed')
    for(const sign of [-1,1]){
      const jamb=elevation(p,i,axis+sign*(half+.076)/span,91.39)
      assert.ok(jamb.depth<wall.depth-.04&&jamb.light>opening.light*2,'missing return')
    }
  }
  assert.ok(elevation(small,0,.07,91.39).light>elevation(big,1,.07,91.39).light*1.6)
})

test('original eight collision edges remain on the 90 m deck and free of extra deck faces',()=>{
  for(const [p,h]of wings)for(let i=0;i<4;i++){
    const e=edge(p[i],p[(i+1)%4]),expected=[]
    e.wall(expected,e.len/2,0,e.len,.19,90,h)
    assert.deepEqual(w.colliders.filter(c=>c.x===expected[0].x&&c.z===expected[0].z),expected)
  }
  const points=[]
  for(const {geometry:g}of meshes){
    const v=g.attributes.position
    for(let i=0;i<g.index.count;i+=3){
      const tri=[0,1,2].map(j=>new Vector3().fromBufferAttribute(v,g.index.getX(i+j)))
      if(tri.some(({x,z})=>x<38||x>58||z< -870||z> -850))continue
      if(tri.every(({y})=>y===90))points.push(tri[0].toArray())
    }
  }
  assert.equal(points.length,0,'annex triangles coincident with court deck')
})

test('annex geometry clears the adjacent wing and the rampart at their closest corners',()=>{
  const runs=wings.map(([p])=>p.map((a,i)=>[a,p[(i+1)%4]]))
  const distance=(x,z,edges)=>Math.min(...edges.map(([a,b])=>projectToSegment(x,z,a,b).distance))
  const counts=[0,0]
  for(const {geometry:g}of meshes){
    const v=g.attributes.position
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),y=v.getY(i),z=v.getZ(i)
      if(x<38||x>58||z< -870||z> -850||y<90)continue
      const d=runs.map(edges=>distance(x,z,edges))
      const owner=d[0]<=d[1]?0:1
      if(d[owner]>.25)continue
      counts[owner]++
      assert.ok(d[1-owner]>.16,'touching the other wing at '+[x,y,z])
      assert.ok(projectToSegment(x,z,rampart[6],rampart[7]).distance>.42,'touching the curtain')
    }
  }
  assert.ok(counts.every(n=>n>100),counts.join('/'))
})

test('full annex buffers have a separating plane, seat on the terrace and stay above the curtain projections',async t=>{
  const {upperAnnex}=await import('../src/roma/guia-annex.ts')
  const parts=[[230576210,4.43],[1046208156,2.88]].map(([id,h])=>{
    const piece={stone:new Form(),middle:new Form(),detail:new Form(),colliders:[]}
    upperAnnex(piece,id,90,h)
    return [piece.stone,piece.middle,piece.detail].flatMap(f=>{
      const geo=f.geometry(),v=geo.attributes.position
      return Array.from({length:geo.index.count/3},(_,i)=>[0,1,2].map(j=>new Vector3().fromBufferAttribute(v,geo.index.getX(3*i+j))))
    })
  })
  function projection([x,z],[u,v],p){
    return ((u-x)*(p.z-z)-(v-z)*(p.x-x))/Math.hypot(u-x,v-z)
  }
  const normal=p=>projection(small[0],small[3],p)
  const gap=Math.min(...parts[1].flat().map(normal))-Math.max(...parts[0].flat().map(normal))
  assert.ok(gap>.04,'wings touch at eaves')
  for(const tris of parts){
    assert.equal(Math.min(...tris.flat().map(p=>p.y)),90)
    assert.ok(!tris.some(tri=>tri.every(p=>p.y===90)))
  }
  // On rampart edge six the buttresses project .535 m and coping is
  // at deck + .83. Retain entire triangles when any vertex is that low.
  const low=parts[1].filter(tri=>tri.some(p=>p.y<=90.84))
  const clearance=Math.min(...low.flat().map(p=>projection(rampart[6],rampart[7],p)))-.535
  assert.ok(clearance>.1,'small annex intersects curtain masonry')
  t.diagnostic(JSON.stringify({gap,clearance}))
})
