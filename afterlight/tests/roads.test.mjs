import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {StreetNetwork, leftLane} from '../src/world/network.ts'
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const graph=new StreetNetwork(city)
test('a real 432 m anticlockwise block uses four legal directions and original nodes',()=>{
 const path=graph.routeThrough([1816987771,518488395,518485384,1816987763,1816987771])
 assert.deepEqual([...new Set(path.map(e=>e.road.id))],[170528195,297728952,170528198,41896782])
 const metres=path.reduce((t,e)=>t+e.length,0)
 assert.ok(metres>430 && metres<434)
 for(let i=1;i<path.length;i++)assert.equal(path[i-1].to,path[i].from)
 assert.equal(graph.edgesFrom(518488395).some(e=>e.road.id===170528195),false)
 assert.equal(graph.edgesFrom(1816987771).some(e=>e.road.id===170528195),true)
})
test('left is north on eastbound Roma and east on a southbound avenue',()=>{
 const [east]=graph.routeThrough([1816987771,14055962200])
 const [south]=graph.routeThrough([1816987771,5171899568])
 assert.ok(leftLane(east,0.5)[1]<-0.6)
 assert.ok(leftLane(south,0.5)[0]>1)
})
test('closed access, disconnected crossings and explicit turn prohibitions are not shortcuts',()=>{
 const link=(id,nodes,points,access='')=>({id,nodes,points,kind:'residential',width:5,lanes:2,oneway:true,access})
 const network=new StreetNetwork({roads:[link(1,[1,2],[[0,0],[1,0]]),link(2,[2,3],[[1,0],[1,1]]),link(3,[1,3],[[0,0],[1,1]],'private'),link(4,[4,5],[[.5,-1],[.5,1]])],restrictions:[{rule:'no_right_turn',members:[['from','w',1],['via','n',2],['to','w',2]]}]})
 assert.equal(network.route(1,3),null)
 assert.equal(network.route(1,5),null)
 assert.equal(network.route(2,3).length,1)
})
