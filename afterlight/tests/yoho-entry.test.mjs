import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Vector3} from 'three'
import {gradedRoads} from '../src/world/street.ts'
import {createYoho} from '../src/roma/yoho.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const scene={buildings:city.buildings,roads:city.roads,altitude:gradedRoads(city.roads)}
function model(t,night=1){
  const hotel=createYoho(scene)
  t.after(()=>hotel.dispose())
  hotel.update(new Vector3(-1005.9,5.02,-205.12),night,night)
  hotel.updateMatrixWorld(true)
  const meshes=[]
  hotel.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  return (p,dir,reach)=>new Raycaster(p,dir,0,reach).intersectObjects(meshes,false)[0]
}

// World survey stations from the graded hotel approach. A positive normal
// points outwards from the glazing to the platform and the carriageway.
function station(x,z,nx,nz,level){
  const point=(s,h,d)=>new Vector3(x-nz*s+nx*d,level+h,z+nx*s+nz*d)
  const face=(cast,s,h)=>cast(point(s,h,.8),new Vector3(-nx,0,-nz),1.2)
  return {point,face,level}
}
const incline=station(-1013.21049,-201.72400,.15834546,-.98738377,5.2)
const landing=station(-1025.52767,-203.98224,.20952084,-.97780418,5.2)
const street=station(-990.95019,-175.56266,.96286032,-.27,0)
const up=new Vector3(0,1,0),down=new Vector3(0,-1,0)
test('only the level part of the upper drop-off has an entrance with a projecting illuminated sign',t=>{
  const cast=model(t)
  const rise=[]
  for(let i=-5;i<=5;i++){
    const s=i*.45
    const deck=cast(landing.point(s,.24,.18),down,.45)
    assert.ok(deck,'missing platform '+s)
    rise.push(landing.level-deck.point.y)
    const sign=landing.face(cast,s,3.82)
    assert.ok(sign?.object.material.emissiveMap&&sign.distance<.64,'no fascia over the landing '+s)
  }
  assert.ok(Math.max(...rise)<.05&&Math.min(...rise)>=-.005)
  for(let i=-24;i<=24;i++){
    const s=i*.24
    for(const h of [1.2,3.82]){
      const window=incline.face(cast,s,h)
      assert.ok(window&&window.distance>.693,'floating door or sign on incline '+[s,h,window?.distance])
    }
  }
  console.log('YOHO platform threshold, mm',rise.length,1000*Math.max(...rise))
})
test('the street lobby and landing have paired glass sliders in a recessed bronze portal at human scale',t=>{
  const cast=model(t,0)
  for(const entrance of [street,landing]){
    for(const side of [-1,1]){
      const door=entrance.face(cast,.67*side,1.62)
      const fixed=entrance.face(cast,2.09*side,1.62)
      const jamb=entrance.face(cast,2.91*side,1.62)
      assert.ok(door?.object.material.map&&fixed?.object.material.map)
      const recess=door.distance-fixed.distance
      assert.ok(recess>.075&&recess<.18,'sliding track '+[entrance.level,side,recess])
      assert.ok(jamb&&!jamb.object.material.map&&jamb.distance<.65,'missing bronze return')
      const head=cast(entrance.point(.67*side,1.77,.1),up,2)
      assert.ok(head&&head.distance>1&&head.distance<1.45,'door head not human scale')
    }
    const top=entrance.face(cast,1.2,3.92),lower=entrance.face(cast,1.2,3.36)
    assert.ok(top.object.material.emissiveMap&&lower.object.material.emissiveMap)
    assert.ok(top.uv.y>lower.uv.y,'separate bilingual rows')
  }
})
test('a folded star ceiling spans the ramp in daylight and rain without dropping into the bus envelope',t=>{
  // Ground coordinates along service way 1249374778; all stations are
  // deliberately checked against the highest (5.2 m) part of the ramp.
  const samples=[[-1008,-205.49],[-1015,-206.72],[-1021,-207.84],[-1027,-209.37],[-1031,-210.55]]
  for(const night of [0,1]){
    const cast=model(t,night),heights=[]
    let lights=0
    for(const [x,z] of samples){
      for(const offset of [-1.45,-.7,0,.7,1.45]){
        const hit=cast(new Vector3(x,6.8,z+offset),up,8)
        assert.ok(hit&&hit.point.y>9.7&&hit.point.y<11.51,'no suspended field at '+[x,z+offset,hit?.point.y])
        if(hit.object.material.emissiveMap&&hit.uv)lights++
        heights.push(hit.point.y)
      }
    }
    assert.ok(lights>=19,'the canopy needs a lit field, not just metal supports')
    assert.ok(Math.max(...heights)-Math.min(...heights)>.19)
    console.log('YOHO star ceiling',night,lights,Math.min(...heights),Math.max(...heights))
  }
})
test('the outer landing links the elevated kerb to the copper colonnade while clear of the lower drive',t=>{
  const cast=model(t)
  const lower=[]
  for(const [x,z] of [[-1005.6,-210.2],[-1015.6,-212.4],[-1026.1,-214.3]]){
    for(const offset of [0,1.85,3.75]){
      const a=cast(new Vector3(x,.12,z-offset),up,5.5)
      const b=cast(new Vector3(x,5.75,z-offset),down,4.25)
      assert.ok(a&&b,'missing outer apron '+[x,z-offset])
      assert.ok(a.point.y>2.2&&a.point.y<5,'headroom '+a.point.y)
      const thickness=b.point.y-a.point.y
      assert.ok(thickness>.3&&thickness<.6,'insubstantial or overlapping apron '+thickness)
      lower.push(a.point.y)
    }
  }
  console.log('YOHO outer apron',lower.length,Math.min(...lower))
})
test('each copper shaft carries raised staggered metalwork above the apron without growing into the lane',t=>{
  const cast=model(t,0)
  const shafts=[[-1003.5053,-215.5582],[-1014.8849,-218.8063],[-1026.6761,-220.4851]]
  const toward=new Vector3(-.435,0,-.9).normalize()
  for(const [x,z] of shafts){
    const profile=[]
    for(let i=0;i<=40;i++){
      const hit=cast(new Vector3(x,5.45+i*.15,z).addScaledVector(toward,-1),toward,.7)
      assert.ok(hit&&hit.distance>.33&&hit.distance<.55,'pier radius outside design envelope')
      profile.push(hit.distance)
    }
    const changes=profile.filter((d,i)=>i>0&&Math.abs(d-profile[i-1])>.023).length
    assert.ok(changes>9,'missing relief near '+[x,z,changes])
    console.log('YOHO copper shaft relief changes',x,changes)
  }
})
test('the outer platform disappears when the ramp under it has moved vertically',t=>{
  const altitude=new Map(scene.altitude)
  const inside=scene.roads.find(r=>r.id===1249374778)
  altitude.set(inside.nodes[6],1.3)
  const g=createYoho({...scene,altitude})
  t.after(()=>g.dispose())
  g.update(new Vector3(-1015,3,-213),1,0)
  g.updateMatrixWorld(true)
  const r=new Raycaster(new Vector3(-1015.6,.12,-215.4),up,0,5.5)
  assert.equal(r.intersectObject(g,true).length,0)
  assert.ok(g.claimed.has(1249374776))
})
test('the lane-facing kerb alternates amber and dark markers below the white rail',t=>{
  const cast=model(t,0),colors=[]
  // From the centre of the long uphill link look outwards, normal to it.
  const curb=new Vector3(.17272,0,-.98497).normalize()
  for(let k=0;k<58;k++){
    const f=.045+.91*k/57
    const p=new Vector3(-1005.9-14.2*f,3.354+1.513*f+.09,-205.12-2.49*f)
    const hit=cast(p,curb,2.3)
    assert.ok(hit&&hit.distance>2.16,'marking encroaches on the service lane')
    const c=hit.object.geometry.attributes.color,i=hit.face.a
    colors.push(c.getX(i)>.42&&c.getY(i)>.17&&c.getZ(i)<.08?'amber':
      Math.max(c.getX(i),c.getY(i),c.getZ(i))<.08?'dark':'plain')
  }
  const transitions=colors.filter((c,i)=>i&&c!==colors[i-1]).length
  assert.ok(!colors.includes('plain')&&transitions>12,'kerb contrast '+transitions)
  console.log('YOHO curb transitions',transitions)
})
test('each column jacket begins by its own sloping plinth rather than at one level floating above it',t=>{
  const cast=model(t,0)
  for(const [x,z] of [[-1003.5053,-215.5582],[-1014.8849,-218.8063],[-1026.6761,-220.4851]]){
    const toward=new Vector3(-.435,0,-.9).normalize()
    const start=new Vector3(x,5.8,z).addScaledVector(toward,-.83)
    const base=cast(start,down,4)
    assert.ok(base)
    const depths=[]
    for(let k=1;k<10;k++){
      start.y=base.point.y+.095*k
      depths.push(cast(start,toward,.56).distance)
    }
    assert.ok(Math.max(...depths)-Math.min(...depths)>.036,'bare shaft above '+base.point.y)
  }
})
test('incoming views see warm silver frontage and reflections, without retinting the lake side',t=>{
  const cast=model(t,0)
  const ratios=[]
  for(const side of [-1,1]){
    const glass=[]
    for(let i=0;i<15;i++){
      const p=street.point(i*1.13-3.44,14.27,side<0?19:-78)
      const hit=cast(p,new Vector3(.96286032*side,0,-.27*side),40)
      if(!hit?.object.material.map||!hit.uv)continue
      const c=hit.object.geometry.attributes.color,j=hit.face.a
      glass.push(c.getX(j)/c.getZ(j))
    }
    assert.ok(glass.length>=10,'foreground glass samples '+glass.length)
    ratios.push(glass.reduce((a,b)=>a+b)/glass.length)
  }
  assert.ok(ratios[0]>.95&&ratios[0]<1.8&&ratios[1]<.8,'front and lake R/B '+ratios)
  console.log('YOHO front and lake glass R/B',...ratios)
})
test('the glazed portals have a real display recess with side walls, columns and a counter behind the doors',t=>{
  const cast=model(t,0)
  const depth=[]
  for(const entrance of [landing,street]){
    const inside=(x,h,d)=>entrance.point(x,h,-d)
    const ray=(x,h)=>cast(inside(x,h,.24),inside(x,h,1.24).sub(inside(x,h,.24)).normalize(),3)
    const back=ray(0,1.67)
    assert.ok(back?.object.material.emissiveMap&&back.distance>1.5&&back.distance<2.8,'no recessed back wall')
    const low=ray(0,.78)
    assert.ok(low&&low.distance<back.distance-.48,'no foreground counter')
    for(const s of [-1,1]){
      const post=ray(s*2.13,1.67)
      assert.ok(post&&post.distance<back.distance-.7,'missing post behind the glazing')
      const p=inside(0,1.67,.55)
      const side=cast(p,inside(s,1.67,.55).sub(p).normalize(),3)
      assert.ok(side&&side.distance>2.7&&side.distance<2.98)
    }
    const floor=cast(inside(.3,1.67,.56),down,1.7)
    const soffit=cast(inside(.3,1.67,.56),up,1.7)
    assert.ok(floor&&soffit&&soffit.point.y-floor.point.y>2.95)
    depth.push(back.distance+.24)
  }
  console.log('YOHO display depth',...depth)
})
test('illuminated display stands are set behind the doors on alternate sides with a sloped face and a base',t=>{
  const cast=model(t,1)
  for(const [entry,side] of [[street,-1],[landing,1]]){
    const peek=(s,h)=>{
      const a=entry.point(1.64*s,h,-.18),b=entry.point(1.64*s,h,-1.18)
      return cast(a,b.sub(a).normalize(),1)
    }
    const low=peek(side,.76),high=peek(side,1.58),base=peek(side,.08)
    assert.ok(low?.object.material.emissiveMap&&high?.object.material.emissiveMap,'missing display inside '+entry.level)
    assert.ok(low.distance>.32&&high.distance>low.distance+.07,'screen must lean away from the doors')
    assert.ok(base&&!base.object.material.emissiveMap&&base.distance<low.distance,'missing stand')
    assert.equal(peek(-side,1.3),undefined)
  }
})
