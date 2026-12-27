import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {AtlasPlane} from '../src/world/atlas.ts'
import {CityIndex} from '../src/world/index.ts'
import {attachNamVan} from '../src/world/nam-van.ts'
import {StreetRadar} from '../src/ui/street-radar.ts'

const source=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
await attachNamVan(source)
const index=new CityIndex(source)
const position={x:-445.5,z:255},district=index.select(position.x,position.z,220)

// Record canvas commands after their affine transform. In particular, check
// where the arrow actually points instead of calling the renderer's helpers.
function rig(size=96,dpr=2){
 const surfaces=[]
 const doc={defaultView:{devicePixelRatio:dpr},createElement(tag){
   assert.equal(tag,'canvas')
   const ops=[]
   let a,b,c,d,e,f,points=[]
   const stack=[],point=(x,y)=>[x*a+y*c+e,x*b+y*d+f]
   const g={
     resetTransform(){a=d=1;b=c=e=f=0},
     translate(x,y){[e,f]=point(x,y)},
     rotate(r){
       const cs=Math.cos(r),sn=Math.sin(r)
       ;[a,b,c,d]=[a*cs+c*sn,b*cs+d*sn,c*cs-a*sn,d*cs-b*sn]
     },
     scale(x,y){a*=x;b*=x;c*=y;d*=y},
     save(){stack.push([a,b,c,d,e,f])},restore(){[a,b,c,d,e,f]=stack.pop()},
     beginPath(){points=[]},moveTo(x,y){points.push(point(x,y))},lineTo(x,y){points.push(point(x,y))},
     closePath(){},clip(){},clearRect(){},
     arc(x,y,r,lo,hi){points.push(point(x,y),point(x+r*Math.cos((lo+hi)/2),y+r*Math.sin((lo+hi)/2)))},
     fill(){ops.push({kind:'fill',ink:g.fillStyle,points})},
     stroke(){ops.push({kind:'stroke',ink:g.strokeStyle,points})},
     fillText(text,x,y){ops.push({kind:'text',text,p:point(x,y)})},
     fillRect(...args){ops.push({kind:'rect',ink:g.fillStyle,args})},
     drawImage(...args){ops.push({kind:'image',args})},
     createRadialGradient(){return {addColorStop(){}}}
   }
   g.resetTransform()
   const el={ownerDocument:doc,getContext:type=>type==='2d'?g:null,ops,stack,width:300,height:150,
     clientWidth:size,clientHeight:size}
   surfaces.push(el);return el
 }}
 const front=doc.createElement('canvas')
 return {front,surfaces,radar:new StreetRadar(front)}
}
const images=c=>c.ops.filter(o=>o.kind==='image')
const builds=c=>c.ops.filter(o=>o.kind==='rect').length
const last=(c,ink)=>c.ops.findLast(o=>o.ink===ink)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)

test('north, player heading and independent camera fan agree with the atlas at every compass point',()=>{
 const {radar,front,surfaces}=rig(72,3)
 const plane=new AtlasPlane(216,216)
 plane.scale=1;plane.center([position.x,position.z])
 for(let i=0;i<32;i++){
   const yaw=i*Math.PI/16,look=yaw+1.17
   radar.draw(district,position,yaw,look,false,i*120)
   const north=front.ops.findLast(o=>o.text==='N')
   near(north.p[0],108);assert.ok(north.p[1]>0&&north.p[1]<40)
   for(const [a,tip] of [[yaw,last(front,'#83ffe1').points[0]],[look,last(front,'#b0fff2').points[1]]]){
     const [x,y]=plane.screen([position.x+Math.sin(a),position.z+Math.cos(a)])
     const len=Math.hypot(tip[0]-108,tip[1]-108)
     assert.ok(len>=15)
     near((tip[0]-108)/len,x-108);near((tip[1]-108)/len,y-108)
   }
   assert.equal(front.stack.length,0)
 }
 assert.equal(surfaces.length,2);assert.equal(builds(surfaces[1]),1)
 assert.equal(last(front,'#ffc475'),undefined,'free exploration has no target')
 radar.dispose()
})

test('a real road point maintains its world placement while panning, boarding and crossing districts',()=>{
 const {radar,front,surfaces}=rig(144,4)
 for(const [x,z,drive,now] of [[-445.5,255,false,0],[-439.5,253,false,95],[-439.5,253,true,96],[-526,279,true,97]]){
   const d=x< -500?index.select(x,z,220):district
   radar.draw(d,{x,z},0,0,drive,now)
   const [base,sx,sy,w,h]=images(front).at(-1).args
   assert.equal(base,surfaces[1])
   assert.equal(w,432);assert.equal(h,w);assert.ok(base.width<=648&&base.height<=648)
   assert.ok(sx>=0&&sy>=0&&sx+w<=base.width&&sy+h<=base.height)
   const plane=new AtlasPlane(w,h)
   plane.scale=w/(drive?240:144);plane.center([x,z])
   const q=d.roads.find(r=>r.id===562893034).points[0]
   const [i,j]=plane.screen(q)
   assert.ok(base.ops.some(o=>o.kind==='stroke'&&o.points.some(([u,v])=>Math.hypot(u-sx-i,v-sy-j)<1e-6)))
 }
 assert.equal(images(front).length,4)
 assert.equal(builds(surfaces[1]),3)
 radar.dispose()
})

