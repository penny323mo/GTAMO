import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Raycaster,Texture,Vector3} from 'three'
import {createRomaRoad} from '../src/roma/road.ts'
import {walkFloor} from '../src/world/walks.ts'
import {markingLayout} from '../src/roma/marking-layout.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const road=city.roads.find(r=>r.id===770557476)
const [cx,cz]=road.points[road.nodes.indexOf(9763200073)]

test('Roma turns the corner at both offices and lowers the east pavement at the actual garden crossing',()=>{
 assert.equal(cz,36.37)
 const tex=new Texture(),slab={color:tex,arm:tex,normal:tex}
 const street=createRomaRoad({slab,road:slab},true)
 try{
  street.updateMatrixWorld(true)
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),.01,1.2)
  const sample=(x,z,h)=>{
    const loc=[x,z].join(',')
    const y=walkFloor(x,z)
    if(h!==undefined)assert.ok(Math.abs(y-h)<.001,'wrong level at '+loc+' → '+y)
    const hit=(ray.ray.origin.set(x,1,z),ray.intersectObjects(street.children,false)[0])
    assert.ok(hit&&Math.abs(hit.point.y-y)<.008,'mesh and shoes part at '+loc)
  }
  for(let i=0;i<94;i++){
    sample(-140.63,-9-i*.232,.105)
    sample(-140.63,5.67+i*.365,.105)
  }
  for(const z of [-26,-20,16,22,29.4])sample(-143.44,z,0)
  for(const z of [-11,7.1,33.89,39.1])sample(-144.21,z,.105)
  for(let i=0;i<=28;i++){
    const x=cx+road.width*.5+.06+i*.084
    sample(x,cz,i<=1?0:i>16?.105:undefined)
  }
  for(const z of [cz-2.6,cz+2.6])sample(cx+road.width*.5+.36,z,.105)
 }finally{street.dispose();tex.dispose()}
})

test('drivers entering from the square see lane arrows and pedestrians get the street name at this end too',()=>{
 const old=markingLayout(),today=markingLayout(true)
 assert.equal(old.signs.filter(s=>s.x<0).length,0)
 for(const kind of ['straight','street'])assert.ok(today.signs.some(s=>s.x< -130&&s.kind===kind))
 for(const first of ['left','right']){
   const a=today.paint.filter(s=>s.id.startsWith('west-turn-'+first+'-'))
   assert.ok(a.length>=2)
   for(const p of a.flatMap(s=>s.points)){
     assert.ok(p[0]>-134&&p[0]<-124)
     assert.ok(p[1]>-5.86&&p[1]<.62)
   }
 }
})
