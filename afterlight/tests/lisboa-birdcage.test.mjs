import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {PerspectiveCamera,Raycaster,Vector3} from 'three'
import {CityIndex} from '../src/world/index.ts'
import {napePreload} from '../src/world/district.ts'
import {gradedRoads} from '../src/world/street.ts'
import {createLisboaHotel} from '../src/roma/lisboa-hotel.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const {scenery}=napePreload(new CityIndex(city),gradedRoads(city.roads))
const x=-787.44,z=-332.09,tau=2*Math.PI
const shots=[
  ['lisboa-march',[-925.61,1.65,-328.22],[-825.88,12.78,-335.54],40.695272960172886],
  ['lisboa-wide',[-905.96,1.65,-338.53],[-808.74,21.01,-315.12],68.67842579184415],
]
function model(t,eye=shots[0][1],night=0){
  const g=createLisboaHotel(scenery),visible=[]
  t.after(()=>g.dispose())
  g.update(new Vector3(...eye),night,night)
  g.updateMatrixWorld(true)
  g.traverseVisible(o=>{if(o.isMesh)visible.push(o)})
  return visible
}
function cameraAt(eye,to,fov){
  const camera=new PerspectiveCamera(fov,4/3,.055,6200)
  camera.position.fromArray(eye);camera.lookAt(...to);camera.updateMatrixWorld()
  return camera
}
function projection(meshes,camera){
  const lip=[],tip=[],bowl=[],stars=[],cornice=[]
  for(const m of meshes){
    const {position:p,color:c}=m.geometry.attributes
    for(let i=0;i<p.count;i++){
      const h=p.getY(i),r=Math.hypot(p.getX(i)-x,p.getZ(i)-z)
      if(h<38||r>22.3)continue
      const {x:px,y:py}=new Vector3().fromBufferAttribute(p,i).project(camera)
      const vertex=[(px+1)*480,(1-py)*360]
      if(r>20.55&&h<48)lip.push(vertex)
      if(r<1&&h>59.9)tip.push(vertex)
      if(r<4.1&&h>54&&h<58.5&&c.getX(i)>1.7*c.getY(i))bowl.push(vertex)
      if(r>3.45&&h>56)stars.push(vertex)
      if(r>17.9&&r<20&&h>39.5&&h<43)cornice.push(vertex)
    }
  }
  const top=pts=>Math.min(...pts.map(p=>p[1]))
  const width=pts=>Math.max(...pts.map(p=>p[0]))-Math.min(...pts.map(p=>p[0]))
  const D=width(lip),H=top(lip)-top(tip)
  return {D,H,ratio:H/D,shoulder:(top(cornice)-top(tip))/D,bowl:width(bowl)/D,stars:width(stars)/D}
}
function radial(meshes,a,y,r=26,reach=10){
  const u=Math.cos(a),v=Math.sin(a)
  const ray=new Raycaster(new Vector3(x+r*u,y,z+r*v),new Vector3(-u,0,-v),0,reach)
  return ray.intersectObjects(meshes,false)[0]
}
for(const [key,eye,to,fov] of shots)test('the tall gilded crown clears a deeper fluted eave in the fixed '+key+' frame',t=>{
  const then=key==='lisboa-march'?293.91:187.93
  const predicted=projection(model(t,eye),cameraAt(eye,to,fov))
  t.diagnostic(JSON.stringify({key,...predicted}))
  assert.ok(Math.abs(predicted.D/then-1)<.03,'do not shrink the mapped hotel to correct the aspect')
  assert.ok(predicted.ratio>(key==='lisboa-march'?.216:.170),'flat crown '+predicted.ratio)
  assert.ok(predicted.bowl>.17&&predicted.bowl<.21&&predicted.stars>.26&&predicted.stars<.323)
})
test('folds roll upward with alternating lengths and stand clear of the recessed stone soffit',t=>{
  const meshes=model(t)
  const down=new Vector3(0,-1,0)
  const drop=(a,r)=>new Raycaster(new Vector3(x+r*Math.cos(a),46,z+r*Math.sin(a)),down,0,5.75).intersectObjects(meshes,false)[0]
  const crest=[],root=[],through=[]
  for(let i=0;i<88;i++){
    const a=tau*i/88
    const tip=drop(a,20.82),body=drop(a,18.99)
    assert.ok(tip&&body,'missing fold '+i)
    crest.push(tip.point.y);root.push(body.point.y)
    if(!drop(a+tau/176,20.82))through.push(i)
  }
  const lifts=crest.map((h,i)=>h-root[i])
  t.diagnostic(JSON.stringify({low:Math.min(...crest),high:Math.max(...crest),minLift:Math.min(...lifts),gaps:through.length}))
  assert.ok(Math.max(...crest)-Math.min(...crest)>.48&&Math.min(...lifts)>.91&&through.length>=84)
})

