import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Group,Matrix4} from 'three'
import {ContactPools} from '../src/render/ground-light.ts'
import {createStraits} from '../src/roma/straits-bridges.ts'
import {crossings,isMarineRoad,refineMarineRoads} from '../src/world/marine-roads.ts'
import {gradedRoads,surface} from '../src/world/street.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const roads=refineMarineRoads(city.roads),alt=gradedRoads(roads)
const elevated={roads:roads.filter(isMarineRoad),water:[],land:[]}

test('every crossing casts pools on its own graded carriageway, never on sea level',()=>{
 const spans=createStraits(elevated.roads,alt)
 const group=new Group(),p=new ContactPools(group),m=new Matrix4()
 try{
   assert.ok(spans.lamps?.length>200,'missing bridge light anchors')
   for(const id of Object.keys(crossings)){
     const lights=spans.lamps.filter(l=>l.deck.id===id)
     assert.ok(lights.length>=36,id)
     let slope=0
     for(const lamp of lights){
       const {deck,x,z,y}=lamp
       const road=surface(elevated,alt,x,z,deck.level)
       assert.equal(road.kind,'road')
       assert.ok(Math.abs(road.y-deck.level)<.015&&y-road.y>6&&y-road.y<11,id)
       const street={lamps:[lamp],obstacles:[]}
       p.begin(0,.5);p.street(street,[],[],lamp);p.end()
       assert.equal(p.spill.count,0)
       p.begin(1,0);p.street(street,[],[],lamp);p.end()
       assert.equal(p.spill.count,1)
       p.spill.getMatrixAt(0,m)
       const a=m.elements
       assert.ok(Math.abs(a[13]-road.y-.014)<.003)
       if(Math.abs(a[9])>.14)slope++
       for(const along of [-.072,.072]){
         const g=surface(elevated,alt,x+a[8]*along,z+a[10]*along,deck.level)
         assert.equal(g.kind,'road')
         assert.ok(Math.abs(a[13]+a[9]*along-.014-g.y)<.09,id+' grade mismatch at '+z)
       }
       p.begin(1,1);p.street(street,[],[],lamp);p.end()
       assert.equal(p.spill.count,2)
       p.begin(1,1);p.street(street,[],[],{x:x+350,z});p.end()
       assert.equal(p.spill.count,0)
     }
     assert.ok(slope>9,id+' should include slopes')
   }
 }finally{p.dispose();spans.dispose()}
 assert.equal(group.children.length,0)
 assert.equal(spans.lamps.length,0)
})
