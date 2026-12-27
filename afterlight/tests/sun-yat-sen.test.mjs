import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Color,Matrix4,Quaternion,Raycaster,Texture,Vector3} from 'three'
import {CityIndex,contains} from '../src/world/index.ts'
import {napePreload,selectView} from '../src/world/district.ts'
import {gradedRoads,makeKernel,surface} from '../src/world/street.ts'
import {Motor} from '../src/sim/motor.ts'
import {Physics} from '../src/sim/physics.ts'
import {Avenue} from '../src/render/avenue.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city),altitude=gradedRoads(city.roads)
const view=(x=-460.2,z=247.4)=>selectView(index,altitude,{x,z,id:1})
const here=view(),centre=[-460.2,247.4]
const points=[[-468.83,244.67],[-451.62,240.40],[-451.57,250.27],[-468.79,254.25]]
const ways=[708079737,562893032,708079739,562893033]
const floor=(v,x,z)=>surface(v.district,v.altitude,x,z,0)

test('Sun Yat-Sen × 24 de Junho has a continuous road deck only at the intact mapped junction',()=>{
  const {district,altitude}=here
  const road=district.roads.find(r=>r.id===ways[0])
  assert.deepEqual(floor(here,...centre),{kind:'road',y:0})
  for(let x=-468;x<=-452;x+=.5)for(let z=241;z<255;z+=.5){
    if(!contains(x,z,points))continue
    const g=floor(here,x,z)
    assert.equal(g.kind,'road',[x,z].join(','))
    assert.equal(g.y,0)
  }
  assert.equal(floor(here,-460.2,236).kind,'land','keep the northern median')
  for(const patch of [undefined,{bridge:true},{oneway:false},{layer:1},{width:8},
    {nodes:[4051774595,1]},{points:[[-468.83,243.67],[-451.62,240.4]]}]){
    const roads=district.roads.flatMap(r=>r===road?(patch?[{...r,...patch}]:[]):r)
    assert.equal(surface({...district,roads},altitude,...centre,0).kind,'land',JSON.stringify(patch))
  }
  assert.equal(surface(district,new Map(altitude).set(4051774595,2),...centre,0).kind,'land')
})

const kernel=await makeKernel(readFileSync('public/ribbon.wasm'))
function mat(){
  const t=new Texture()
  t.userData.sharedSurface=true
  return {color:t,arm:t,normal:t}
}
const materials={road:mat(),slab:mat(),walk:mat()}
function pave(v,inspect){
  const street=new Avenue(v,kernel,materials)
  try{
    street.updateMatrixWorld(true)
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2)
    const asphalt=street.children.filter(o=>o.isMesh&&o.material.map===materials.road.color)
    const deck=(x,z)=>{
      ray.ray.origin.set(x,1,z)
      return ray.intersectObjects(asphalt,false)[0]
    }
    return inspect(street,deck)
  }finally{street.dispose()}
}
test('the rendered carriageway closes the hole in the four native road ribbons without bridging the median',()=>{
  pave(here,(_,deck)=>{
    for(const [x,z] of [centre,[-459,246.3],[-463.7,249.4],[-455.2,245.1],[-465,249],[-460,251]]){
      const hit=deck(x,z)
      assert.ok(hit,'missing asphalt at '+[x,z])
      assert.ok(hit.point.y>=-.012&&hit.point.y<=-.007&&hit.face.normal.y>.99)
      assert.ok(hit.object.receiveShadow)
    }
    assert.equal(deck(-460.2,236),undefined)
  })
})

function furniture(street){
  const items=[],m=new Matrix4(),p=new Vector3(),q=new Quaternion(),s=new Vector3(),c=new Color()
  for(const o of street.children){
    if(!o.isInstancedMesh)continue
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m)
      m.decompose(p,q,s)
      if(Math.hypot(p.x-centre[0],p.z-centre[1])>27)continue
      o.getColorAt(i,c)
      const corners=[]
      for(const x of [-.5,.5])for(const z of [-.5,.5]){
        const point=new Vector3(x,0,z).applyMatrix4(m)
        corners.push([point.x,point.z])
      }
      items.push({color:c.getHex(),x:p.x,z:p.z,y:p.y,w:s.x,d:s.z,corners})
    }
  }
  return items
}
test('no false kerb or ordinary lane line bisects the junction and all approaching crosswalks remain',()=>{
  const d=here.district
  const partial={...here,district:{...d,roads:d.roads.filter(r=>r.id!==562893032)}}
  const old=pave(partial,furniture),current=pave(here,furniture)
  const inside=items=>items.filter(p=>contains(p.x,p.z,points)&&[0xb0ada5,0xf7c555,0xeeeae1].includes(p.color))
  const crossings=items=>items.filter(p=>p.color===0xebece2)
  assert.equal(inside(old).filter(p=>p.color===0xb0ada5).length,2)
  assert.equal(inside(current).length,0)
  assert.equal(crossings(current).length,45)
  assert.deepEqual(crossings(current),crossings(old))
  assert.ok(d.lights.some(q=>q.id===2917006396))
})

