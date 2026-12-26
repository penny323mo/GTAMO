import {test,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {Vector3,Raycaster,NoColorSpace,SRGBColorSpace} from 'three'
import {createHangKei} from '../src/roma/hang-kei.ts'
import {podiumFront,shops} from '../src/roma/hang-kei-thresholds.ts'

const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const kit=createHangKei(city.buildings)
kit.updateMatrixWorld(true)
after(()=>kit.dispose())
const stone=kit.getObjectByName('hang-kei-ashlar')

test('facade detail preserves the 118 collision solids at micrometre precision',()=>{
  const rounded=JSON.stringify(kit.colliders,(_,v)=>typeof v==='number'?+v.toFixed(6):v)
  assert.equal(kit.colliders.length,118)
  assert.equal(createHash('sha256').update(rounded).digest('hex'),'763c154ee36b1e88878ced7e794a040a0c383195966d56ed4c3c118c3b6ed810')
})

test('narrow piers and broad fascia use a common metric pitch, real chamfers and mineral relief',()=>{
  assert.ok(stone?.geometry,'missing dressed-stone faces')
  const {position:p,uv,normal}=stone.geometry.attributes
  const a=new Vector3(),b=new Vector3(),d=new Vector3()
  let fronts=0,bevels=0,narrow=0,wide=0
  const pitch=[]
  for(let i=0;i<p.count;i+=4){
    const z=normal.getZ(i)
    if(z>.35&&z<.94)bevels++
    if(z<.99)continue
    a.fromBufferAttribute(p,i)
    const w=b.fromBufferAttribute(p,i+1).distanceTo(a),h=d.fromBufferAttribute(p,i+3).distanceTo(a)
    if(w<.14||h<.18||a.y>4.2)continue
    fronts++
    if(w<.35)narrow++
    if(w>2)wide++
    pitch.push(Math.abs(uv.getX(i+1)-uv.getX(i))/w,Math.abs(uv.getY(i+3)-uv.getY(i))/h)
  }
  assert.ok(fronts>90&&narrow>20&&wide>=12&&bevels>=4*fronts,JSON.stringify({fronts,bevels,narrow,wide}))
  assert.ok(Math.min(...pitch)>.3&&Math.max(...pitch)/Math.min(...pitch)<1.01,'stone pattern stretched')
  const {map,bumpMap,roughnessMap,bumpScale}=stone.material
  assert.equal(map.colorSpace,SRGBColorSpace)
  assert.ok(bumpMap&&roughnessMap&&bumpScale>0&&bumpScale<.012)
  assert.equal(bumpMap.colorSpace,NoColorSpace)
  assert.equal(roughnessMap.colorSpace,NoColorSpace)
  for(const [t,channel] of [[map,0],[bumpMap,0],[roughnessMap,1]]){
    assert.ok(t.generateMipmaps)
    const values=new Set()
    for(let i=channel;i<t.image.data.length;i+=4)values.add(t.image.data[i])
    assert.ok(values.size>32,'missing mineral variation')
  }
})

test('opposing, non-coplanar stone returns continue down both recessed entrances',()=>{
  assert.ok(stone,'missing lobby returns')
  for(const i of [0,2]){
    const [x,z]=podiumFront[i],[endX,endZ]=podiumFront[i+1]
    const step=new Vector3(endX-x,0,endZ-z),span=step.length()
    step.normalize()
    const out=new Vector3(-step.z,0,step.x)
    const {landing}=shops(span,i===0).find(r=>r.kind.startsWith('lobby'))
    const inside=landing.stone.width/2
    const centre=new Vector3(x,0,z).addScaledVector(step,landing.x)
    const opaque=kit.children.filter(c=>c!==stone&&!c.material.transparent)
    for(const side of [-1,1])for(const fraction of [.19,.71])for(const height of [.54,1.30,2.10,2.92]){
      const origin=centre.clone().addScaledVector(out,landing.door*fraction)
      origin.y=height
      const ray=new Raycaster(origin,step.clone().multiplyScalar(side),0,inside+.06)
      const hits=ray.intersectObject(stone,false)
      assert.ok(hits.length>0,JSON.stringify({i,side,fraction,height}))
      assert.ok(Math.abs(hits[0].distance-inside)<.002,'inward projections would narrow the entrance')
      for(const hit of ray.intersectObjects(opaque,false)){
        assert.ok(Math.abs(hit.distance-hits[0].distance)>.002,'coplanar lobby wall')
      }
    }
  }
})

test('the 600-camera walk stays within the drawing and resource allowance',()=>{
  const seen=new Set(),v=new Vector3()
  let bytes=0,peak=0
  for(const m of kit.children){
    const g=m.geometry
    if(!seen.has(g)){
      seen.add(g)
      for(const a of Object.values(g.attributes))bytes+=a.array.byteLength
      bytes+=g.index?.array.byteLength??0
    }
    if(m.instanceMatrix)bytes+=m.instanceMatrix.array.byteLength+m.instanceColor.array.byteLength
    for(const t of Object.values(m.material))if(t?.isTexture&&!seen.has(t)){
      seen.add(t)
      bytes+=Math.ceil(t.image.width*t.image.height*4*(t.generateMipmaps?4/3:1))
    }
  }
  for(let i=0;i<600;i++){
    const f=i<300?i/299:1-(i-300)/299
    kit.update(v.set(1+f*137,1.74,-8.415),f,1-f)
    peak=Math.max(peak,kit.children.reduce((n,m)=>n+(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.count??1),0))
  }
  assert.ok(kit.children.length<=20) // one additional lettering batch in browsers
  assert.ok(peak<298970*1.04,peak)
  assert.ok(bytes<14589932+2*1024*1024,bytes)
})

test('both observed lobby pier openings are cut into the finish, with a paired service hatch beneath',()=>{
  for(const i of [0,2]){
    const [x,z]=podiumFront[i],[endX,endZ]=podiumFront[i+1]
    const step=new Vector3(endX-x,0,endZ-z),span=step.length()
    step.normalize()
    const out=new Vector3(-step.z,0,step.x)
    const {landing,start,end}=shops(span,i===0).find(r=>r.kind.startsWith('lobby'))
    const side=i===0?-1:1
    const centre=new Vector3(x,0,z).addScaledVector(step,landing.x+side*(end-start+landing.stone.width)*.25)
    function depth(height,offset){
      const origin=centre.clone().addScaledVector(out,.5).addScaledVector(step,offset)
      origin.y=height
      const ray=new Raycaster(origin,out.clone().negate(),0,.65)
      const hit=ray.intersectObjects(kit.children.filter(c=>!c.material.transparent),false)[0]
      assert.ok(hit,'the opening needs a dark, solid backing')
      return .5-hit.distance
    }
    const reveal=depth(2.83,.324)
    for(const [height,offset] of [[2.83,0],[.68,-.114],[.68,.114]]){
      const setback=reveal-depth(height,offset)
      assert.ok(setback>.025&&setback<.14,'expected a physical inset, got '+setback)
    }
  }
})

test('the lower street-facing band has independent tilted fanlights and fixed panes',()=>{
  let tilted=0,fixed=0
  for(const m of kit.children.filter(c=>['hang-kei-pane','hang-kei-life'].includes(c.name))){
    const a=m.instanceMatrix.array
    for(let i=0;i<m.count*16;i+=16){
      if(a[i+14]<-14||a[i+13]<4.4||a[i+13]>13.3||a[i]<.3)continue
      if(Math.abs(a[i+6])>.05)tilted++
      else fixed++
    }
  }
  assert.ok(tilted>=3&&fixed>tilted,JSON.stringify({tilted,fixed}))
})
