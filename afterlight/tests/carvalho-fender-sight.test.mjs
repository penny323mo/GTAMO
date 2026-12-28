import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {test} from 'node:test'
import {DoubleSide,Mesh,MeshBasicMaterial,PerspectiveCamera,Raycaster,Vector3} from 'three'
import {refineMarineRoads,carvalhoAxis} from '../src/world/marine-roads.ts'
import {gradedRoads} from '../src/world/street.ts'
import {projectToSegment} from '../src/world/types.ts'
import {Form} from '../src/roma/furnish-form.ts'
import {frames} from '../src/roma/straits-frames.ts'
import {createStraits} from '../src/roma/straits-bridges.ts'
import {carvalhoFenders} from '../src/roma/straits-fenders.ts'
import {landmarkEyes} from '../tools/roma/landmark-eyes.mjs'
import {lens35} from '../tools/roma/study-eyes.mjs'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const roads=refineMarineRoads(city.roads),alt=gradedRoads(roads),way=roads.find(r=>r.id===22988070)
const axis=frames('carvalho',[way],alt).at(carvalhoAxis.z)
const marks=[[-991.87,652.59],[-1010.62,744.56],[-1133.16,635.12],[-1144.99,709.99]]
function fenders(t){
 const b=new Form()
 carvalhoFenders(b,axis)
 const mesh=new Mesh(b.geometry(),new MeshBasicMaterial({side:DoubleSide}))
 t.after(()=>{mesh.geometry.dispose();mesh.material.dispose()})
 return mesh
}
function camera(id,azimuth){
 const [,eye,to,mm=24]=landmarkEyes.find(([key])=>key==='carvalho-nape'+id)
 const cam=new PerspectiveCamera(lens35(mm),4/3,.05,600)
 cam.position.fromArray(eye)
 if(azimuth===undefined)cam.lookAt(...to)
 else{
  // Keep the same lens, elevation and pitch when checking the EXIF bearing.
  const a=azimuth*Math.PI/180,h=Math.hypot(to[0]-eye[0],to[2]-eye[2])
  cam.lookAt(eye[0]+h*Math.sin(a),to[1],eye[2]-h*Math.cos(a))
 }
 cam.updateMatrixWorld(true)
 return cam
}

for(const azimuth of [undefined,136.17]){
 test('both NAPE 18 ribbons clear the piers without counting posts or lights at '+(azimuth??'the fixed eye'),t=>{
  checkRibbons(t,camera(18,azimuth))
 })
}
function checkRibbons(t,cam){
 const bridge=createStraits([way],alt)
 t.after(()=>bridge.dispose())
 bridge.updateMatrixWorld(true)
 const mesh=bridge.getObjectByName('carvalho / structure')
 const ray=new Raycaster(),rgb=mesh.geometry.attributes.color,xyz=mesh.geometry.attributes.position
 assert.deepEqual(cam.position.toArray(),[-1122.32,1.6,544.24])
 const level=cam.getWorldDirection(new Vector3());level.y=0
 const horizon=Math.floor(360*(1-level.add(cam.position).project(cam).y))
 const slices=[]
 // Pixel centres only. Keep the actual bridge in the ray path, including its caissons.
 for(let y=horizon;y<=horizon+10;y++){
  let green=0,red=0,gaps=0,returns=0,prior=''
  for(let x=0;x<960;x+=3){
   ray.setFromCamera({x:(x+.5)/480-1,y:1-(y+.5)/360},cam)
   const h=ray.intersectObject(mesh,false)[0]
   let face=''
   if(h&&h.point.y>.1&&h.point.y<1.6&&Math.abs(h.face.normal.y)<.05&&
      Math.max(xyz.getY(h.face.a),xyz.getY(h.face.b),xyz.getY(h.face.c))<1.65){
    const i=h.face.a,r=rgb.getX(i),g=rgb.getY(i),b=rgb.getZ(i)
    if(h.point.z>700){
     if(r>g*3&&r>.2){face='red';red++}
     if(Math.min(r,g,b)>.55)face='far-white'
    }else if(h.point.z>600&&h.point.z<680){
     if(g>r*2&&g>.05){face='green';green++}
     if(Math.min(r,g,b)>.55)face='near-white'
    }
   }
   if(prior==='green'&&face==='near-white')gaps++
   if(prior==='red'&&face==='far-white')returns++
   prior=face
  }
  slices.push({y,green,red,gaps,returns})
 }
 t.diagnostic(JSON.stringify({horizon,slices}))
 assert.ok(slices.some(q=>q.green>=20&&q.gaps>=6),'near green and white alternation')
 assert.ok(slices.some(q=>q.red>=12&&q.returns>=4),'far red and white alternation')
}