const net=items=>items.filter(p=>p.color===0xffc322)
test('15 cm yellow tape runs in both diagonal directions, clipped to the clear part of the four approaches',()=>{
  pave(here,(street,deck)=>{
    const tape=net(furniture(street))
    assert.ok(tape.length>=20&&tape.length<40,'expected a bounded yellow box, got '+tape.length+' lines')
    const angle=Math.atan2(-4.27,17.21)
    let positive=0,negative=0
    for(const s of tape){
      assert.ok(Math.abs(s.d-.15)<.0001&&s.w>.15)
      assert.ok(s.y>.001&&s.y<.01)
      const [[ax,az],,[bx,bz]]=s.corners
      const skew=Math.sin(2*(Math.atan2(bz-az,bx-ax)-angle))
      if(skew>.998)positive++
      if(skew<-.998)negative++
      for(const [x,z] of s.corners){
        assert.ok(x>=-473.4&&x<=-449.1&&z>=236.75&&z<=258.33,'escaped junction '+[x,z])
        assert.ok(z>=242.68-.2481*(x+473.288)&&z<=258.36-.2311*(x+473.223),'paint on verge')
        assert.ok(deck(x,z),'paint not supported by asphalt '+[x,z])
      }
    }
    assert.ok(positive>=9&&negative>=9)
    assert.equal(tape.length-positive-negative,4,'four perimeter markings')
  })
})

test('the same markings survive a resident handover, disappear on an incomplete view and return once',()=>{
  const {resident}=napePreload(index,altitude)
  const expected=pave(here,s=>net(furniture(s)))
  for(const v of [resident,view(-476.16,399.74),view(-460.334,381.08),here]){
    let disposed=0
    pave(v,(s,deck)=>{
      const g=deck(...centre).object.geometry
      g.addEventListener('dispose',()=>disposed++)
      s.weather(.9,.55,new Vector3(v.x,1.8,v.z))
      assert.deepEqual(net(furniture(s)),expected)
      assert.ok(deck(...centre).object.material.roughness<.5)
    })
    assert.equal(disposed,1)
  }
  for(const v of [view(-715,247),view(-239,247)]){
    pave(v,(s,deck)=>{
      assert.equal(net(furniture(s)).length,0)
      assert.equal(deck(...centre),undefined)
    })
  }
  assert.deepEqual(pave(view(),s=>net(furniture(s))),expected)
})

test('the real avenue loads one solid west island with the junction and releases it on departure',()=>{
  const {resident}=napePreload(index,altitude)
  for(const v of [resident,here,view(-445.5,255),view(-476.16,399.74),here]){
    let freed=0
    pave(v,s=>{
      const islands=s.children.filter(o=>o.name==='Sun Yat-Sen · median nose')
      assert.equal(islands.length,1,'missing or duplicated traffic island')
      const root=islands[0]
      assert.equal(root.children.length,3)
      assert.ok(s.obstacles.some(o=>Math.hypot(o.x-root.position.x,o.z-root.position.z)<.3&&o.height>=.5))
      for(const mesh of root.children){
        mesh.geometry.addEventListener('dispose',()=>freed++)
        mesh.material.addEventListener('dispose',()=>freed++)
      }
    })
    assert.equal(freed,6)
  }
  const incomplete={...here,district:{...here.district,roads:here.district.roads.filter(r=>r.id!==ways[1])}}
  for(const v of [view(-239,247),incomplete])pave(v,s=>assert.equal(s.getObjectByName('Median · keep left'),undefined))
})

test('vehicles can drive through both directions of Sun Yat-Sen on the original one-way approaches',async()=>{
  await Physics.init()
  const physics=new Physics()
  try{
    pave(here,street=>{
      physics.replace(street.obstacles)
      for(const [a,b] of [[points[0],points[1]],[points[2],points[3]]]){
        const yaw=Math.atan2(b[0]-a[0],b[1]-a[1])
        for(const kind of ['car','bike','bus']){
          const car=new Motor(physics,kind,a[0]-6*Math.sin(yaw),a[1]-6*Math.cos(yaw),yaw)
          car.seated=true
          for(let i=0;i<360&&car.distance<30;i++){
            car.step({forward:1},1/60,here)
            const g=floor(here,car.x,car.z)
            assert.ok(g.kind==='road'&&g.y===0)
          }
          assert.ok(car.distance>=30&&car.damage===0)
        }
      }
    })
  }finally{physics.dispose()}
})
