import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {FootNetwork,driveRoute,laneLine} from '../src/world/errand.ts'
import {StreetNetwork} from '../src/world/network.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const foot=new FootNetwork(city),graph=new StreetNetwork(city)
const direct=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const span=l=>l.slice(1).reduce((n,p,i)=>n+direct(p,l[i]),0)
const places=[[24,-5.65],[300,227],[-543,58],[-380,-426],[-920,-767],[-1085,-1000]]
test('somebody on foot gets from every quarter to every other, starting and ending at the very spot',()=>{
 for(const a of places)for(const b of places)if(a!==b){
  const way=foot.route(a,b)
  assert.ok(way,a+' to '+b)
  assert.deepEqual([way[0],way.at(-1)],[a,b])
  assert.ok(span(way)<direct(a,b)*2+160,a+' to '+b+' '+span(way)+' against '+direct(a,b))
 }
})
test('a car gets a legal way in its lane and ends beside the place',()=>{
 for(const a of places)for(const b of places)if(a!==b){
  const way=driveRoute(graph,a,1.5,b)
  assert.ok(way&&way.length>1,a+' to '+b)
  assert.ok(direct(way.at(-1),b)<70,b+' ends '+direct(way.at(-1),b))
  assert.ok(way.every(p=>p.every(Number.isFinite)))
 }
})
test('a lane rounds its corners instead of doubling back at them',()=>{
 const road={id:1,width:8,oneway:false,lanes:2,layer:0,zh:'',junction:''}
 const e=(a,b)=>({a,b,road,length:direct(a,b),from:0,to:0})
 for(const end of [[40,-40],[40,40],[80,2]]){
  const line=laneLine([e([0,0],[40,0]),e([40,0],end)])
  let last
  for(let i=1;i<line.length;i++){
   if(direct(line[i],line[i-1])<.01)continue
   const yaw=Math.atan2(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1])
   if(last!==undefined)assert.ok(Math.cos(yaw-last)>.7,end+' turns '+(yaw-last)+' at '+i)
   last=yaw
  }
 }
})