test('the NAPE 17 northern view stays free of fenders at the fixed eye and EXIF heading',t=>{
 const ray=new Raycaster(),mesh=fenders(t)
 for(const cam of [camera(17),camera(17,43.43)]){
  assert.deepEqual(cam.position.toArray(),[-1122.8,1.6,544.05])
  for(let i=-10;i<=10;i++)for(let j=-5;j<=5;j++){
   ray.setFromCamera({x:i/10,y:j/5},cam)
   assert.equal(ray.intersectObject(mesh,false).length,0)
  }
 }
})

test('two proud rubbing faces enclose a recess and leave paint above them on both channel sides',t=>{
 const mesh=fenders(t),dir=new Vector3(axis.dx,0,axis.dz)
 const samples=[]
 for(const side of [-1,1])for(const u of [-22,24]){
  const hit=y=>new Raycaster(new Vector3(...axis.q(u,y)),dir.clone().multiplyScalar(side),0,58)
    .intersectObject(mesh,false)[0]
  const [a,gap,b,lip]=[.39,.6,.8,1.13].map(hit)
  assert.ok(a&&gap&&b&&lip)
  const rgb=mesh.geometry.attributes.color
  const peak=h=>Math.max(rgb.getX(h.face.a),rgb.getY(h.face.a),rgb.getZ(h.face.a))
  assert.ok(peak(gap)<Math.min(peak(a),peak(b))&&Math.max(peak(a),peak(b))<.04&&peak(lip)>.07)
  samples.push([a,gap,b,lip].map(q=>+q.distance.toFixed(3)))
 }
 t.diagnostic(JSON.stringify(samples))
 for(const [a,gap,b,lip] of samples){
  assert.ok(gap-Math.max(a,b)>.08&&lip-Math.max(a,b)>.08)
  assert.ok(Math.abs(a-b)<.02&&Math.min(a,b)>=35)
 }
})

test('all four channel marks have clearance through the fender profile',t=>{
 const mesh=fenders(t),ray=new Raycaster(),overlap=[]
 // M15–18, straits-marks.ts. Use full radii rather than the inscribed hexagons.
 for(const [x,z] of marks){
  for(const y of [-2.36,-1.7,-.14,.1,.22,.39,.6,.8,1.13,1.31,2.5,3.9]){
   ray.ray.origin.set(x,y,z)
   ray.far=y<-.14?1.04:y<=.13?.97:.44
   for(let i=0;i<32;i++){
    const angle=i*Math.PI/16
    ray.ray.direction.set(Math.cos(angle),0,Math.sin(angle))
    const h=ray.intersectObject(mesh,false)[0]
    if(h){overlap.push([x,z,y,+h.distance.toFixed(4)]);break}
   }
  }
 }
 t.diagnostic(JSON.stringify({overlap}))
 assert.equal(overlap.length,0)
})

test('the full fender mesh never crosses the 70 m opening',t=>{
 const mesh=fenders(t),position=mesh.geometry.attributes.position,ix=mesh.geometry.index
 const bounds=[Infinity,Infinity]
 const station=i=>(position.getX(i)-axis.x)*axis.dx+(position.getZ(i)-axis.z)*axis.dz
 for(let i=0;i<ix.count;i+=3){
  const a=station(ix.getX(i)),b=station(ix.getX(i+1)),c=station(ix.getX(i+2))
  const sign=Math.sign(a)
  assert.equal(Math.sign(b),sign)
  assert.equal(Math.sign(c),sign)
  const side=sign===1?1:0
  bounds[side]=Math.min(bounds[side],Math.abs(a),Math.abs(b),Math.abs(c))
 }
 t.diagnostic(JSON.stringify({bounds,faces:ix.count/3}))
 assert.ok(bounds.every(x=>x>=35&&x<36))
})

test('no fender triangle enters a beacon between the sampled rays',t=>{
 const {index,attributes:{position:p}}=fenders(t).geometry
 const radii=[1.04,.97,.44],nearest=[Infinity,Infinity,Infinity]
 for(let i=0;i<index.count;i+=3){
  const corners=[0,1,2].map(n=>index.getX(i+n))
  const y=Math.min(...corners.map(k=>p.getY(k)))
  // The radius decreases with height. Use the widest cylinder this triangle touches.
  const band=y<-.14?0:y<=.13?1:2,points=corners.map(k=>[p.getX(k),p.getZ(k)])
  for(const [x,z] of marks){
   let d=Infinity,signs=0
   for(let k=0;k<3;k++){
    const a=points[k],b=points[(k+1)%3]
    signs+=Math.sign((a[0]-x)*(b[1]-z)-(a[1]-z)*(b[0]-x))
    d=Math.min(d,projectToSegment(x,z,a,b).distance)
   }
   // A projected triangle enclosing the axis has zero clearance even with long edges.
   if(Math.abs(signs)===3)d=0
   nearest[band]=Math.min(nearest[band],d)
  }
 }
 t.diagnostic(JSON.stringify({nearest,radii}))
 assert.ok(nearest.every((d,i)=>Number.isFinite(d)&&d>radii[i]))
})
