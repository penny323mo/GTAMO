import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createLisboaHotel} from '../src/roma/lisboa-hotel.ts'
import {landmarkEyes} from '../tools/roma/landmark-eyes.mjs'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const x=-787.44,z=-332.09
function model(t,eye,night=0){
  const root=createLisboaHotel(scenery),draw=[]
  t.after(()=>root.dispose())
  root.update(new Vector3(...eye),night,0)
  root.updateMatrixWorld(true)
  root.traverseVisible(o=>{if(o.isMesh)draw.push(o)})
  return draw
}

for(const key of ['ferreira-g','ferreira-g-back','ferreira-walk'])test('read the raised bowl above the rolled eave from '+key,t=>{
  const [,eye,to]=landmarkEyes.find(([id])=>id===key)
  const camera=new PerspectiveCamera(57,1060/636,.055,6200)
  camera.position.fromArray(eye);camera.lookAt(...to);camera.updateMatrixWorld()
  const lip=[],tip=[],gold=[]
  for(const m of model(t,eye)){
    const {position:p,color:c}=m.geometry.attributes
    for(let i=0;i<p.count;i++){
      const h=p.getY(i),r=Math.hypot(p.getX(i)-x,p.getZ(i)-z)
      if(h<43.4||r>22.5)continue
      const screen=new Vector3().fromBufferAttribute(p,i).project(camera)
      if(r>20)lip.push([530*screen.x,-318*screen.y])
      if(r<7&&h>58)tip.push(-318*screen.y)
      if(r<3.2&&h>50&&c.getX(i)>1.55*c.getY(i))gold.push(-318*screen.y)
    }
  }
  assert.ok(lip.length&&tip.length&&gold.length)
  const xs=lip.map(p=>p[0]),D=Math.max(...xs)-Math.min(...xs),front=Math.min(...lip.map(p=>p[1]))
  const rise=(front-Math.min(...tip))/D,neck=(front-Math.max(...gold))/D
  t.diagnostic(JSON.stringify({key,D,rise,neck}))
  assert.ok(D>185&&D<210&&rise>.18&&neck>.035,'flat cap or concealed neck')
})

test('the white lantern ribs have open slots and flare out above and below a narrower waist',t=>{
  const draw=model(t,[-921,1.63,-328])
  function section(h){
    const radii=Array.from({length:264},(_,i)=>{
      const a=(i+.19)*Math.PI/132,u=Math.cos(a),v=Math.sin(a)
      const ray=new Raycaster(new Vector3(x+8*u,h,z+8*v),new Vector3(-u,0,-v),0,8)
      return 8-(ray.intersectObjects(draw,false)[0]?.distance??8)
    })
    const slots=radii.filter(r=>r<2.25).length
    const ribs=radii.filter((r,i)=>r>2.25&&radii[(i+radii.length-1)%radii.length]<=2.25).length
    return {slots,ribs,radius:Math.max(...radii)}
  }
  const lower=section(48.98),waist=section(52.25),upper=section(55.21)
  t.diagnostic(JSON.stringify({lower,waist,upper}))
  assert.ok(waist.ribs>=16&&waist.slots>60&&waist.slots<227)
  assert.ok(lower.radius>waist.radius+.55&&upper.radius>waist.radius+.45)
})

test('central finial and outboard beads survive distance, without shifting the two other crowns',t=>{
  for(const dist of [1490,350,125]){
    const draw=model(t,[-750-dist,2,-360])
    const down=(a,b)=>new Raycaster(new Vector3(a,84,b),new Vector3(0,-1,0)).intersectObjects(draw,false)[0].point.y
    const top=down(x,z),tiers=new Set()
    let side=-Infinity
    for(const m of draw){
      const p=m.geometry.attributes.position
      for(let i=0;i<p.count;i++){
        const h=p.getY(i),r=Math.hypot(p.getX(i)-x,p.getZ(i)-z)
        if(r<3.3||r>6.4||h<56.5)continue
        side=Math.max(side,h)
        tiers.add(Math.floor(h))
      }
    }
    assert.ok(side>59&&top>side+.35&&top<61&&tiers.size>=3,'missing central or stepped radial beads')
    assert.ok(Math.abs(down(-788.32,-378.57)-41.355)<.02)
    assert.ok(Math.abs(down(-746.83,-387.26)-75.606)<.02)
  }
})

test('first surfaces expose the crown from the square and hide it at the doors',t=>{
  for(const key of ['ferreira-g-back','lisboa-park','lisboa-old','lisboa-hotel']){
    const [,eye]=landmarkEyes.find(([id])=>id===key)
    const from=new Vector3(...eye),draw=model(t,eye)
    const close=key==='lisboa-old'||key==='lisboa-hotel'
    for(const y of [60.16,57.28,53.66]){
      const dir=new Vector3(x,y,z).sub(from).normalize()
      const first=new Raycaster(from,dir).intersectObjects(draw,false)[0]
      assert.ok(first&&(close?first.point.y<43.5:first.point.y>y-2),key+' to '+y)
    }
  }
})
