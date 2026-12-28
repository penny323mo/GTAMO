import type {City,Point,Road,RoadGraph} from './types.ts'
import {refineMarineRoads} from './marine-roads.ts'

// © OpenStreetMap contributors, ODbL 1.0. The ten carvalhoAccess records
// in THIRD-PARTY.txt have access=no and explicit bus=yes, taxi=yes, psv=yes.
// Do not infer access on other closed roads or on a newer map.
const source='6e71567d04fb55ea667bf888b5b48dd37f9074f6d6e4afcd6f952420bf8ff175'
// [OSM node, x, z] in the same projected metres as macao.json.gz.
const ways=new Map<number,[number,number,number][]>([
  [22988070,[
    [247812353,-1367.19,2323.77],
    [11002967664,-1366.37,2319.24],
    [2932762615,-1201.37,1413.44],
    [2932762617,-1006.96,346.27],
    [8527090224,-930.64,-72.62]
  ]],
  [1463993665,[
    [8527090224,-930.64,-72.62],
    [594810780,-922.2,-121.0]
  ]],
  [183958886,[
    [518454787,-868.07,-196.05],
    [1846255138,-886.65,-177.95],
    [1846255124,-898.88,-163.08],
    [4068275839,-910.35,-146.09],
    [7040633559,-915.9,-136.09],
    [11002967676,-919.51,-128.97],
    [594810780,-922.2,-121.0]
  ]],
  [173871927,[
    [594810780,-922.2,-121.0],
    [11002967665,-922.23,-129.27],
    [12771228450,-922.91,-133.06],
    [7040633558,-923.71,-137.51],
    [4068275838,-926.26,-149.61],
    [247812410,-931.66,-167.05],
    [1942370497,-938.21,-182.79],
    [3007408114,-943.16,-192.99],
    [1448225228,-950.67,-209.17]
  ]],
  [138278270,[
    [247812353,-1367.19,2323.77],
    [7040633555,-1369.9,2336.63],
    [7040633557,-1370.54,2345.07],
    [1758263129,-1370.64,2353.92],
    [1515997042,-1370.01,2370.75]
  ]],
  [241738665,[
    [1515997033,-1407.03,2371.7],
    [6687785659,-1400.42,2368.59],
    [1515997040,-1394.43,2364.77],
    [6687785658,-1386.77,2358.65],
    [1515997043,-1380.49,2350.53],
    [7040633554,-1376.09,2342.02],
    [4009599339,-1372.11,2334.53],
    [247812353,-1367.19,2323.77]
  ]],
  [138278268,[
    [1515997027,-1465.49,2370.1],
    [3283791345,-1446.25,2372.42],
    [1515997029,-1434.48,2374.26],
    [11002967677,-1417.11,2374.12],
    [1515997033,-1407.03,2371.7]
  ]],
  [138278269,[
    [1515997042,-1370.01,2370.75],
    [11002967668,-1364.37,2392.08],
    [6687785665,-1360.72,2402.67],
    [1758263208,-1355.1,2414.53],
    [1515997024,-1347.46,2427.59],
    [1515996968,-1323.33,2462.56]
  ]],
  [183749849,[
    [1515997025,-1437.64,2382.44],
    [1515997033,-1407.03,2371.7]
  ]],
  [285688167,[
    [1515997042,-1370.01,2370.75],
    [1515997023,-1371.12,2417.88]
  ]]
])

function samePath(r:Road,controls:[number,number,number][]){
  const nodes=controls.map(c=>c[0]),points=controls.map(([,x,z]):Point=>[x,z])
  // Recreate the one permitted refinement from the trusted centre line.
  // Never accept arbitrary points merely because they use negative IDs.
  const expected=r.bridge&&r.nodes.length!==nodes.length
    ?refineMarineRoads([{...r,nodes,points}])[0]:{nodes,points}
  return r.nodes.length===expected.nodes.length&&r.points.length===r.nodes.length&&
    expected.nodes.every((n,i)=>r.nodes[i]===n&&r.points[i]?.[0]===expected.points[i][0]&&r.points[i]?.[1]===expected.points[i][1])
}

const turns=[
  [16013309,'only_straight_on',183958886,594810780,1463993665],
  [16013310,'no_u_turn',1463993665,594810780,1463993665],
  [16013311,'no_u_turn',22988070,247812353,22988070],
  [16013312,'only_straight_on',241738665,247812353,22988070]
] as const

// The route exclusion survives an unrecognised or incomplete extract.
// A matching snapshot can grant access to service vehicles only.
export const carvalhoWay=(id:number)=>ways.has(id)

export type RouteGraph=RoadGraph & Partial<Pick<City,'meta'>>
export type RouteVehicle='motorcar'|'bus'|'taxi'

export function carvalhoServiceRoads({meta,roads,restrictions}:RouteGraph):Set<Road>{
  const matched=new Set<Road>()
  if(meta?.asOf!=='2026-12-25T21:21:35Z'||!('sha256' in meta)||meta.sha256!==source)return matched
  const seen=new Set<number>()
  for(const r of roads){
    const nodes=ways.get(r.id)
    if(!nodes)continue
    const deck=r.id===22988070,neck=r.id===1463993665,link=r.id===138278268||r.id===138278269
    if(seen.has(r.id)||r.kind!==(link?'primary_link':'secondary')||r.tunnel||r.bridge!==deck||
       r.layer!==(deck?2:0)||r.oneway!==(!deck&&!neck)||r.access!==(deck?'designated':neck?'yes':'no')||
       !samePath(r,nodes))return new Set()
    seen.add(r.id)
    matched.add(r)
  }
  // A truncated district must not acquire a through route without its turn rules.
  if(matched.size!==ways.size)return new Set()
  for(const [id,rule,from,via,to] of turns){
    const [r,duplicate]=restrictions.filter(t=>t.id===id)
    if(!r||duplicate||r.rule!==rule||r.except||r.members.length!==3||
      !r.members.some(([role,k,n])=>role==='from'&&k==='w'&&n===from)||
      !r.members.some(([role,k,n])=>role==='via'&&k==='n'&&n===via)||
      !r.members.some(([role,k,n])=>role==='to'&&k==='w'&&n===to))return new Set()
  }
  return matched
}
