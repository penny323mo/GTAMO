import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {westRoute,westPose} from '../tools/roma/west-walk-path.mjs'

const {paths}=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
test('The western turning shot stays on four connected, ground-level footways up to the P4 entrance',()=>{
 const route=westRoute(paths)
 assert.deepEqual(route.parts.map(p=>p.id),[751608925,1230745078,826813145,826813144])
 assert.ok(route.length>80&&route.length<90)
 assert.deepEqual(route.points[0].xz,[-985.25,-230.63])
 assert.deepEqual(route.points.at(-1).xz,[-961.82,-302.17])
 let prev=westPose(route,0)
 for(let s=.025;s<route.length;s+=.025){
  const p=westPose(route,s)
  assert.ok(Math.hypot(p.x-prev.x,p.z-prev.z)<=.025001)
  assert.ok(Math.abs(p.yaw-prev.yaw)<.02&&Math.abs(p.pitch-prev.pitch)<.01)
  assert.equal(p.y,1.67)
  prev=p
 }
 assert.ok(westPose(route,20).yaw< -1.5)
 assert.ok(westPose(route,60).yaw< -3.2)
 assert.ok(Math.sin(prev.yaw)<-.8)
})
test('An isolated path, moved junction, tunnel or wrong layer cannot silently turn into a camera cut',()=>{
 for(const patch of [{layer:1},{tunnel:true},{kind:'motorway'},{nodes:[0,0,0]},{points:[[0,0],[1,1],[2,2]]}]){
  assert.throws(()=>westRoute(paths.map(p=>p.id===1230745078?{...p,...patch}:p)))
 }
 assert.throws(()=>westRoute(paths.filter(p=>p.id!==826813145)))
})
test('The final view aims at the full bilingual board before entering P4',()=>{
 const route=westRoute(paths),p=westPose(route,route.length)
 // project all four corners onto the same 57-degree lens as the WebKit witness
 const yaw=p.yaw,tilt=Math.atan(p.pitch),n=Math.hypot(1.85,.87)
 for(const b of [-.13-1.57,-.13+1.57])for(const y of [2.937-.376,2.937+.376]){
  // The face is 55 mm towards the eye from its support. Measure from
  // the actual eye, not from the fixed OSM junction behind the board.
  const face=1.31-.055
  const dx=-961.82+(-1.85*face+.87*b)/n-p.x,dz=-302.17+(-.87*face-1.85*b)/n-p.z,dy=y-p.y
  const ahead=dx*Math.sin(yaw)+dz*Math.cos(yaw)
  const depth=ahead*Math.cos(tilt)+dy*Math.sin(tilt)
  const u=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/(depth*Math.tan(57*Math.PI/360)*1060/636)
  const v=(dy*Math.cos(tilt)-ahead*Math.sin(tilt))/(depth*Math.tan(57*Math.PI/360))
  assert.ok(depth>0&&Math.abs(u)<1&&Math.abs(v)<1,JSON.stringify({u,v}))
 }
})
