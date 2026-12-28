import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {StreetNetwork,drivable} from '../src/world/network.ts'
import {refineAmaralApproach,refineMarineRoads} from '../src/world/marine-roads.ts'

const bytes=readFileSync(new URL('../public/macao.json.gz',import.meta.url))
const city=JSON.parse(gunzipSync(bytes))
const deck=22988070,neck=1463993665,northIn=183958886,northOut=173871927,southIn=241738665,southOut=138278270
const ids=[deck,neck,northIn,northOut,southIn,southOut,138278268,183749849,138278269,285688167]
const roads=city.roads.filter(r=>ids.includes(r.id))
const by=id=>roads.find(r=>r.id===id)
const ways=path=>path?.map(e=>e.road.id).filter((id,i,a)=>i===0||id!==a[i-1])
const legs=[
  [518454787,247812353,[northIn,neck,deck]],
  [247812353,1448225228,[deck,neck,northOut]],
  [594810780,1515997042,[neck,deck,southOut]],
  [1515997033,594810780,[southIn,deck,neck]]
]
const through=[
  [518454787,1515997023,[northIn,neck,deck,southOut,285688167]],
  [518454787,1515996968,[northIn,neck,deck,southOut,138278269]],
  [1515997027,1448225228,[138278268,southIn,deck,neck,northOut]],
  [1515997025,1448225228,[183749849,southIn,deck,neck,northOut]]
]

for(const refined of [false,true]){
  const graph=new StreetNetwork(refined?{...city,roads:refineAmaralApproach(refineMarineRoads(city.roads))}:city)
  for(const mode of ['bus','taxi'])test('Carvalho four access legs and all feeders, '+mode+', refined='+refined,()=>{
    assert.deepEqual(legs.map(([a,b])=>ways(graph.route(a,b,undefined,mode))),legs.map(row=>row[2]))
    for(const [a,b,expected] of through){
      const route=graph.route(a,b,undefined,mode)
      assert.deepEqual(ways(route),expected)
      for(let i=1;i<route.length;i++)assert.equal(route[i-1].to,route[i].from)
      assert.deepEqual(ways(graph.routeThrough([a,594810780,b],mode)),expected)
    }
  })
  test('motorcar stays on the alternative crossing after service trips, refined='+refined,()=>{
    for(const [a,b] of through){
      const path=graph.route(a,b)
      assert.ok(path?.length)
      assert.ok(path.every(e=>!ids.includes(e.road.id)))
      assert.deepEqual(ways(path),ways(graph.route(a,b,undefined,'motorcar')))
    }
    for(const mode of [undefined,'motorcar','bike','emergency','psv']){
      assert.ok(graph.route(594810780,247812353,undefined,mode)===null,'private path reached the deck')
      assert.notEqual(graph.nearestNode(by(deck).points[0],mode),247812353)
    }
    assert.equal(graph.nearestNode(by(deck).points[0],'taxi'),247812353)
    assert.ok(graph.edgesFrom(247812353).some(e=>e.road.id===deck))
    assert.ok(!drivable(by(northIn))&&!drivable(by(southOut)))
  })
}

test('one-way and turn restrictions are enforced after granting public transport access',()=>{
  const graph=new StreetNetwork(city)
  for(const mode of ['bus','taxi']){
    for(const r of roads.filter(r=>r.oneway)){
      assert.ok(graph.edgesFrom(r.nodes[0],undefined,mode).some(e=>e.road===r))
      assert.ok(!graph.edgesFrom(r.nodes.at(-1),undefined,mode).some(e=>e.road===r))
    }
    for(const [node,inId,outId] of [[594810780,northIn,neck],[594810780,neck,northOut],
                                   [247812353,southIn,deck],[247812353,deck,southOut]]){
      const r=by(inId),from=r.nodes[0]===node?r.nodes[1]:r.nodes.at(-2)
      const prev=graph.edgesFrom(from,undefined,mode).find(e=>e.to===node&&e.road===r)
      assert.ok(prev)
      assert.deepEqual(graph.edgesFrom(node,prev,mode).map(e=>e.road.id),[outId])
    }
  }
})

test('no special access without a matching source and intact roads',()=>{
  const local={meta:city.meta,roads,restrictions:city.restrictions}
  const edited=patch=>({...local,roads:roads.map(r=>r.id===northIn?{...r,...patch}:r)})
  for(const data of [{...local,meta:undefined},{...local,meta:{...city.meta,sha256:'other'}},
      {...local,meta:{...city.meta,asOf:'2026-12-26T00:00:00Z'}},edited({access:'private'}),
      edited({kind:'construction'}),edited({oneway:false}),edited({nodes:[777,...by(northIn).nodes.slice(1)]})]){
    const graph=new StreetNetwork(data)
    for(const mode of ['bus','taxi'])assert.equal(graph.route(518454787,247812353,undefined,mode),null)
  }
  for(const changed of [
    {...local,roads:[...roads,by(neck)]},{...local,roads:roads.filter(r=>r.id!==northOut)},
    {...local,restrictions:city.restrictions.filter(r=>r.id!==16013311)},
    {...local,restrictions:city.restrictions.map(r=>r.id===16013309?{...r,rule:'no_left_turn'}:r)},
    {...local,restrictions:city.restrictions.map(r=>r.id===16013312?{...r,except:'motorcar'}:r)}
  ]){
    const net=new StreetNetwork(changed)
    assert.ok(!net.edgesFrom(518454787,undefined,'taxi').some(e=>e.road.id===northIn))
  }
  const unrelated={...by(northIn),id:99999,nodes:[1,2],points:[[0,0],[3,4]]}
  const graph=new StreetNetwork({...local,roads:[...roads,unrelated]})
  assert.equal(graph.route(1,2,undefined,'bus'),null)
  assert.equal(graph.route(1,2,undefined,'taxi'),null)
})

