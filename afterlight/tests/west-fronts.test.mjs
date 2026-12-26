import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {createWestDistrict} from '../src/roma/west-district.ts'
import {westFootprints,wynnPodium} from '../src/roma/west-anchors.ts'
import {edge,edges,locate} from '../src/roma/sightline-kit.ts'

const starPlan=westFootprints[422413329].points
const star=edge(starPlan[8],starPlan[3]),north=edges(starPlan)[8]
const wynn=edges(wynnPodium),corner=wynn[30],lake=wynn[18]
const sea=edges(westFootprints[192179915].points)[7]
function visit(name,f,fn){
  const group=createWestDistrict([])
  const [x,z]=locate(f,f.l*.5,27)
  group.update(new Vector3(x,1.71,z),.2,.1)
  group.updateMatrixWorld(true)
  const meshes=[]
  group.getObjectByName('west:'+name).traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
  const cast=(u,y,d,dir)=>{
    const [x,z]=locate(f,u,d)
    return new Raycaster(new Vector3(x,y,z),dir,0,48).intersectObjects(meshes,false)[0]
  }
  const toward=new Vector3(f.v,0,-f.u),up=new Vector3(0,1,0)
  const front=(u,y)=>{
    const hit=cast(u,y,12,toward)
    assert.ok(hit,name+' missing wall '+u+','+y)
    return {depth:12-hit.distance,pane:hit.object.material.name==='glass',normal:hit.face.normal}
  }
  const soffit=(u,d)=>cast(u,1.72,d,up)?.point.y??0
  try{fn(front,soffit)}finally{group.dispose()}
}

test('StarWorld uses a deep shadowed through-bay below a projecting ceiling and a turned glazed corner',()=>{
  visit('star',star,(front,soffit)=>{
    let inset=0,piers=0,covered=0
    for(let i=0;i<55;i++){
      const x=34.12+i*.79
      const a=front(x,1.92)
      if(a.pane&&a.depth< -2)inset++
      if(a.depth>-.44)piers++
      const roof=soffit(x,1.44)
      if(roof>4.45&&roof<7.2)covered++
    }
    assert.ok(inset>=31,'set-back glazing '+inset)
    assert.ok(piers>=4&&piers<=18,'spaced supports '+piers)
    assert.ok(covered>=49,'projecting soffit '+covered)
  })
  visit('star',north,front=>{
    const faces=Array.from({length:16},(_,k)=>front(north.l-.55-k*.61,7.83))
    assert.ok(faces.filter(x=>x.pane&&x.depth>.23).length>=11,'turning corner')
  })
})

test('Wynn corner resolves two raised mouldings, a recessed door, a projecting curved hood and a sloping crown',()=>{
  visit('wynn',corner,(front,soffit)=>{
    const x=corner.l*.5
    const glass=front(x+.54,1.86)
    assert.ok(glass.pane&&glass.depth<-.76,'door beyond measured face '+JSON.stringify(glass))
    const hood=soffit(x,2.77)
    assert.ok(hood>4.4&&hood<7.4,'corner hood '+hood)
    const samples=Array.from({length:95},(_,i)=>front(x+.06,8.04+i*.057).depth)
    const bands=samples.filter((z,i)=>z>.43&&(!i||samples[i-1]<=.43)).length
    assert.ok(bands>=2,'two individual projecting fillets '+bands)
    assert.ok(samples.slice(0,12).some(z=>z<-.1),'dark inset fan pane')
    const roof=front(x,31.48)
    assert.ok(Math.abs(roof.normal.y)>.12&&Math.abs(roof.normal.y)<.99,'hipped roof')
  })
})

test('Wynn lake-side reception has a covered arrival at road level and a central glazed recess',()=>{
  visit('wynn',lake,(front,soffit)=>{
    const x=lake.l*.5
    assert.ok(soffit(x,6.45)>4.6,'deep arrival roof')
    const panel=front(x+.54,1.97)
    assert.ok(panel.pane&&panel.depth< -1.68,'foyer behind arcade')
    assert.ok(front(x+.38,10.43).pane,'upper fanlight')
    assert.ok(soffit(x+14,6.45)<soffit(x,6.45),'curved set-back ends')
  })
})

test('MGM south arrival lines up beneath the tower and admits a vehicle under a curved canopy',()=>{
  const x=69.76
  visit('mgm',sea,(front,soffit)=>{
    const samples=Array.from({length:37},(_,i)=>front(x-9.51+i*.53,1.78))
    assert.ok(samples.filter(hit=>hit.pane&&hit.depth<-1.8).length>=23,'recessed South lobby glass')
    const y=soffit(x,9.72)
    assert.ok(y>4.72&&y<7.9,'covered arrival with clearance '+y)
    assert.equal(soffit(x+19,9.72),0)
    assert.ok(front(x+4.2,12).pane,'double height curtain wall')
    const flanks=Array.from({length:21},(_,i)=>front(x+15+i*.43,11.19).depth)
    assert.ok(Math.max(...flanks)-Math.min(...flanks)>1.61,'folded projecting cladding')
  })
})

test('MGM entrance roof follows mapped way 605485398 with an unobstructed open drop-off',async()=>{
  const {readFileSync}=await import('node:fs')
  const {gunzipSync}=await import('node:zlib')
  const {westCanopyIds,westIds}=await import('../src/roma/west-district.ts')
  const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
  const roof=city.buildings.find(b=>b.id===605485398)
  assert.equal(roof.kind,'roof')
  assert.deepEqual(westCanopyIds,[roof.id])
  assert.equal(westIds.includes(roof.id),false)
  const g=createWestDistrict(city.buildings),camera=new Vector3(-558,1.72,254)
  try{
    g.update(camera,0,0)
    g.updateMatrixWorld(true)
    const meshes=[]
    g.getObjectByName('west:mgm').traverseVisible(m=>{if(m.isMesh)meshes.push(m)})
    assert.equal(roof.points.length,21)
    for(const [x,z] of roof.points){
      const eye=new Vector3(x*.95-558.6*.05,1.72,z*.95+242.7*.05)
      const hit=new Raycaster(eye,new Vector3(0,1,0),0,9).intersectObjects(meshes,false)[0]
      assert.ok(hit?.point.y>4.8&&hit.point.y<8.5,'open roof at '+x+','+z)
    }
    for(let x=-571;x< -546;x+=.5){
      const cars=new Raycaster(new Vector3(x,2.3,256),new Vector3(0,0,-1),0,20)
      assert.equal(cars.intersectObjects(meshes,false).length,0,'barrier at '+x)
    }
  }finally{g.dispose()}
})
