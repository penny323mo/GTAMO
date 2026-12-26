import {test} from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {AtlasPlane,ports,routePoints,landing} from '../src/world/atlas.ts'
import {StreetNetwork} from '../src/world/network.ts'
import {CityIndex,contains} from '../src/world/index.ts'
import {distance} from '../src/world/types.ts'
import {gradedRoads,surface} from '../src/world/street.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const graph=new StreetNetwork(city),index=new CityIndex(city),heights=gradedRoads(city.roads)
test('north-up transformation is stable when zooming or panning with phone coordinates',()=>{
 const plane=new AtlasPlane(355,400)
 for(const stop of ports){
  const xy=plane.screen(stop.point)
  assert.ok(xy[0]>0&&xy[0]<355&&xy[1]>0&&xy[1]<400)
  assert.ok(distance(plane.metric(xy),stop.point)<.001)
 }
 const anchor=[21,118],world=plane.metric(anchor)
 plane.zoom(3.8,anchor)
 assert.ok(distance(world,plane.metric(anchor))<.001)
 plane.move(-10,26)
 assert.ok(distance(world,plane.metric([11,144]))<.001)
 assert.ok(plane.screen([.37578334,-.92670755])[1]<plane.screen([0,0])[1])
})
test('drive lines include the true last road node and never splice an off-road pin',()=>{
 const a=[1,2],b=[2,3],c=[4,8]
 assert.deepEqual(routePoints([{a,b},{a:b,b:c}]),[a,b,c])
 assert.equal(routePoints(null),null)
 assert.deepEqual(routePoints([]),[])
})
test('game express stops correspond to real OSM anchors with legal directed paths from Roma',()=>{
 assert.ok(ports.length>=6)
 for(const stop of ports){
  if(stop.stopId)assert.deepEqual(city.stops.find(s=>s.id===stop.stopId)?.p,stop.point,stop.zh)
  const path=graph.route(graph.nearestNode(ports[0].point),graph.nearestNode(stop.point))
  assert.ok(path,stop.zh)
  for(let i=1;i<path.length;i++)assert.equal(path[i-1].to,path[i].from)
  if(stop.point[1]>3000)assert.ok(path.some(e=>e.road.bridge),stop.zh)
 }
})
test('foot landings reject water, walls, all blocked capsules and fall back near real stops',()=>{
 for(const port of ports){
   const d=index.select(...port.point,220)
   const p=landing(d,heights,port.point,()=>true)
   assert.ok(p&&distance(p,port.point)<18,port.zh)
   assert.ok(!d.buildings.some(b=>contains(...p,b.points)),port.zh)
   assert.notEqual(surface(d,heights,...p,0).kind,'sea')
   assert.equal(landing(d,heights,port.point,()=>false),null)
 }
 assert.equal(landing({roads:[],land:[],water:[],buildings:[]},new Map(),[0,0],()=>true),null)
})