test('ODbL supplement retains the ten original vehicle grants and signed directions',()=>{
  const text=readFileSync(new URL('../public/THIRD-PARTY.txt',import.meta.url),'utf8')
  const offer=JSON.parse(text.split('--- ODbL supplement / JSON ---\n')[1].split('\n')[0])
  assert.equal(offer.meta.sha256,city.meta.sha256)
  assert.deepEqual(new Set(Object.keys(offer.carvalhoAccess).map(Number)),new Set(ids))
  for(const r of roads){
    const {tags,version,editTime,nodes}=offer.carvalhoAccess[r.id]
    assert.ok(version>0&&Date.parse(editTime)<=Date.parse(city.meta.asOf))
    assert.deepEqual(nodes,r.nodes)
    assert.deepEqual(offer.carvalhoAccess[r.id].points,r.points)
    assert.equal(tags.access,'no')
    assert.equal(tags.psv,'yes')
    assert.equal(tags.bus,'yes')
    assert.equal(tags.taxi,'yes')
    assert.equal(tags.oneway,r.oneway?'yes':'no')
    assert.equal(tags.motor_vehicle??tags.access,r.access)
  }
})

for(const [why,patch] of [
  ['unknown PBF',{meta:{...city.meta,sha256:'other'}}],
  ['missing snapshot',{meta:undefined}],
  ['missing turn',{restrictions:city.restrictions.filter(r=>r.id!==16013311)}],
  ['edited entrance',{roads:roads.map(r=>r.id===northIn?{...r,access:'yes'}:r)}],
  ['truncated approach',{roads:roads.filter(r=>r.id!==southOut)}]
]){
  test('Carvalho '+why+' closes the deck itself to routing but keeps the physical edges',()=>{
    const data={meta:city.meta,roads,restrictions:city.restrictions,...patch}
    const graph=new StreetNetwork(data)
    assert.ok(graph.edgesFrom(247812353).some(e=>e.road.id===deck))
    for(const vehicle of [undefined,'motorcar','taxi','bus','unknown']){
      for(const [a,b] of [[594810780,247812353],[247812353,594810780],[8527090224,247812353],[518454787,594810780]]){
        assert.equal(graph.route(a,b,undefined,vehicle),null,why+' '+vehicle+' '+a+'→'+b)
      }
      assert.equal(graph.nearestNode(by(deck).points[0],vehicle),undefined)
    }
  })
}

test('changing only coordinates or an interpolated bridge node invalidates the whole service grant',()=>{
  const refined=refineAmaralApproach(refineMarineRoads(roads))
  const checks=[
    ...roads.map(r=>[roads,r.id,Math.floor(r.nodes.length/2),'point']),
    [refined,deck,3,'point'],[refined,deck,5,'synthetic'],[refined,neck,1,'point'],
    [refined,deck,8,'missing'],[refined,deck,1,'duplicated']
  ]
  const accepted=[]
  for(const [original,id,index,kind] of checks){
    const edited=structuredClone(original)
    const road=edited.find(r=>r.id===id)
    if(kind==='point')road.points[index][0]+=id===deck?1000:.01
    if(kind==='synthetic')road.nodes[index]=-9001
    if(kind==='missing'){road.nodes.splice(index,1);road.points.splice(index,1)}
    if(kind==='duplicated'){road.nodes.splice(index,0,-9002);road.points.splice(index,0,road.points[index])}
    const graph=new StreetNetwork({roads:edited,restrictions:city.restrictions,meta:city.meta})
    for(const mode of ['bus','taxi']){
      if(graph.edgesFrom(247812353,undefined,mode).some(e=>e.road.id===deck))accepted.push([mode,id,index,kind])
    }
  }
  assert.deepEqual(accepted,[])
})

test('a duplicate turn ID cannot grant a second choice at the landing',()=>{
  const grant=city.restrictions.find(r=>r.id===16013309)
  const extra={...grant,members:grant.members.map(([role,k,n])=>[role,k,role==='to'?northOut:n])}
  const graph=new StreetNetwork({meta:city.meta,roads,restrictions:[...city.restrictions,extra]})
  for(const mode of ['bus','taxi'])assert.equal(graph.route(518454787,247812353,undefined,mode),null)
})

test('offline credits preserve every published motion source alongside the Carvalho grant',()=>{
  const text=readFileSync('public/THIRD-PARTY.txt','utf8')
  const notice=readFileSync('design/hero/motion-credits.txt','utf8')
  assert.equal(text.split(notice).length,2)
  for(const source of ['Sam Lazarus','Quaternius','KinemIQ','Ian Mason','Male2_E10_BodyHookRight','Male2_G2_FrontKick',
    'Male2_E17_BlockMiddleHigh','Male2_E19_DodgeLeft','https://creativecommons.org/licenses/by/3.0/',
    'https://creativecommons.org/licenses/by/4.0/','https://creativecommons.org/publicdomain/zero/1.0/'])assert.ok(notice.includes(source),source)
  assert.equal(text.split('--- ODbL supplement / JSON ---\n').length,2)
  const grant=JSON.parse(readFileSync('design/roma/carvalho-access.json','utf8'))
  assert.deepEqual(JSON.parse(text.split('--- ODbL supplement / JSON ---\n')[1].split('\n')[0]),grant)
  assert.match(grant.meta.attribution,/OpenStreetMap contributors/)
  assert.match(grant.meta.licence,/ODbL 1.0/)
})