test('water, mapped gardens, buildings and surface streets occupy separate layers, with bridges above roads',()=>{
 const {radar,surfaces}=rig()
 const way=(x,extra={})=>({id:x,width:6,points:[[x,0],[x,44]],...extra})
 const d={...district,roads:[way(0,{bridge:true}),way(83,{tunnel:true}),way(12),way(542097315)]}
 radar.draw(d,position,0,0,false,0)
 const base=surfaces[1]
 const colours=new Set(base.ops.map(o=>o.ink))
 for(const ink of ['#104360','#29394a','#39735d','#485e71','#c0ccd1','#fff0c5'])assert.ok(colours.has(ink),ink)
 const lines=base.ops.filter(o=>o.kind==='stroke'&&['#c0ccd1','#fff0c5'].includes(o.ink))
 assert.deepEqual(lines.map(o=>o.ink),['#c0ccd1','#fff0c5'])
 radar.dispose()
})

test('a real service bay is optional, bounded and independent of turning the camera',()=>{
 const {radar,front}=rig()
 const target=[78.9,-6.85]
 radar.draw(district,position,0,0,true,0,target)
 const marker=last(front,'#ffc475')
 const [x,y]=marker.points[0],r=front.width*.5
 assert.ok(x>r&&y<r&&Math.hypot(x-r,y-r)<r)
 radar.draw(district,position,1.2,1.8,true,180,target)
 assert.deepEqual(last(front,'#ffc475').points,marker.points)
 radar.draw(district,position,1.2,1.8,true,181)
 assert.equal(images(front).length,3)
 assert.ok(front.ops.lastIndexOf(last(front,'#ffc475'))<front.ops.lastIndexOf(images(front).at(-1)))
 radar.dispose()
})

test('no updates while idle or hidden, bounded work on movement, resizing and final disposal',()=>{
 const {radar,front,surfaces}=rig()
 front.clientWidth=0
 radar.draw(district,position,0,0,false,0)
 assert.equal(images(front).length,0)
 front.clientWidth=96
 for(let j=0;j<600;j++)radar.draw(district,position,0,0,false,j*10)
 assert.equal(images(front).length,1);assert.equal(builds(surfaces[1]),1)
 for(let j=0;j<=120;j++)radar.draw(district,{x:position.x+j/2,z:position.z},.04*j,0,true,6000+j*10)
 assert.ok(images(front).length>=12&&images(front).length<=26)
 assert.ok(builds(surfaces[1])<=3)
 front.clientWidth=front.clientHeight=72
 radar.draw(district,position,0,0,true,7201)
 assert.equal(front.width,144);assert.equal(front.height,144)
 front.ownerDocument.defaultView.devicePixelRatio=3
 radar.draw(district,position,0,0,true,7202)
 assert.equal(front.width,216);assert.equal(surfaces.length,2)
 const before=front.ops.length
 radar.dispose();radar.dispose()
 radar.draw(district,position,1,2,false,8000)
 assert.equal(front.ops.length,before)
 assert.ok(surfaces[1].width*surfaces[1].height<=1)
})

test('old and new view origins cover the car circle across the westbound drive',()=>{
 const {radar,front,surfaces}=rig(96,2)
 let frame=0
 // 82 m handoffs on the actual one-way chain, at an intentionally low HUD rate.
 const ids=[562893034,753794122,488299629,488299630,138279930,138279932,377881820,321628336]
 const lane=ids.flatMap(id=>source.roads.find(r=>r.id===id).points)
 let centre,d,changes=0
 for(let i=1;i<lane.length;i++){
   const [x,z]=lane[i-1],[u,v]=lane[i]
   const n=Math.ceil(Math.hypot(x-u,z-v))
   for(let j=0;j<n;j+=3){
     const p={x:x+(u-x)*j/n,z:z+(v-z)*j/n}
     const heading=Math.atan2(u-x,v-z)
     if(!centre||Math.hypot(centre.x-p.x,centre.z-p.z)>=82){
       centre=p;d=index.select(p.x,p.z,220);changes++
     }
     radar.draw(d,p,heading,heading,true,frame++*125)
     const [base,sx,sy,w,h]=images(front).at(-1).args
     assert.ok(sx>=0&&sy>=0&&sx+w<=base.width&&sy+h<=base.height)
     assert.ok(Math.hypot(centre.x-p.x,centre.z-p.z)+120<220)
   }
 }
 assert.equal(changes,15)
 assert.equal(frame,426)
 assert.ok(builds(surfaces[1])<=changes*2)
 assert.ok(surfaces.length===2)
 radar.dispose()
})

test('a disabled Canvas 2D context leaves the game unaffected and can recover',()=>{
 const {radar,front}=rig(72,2)
 const original=front.getContext
 front.getContext=()=>null
 radar.draw(district,position,0,0,true,0)
 assert.equal(images(front).length,0)
 front.getContext=original
 radar.draw(district,position,0,0,true,1)
 assert.equal(images(front).length,1)
 radar.dispose()
})