test('street views see the measured pitch of three-part white ceramic pilasters with deep bronze channels',t=>{
  // A probe starts just outside the drum. Further out, the existing
  // side wings hide two of the lower storeys from a radial observer.
  const meshes=model(t),stations=[],start=20.78
  for(let j=0;j<16;j++){
    const a=.092+j*tau/16
    for(const y of [14.17,26.12,37.29]){
      const hits=[-.82,-.416,0,.416,.82].map(s=>radial(meshes,a+Math.atan2(s,20.1),y,start))
      assert.ok(hits.every(Boolean),'missing ceramic profile')
      const radius=hits.map(h=>start-h.distance)
      for(const k of [0,2,4]){
        assert.ok(radius[k]>20&&radius[k]<20.61,'missing pilaster at '+[j,y,k,radius[k]])
        const hit=hits[k],col=hit.object.geometry.attributes.color
        assert.ok(col.getZ(hit.face.a)>.5,'low contrast ivory blade')
      }
      for(const k of [1,3]){
        const hit=hits[k],col=hit.object.geometry.attributes.color
        assert.ok(radius[k]<Math.min(radius[k-1],radius[k+1])-.32&&radius[k]>18.65,'flat channel '+radius)
        assert.ok(col.getY(hit.face.a)<.16,'fluting must be visibly recessed in shade')
      }
      if(y===26.12)stations.push(hits[2].point)
    }
  }
  for(const [key,eye,to,fov] of shots){
    const camera=cameraAt(eye,to,fov)
    const xs=stations.filter(v=>v.x<x-3).map(v=>(v.clone().project(camera).x+1)*480).sort((a,b)=>a-b)
    const gap=Math.max(...xs.slice(1).map((v,i)=>v-xs[i]))
    const ratio=gap/projection(meshes,camera).D
    t.diagnostic(JSON.stringify({key,pitch:gap,ratio}))
    assert.ok(ratio>.205&&ratio<.238)
  }
})

const bay=(j,s=.5)=>.092+(j+s)*tau/16
test('each of the ten round tower storeys has a recessed curtain and raised outer and inner casings',t=>{
  const draw=model(t)
  for(const j of [5,7,9]){
    const tiles=new Set()
    for(let k=0;k<10;k++){
      const y=9.79+(k+.55)*2.997
      const glass=radial(draw,bay(j,.54),y,20.88)
      assert.ok(glass?.object.material.map&&glass.uv,'missing room glass '+[j,k])
      assert.ok(glass.uv.y>.006&&glass.uv.y<.111&&glass.uv.x>.012&&glass.uv.x<.82,'no drawn curtain')
      tiles.add(Math.floor(glass.uv.x*10))
      const shadow=glass.object.geometry.attributes.uv1
      assert.ok(shadow.getX(glass.face.a)>.85,'room must not sample the bright enamel lettering')
      for(const u of [.166,.334,.666,.834]){
        const post=radial(draw,bay(j,u),y,20.88)
        assert.ok(post&&post.distance<glass.distance-.51,'missing standing reveal '+[j,k,u,post?.distance,glass.distance])
      }
    }
    assert.ok(tiles.size>=5,'repeated blind '+tiles.size)
    t.diagnostic(JSON.stringify({bay:j,tiles:tiles.size}))
  }
})
test('a scalloped porcelain eyebrow sweeps up and dips between the windows and the stone cap',t=>{
  const draw=model(t)
  for(const j of [4,6,7,8,11]){
    const top=[]
    for(const f of [-.76,-.5,-.27,0,.27,.5,.76]){
      const a=bay(j,.5+.35*f)
      const origin=new Vector3(x+20.11*Math.cos(a),41.19,z+20.11*Math.sin(a))
      const ray=new Raycaster(origin,new Vector3(0,-1,0),0,1.7)
      const hit=ray.intersectObjects(draw,false)[0]
      assert.ok(hit,'open edge below the curled roof '+[j,f])
      top.push(hit.point.y)
    }
    assert.ok(top[3]-top[0]>.35&&top[3]-top[6]>.35,'flat canopy '+top)
    assert.ok(Math.abs(top[0]-top[6])<.06)
  }
})

test('three small paired lights replace each dark shopfront strip below the drum',t=>{
  const meshes=model(t)
  for(const [x1,z1,x2,z2] of [[-807.78,-333.15,-807.79,-328.57],[-801.64,-317.09,-798.03,-314.64],[-788.26,-311.71,-783.65,-311.43]]){
    const dx=x2-x1,dz=z2-z1,n=Math.hypot(dx,dz)
    const normal=new Vector3(-dz/n,0,dx/n)
    const cast=(s,y)=>{
      const p=new Vector3(x1+s*dx,y,z1+s*dz).addScaledVector(normal,.71)
      return new Raycaster(p,normal.clone().negate(),0,1.05).intersectObjects(meshes,false)[0]
    }
    const samples=[]
    for(let i=0;i<72;i++)samples.push(Boolean(cast((i+.5)/72,8.25)?.object.material.map))
    const panes=samples.filter((yes,i)=>yes&&!samples[i-1]).length
    assert.equal(panes,6,'three windows with a standing mullion each '+[x1,z1,panes])
    for(const s of [1/6,3/6,5/6]){
      const mullion=cast(s,8.25),sill=cast(s,7.54),head=cast(s,9.06)
      assert.ok(mullion&&sill&&head&&Math.max(sill.distance,head.distance)<mullion.distance-.036)
    }
  }
})

test('the outer eave lamps face the road and light its folded underside without sealing the gaps',t=>{
  const lit=model(t,shots[0][1],1),off=model(t),up=new Vector3(0,1,0)
  for(let i=0;i<88;i+=3){
    const a=tau*i/88
    const ray=new Raycaster(new Vector3(x+20.65*Math.cos(a),40,z+20.65*Math.sin(a)),up,0,4)
    const lamp=ray.intersectObjects(lit,false)[0],stone=ray.intersectObjects(off,false)[0]
    assert.ok(lamp?.object.material.isMeshBasicMaterial&&stone?.object.material.isMeshStandardMaterial,'light hidden behind the ceramic')
    assert.ok(stone.distance-lamp.distance>.01&&stone.distance-lamp.distance<.12)
    const c=lamp.object.geometry.attributes.color,j=lamp.face.a
    assert.ok(c.getZ(j)>c.getX(j)*1.25,'blue white eave')
  }
})
test('enamel arcs carry separate cool and rose lantern channels on the hotel atlas, without lighting ordinary brass',t=>{
  const lit=model(t,shots[0][1],1),day=model(t)
  const atlas=lit.find(o=>o.material.map&&o.material.emissiveMap).material.emissiveMap
  const channels=new Set()
  for(const s of [.252,.748])for(const k of [1,4,6,8]){
    const sample=m=>radial(m,bay(7,s),9.79+2.997*k+.36,20.82)
    const on=sample(lit),off=sample(day)
    assert.ok(on&&off&&on.distance<1.11)
    assert.ok(on.object.material.emissiveMap===atlas,'new or missing light texture')
    assert.ok(on.object.material.emissiveIntensity>.9&&off.object.material.emissiveIntensity===0)
    const mask=on.object.geometry.attributes.uv1
    channels.add(Math.round(mask.getY(on.face.a)*512))
    assert.ok(mask.getX(on.face.a)>.81&&mask.getX(on.face.a)<.84)
    let dark=0
    for(let i=0;i<mask.count;i++)if(mask.getX(i)>.94)dark++
    assert.ok(dark>2000,'ordinary metal must have a separate unlit sample')
  }
  assert.equal(channels.size,2)
})
test('the bowed ledge projects beyond both casings, with a rolled centre and shaded underside',t=>{
  const m=model(t)
  for(const j of [5,7,10])for(const k of [1,5,8]){
    const h=9.79+k*2.997
    const centre=radial(m,bay(j,.5),h+.24,20.93)
    const end=radial(m,bay(j,.322),h+.24,20.93)
    assert.ok(centre.distance<end.distance-.21,'shallow or sunken sill')
    const a=bay(j,.5),eye=new Vector3(x+19.63*Math.cos(a),h-.1,z+19.63*Math.sin(a))
    const soffit=new Raycaster(eye,new Vector3(0,1,0),0,.35).intersectObjects(m,false)[0]
    assert.ok(soffit&&soffit.point.y>h+.09,'open sill')
  }
})
test('the broad side faces on the fluted columns stay shaded at the oblique hotel approach',t=>{
  const m=model(t),shades=[]
  for(const j of [4,5,7,8,10]){
    const a=bay(j,0),u=Math.cos(a),v=Math.sin(a)
    const side=new Vector3(-v,0,u)
    for(const s of [-1,1])for(const direction of [-1,1]){
      const from=new Vector3(x+19.91*u,23.65,z+19.91*v).addScaledVector(side,s*.4)
      const hit=new Raycaster(from,side.clone().multiplyScalar(direction),0,.313).intersectObjects(m,false)[0]
      assert.ok(hit?.distance>.10&&hit.distance<.29)
      const shade=hit.object.geometry.attributes.color.getY(hit.face.a)
      shades.push(shade)
      assert.ok(shade>.25&&shade<.49,'side wall washes out the recessed opening '+shade)
    }
  }
  t.diagnostic(JSON.stringify({sideFaces:shades.length,min:Math.min(...shades),max:Math.max(...shades)}))
})
