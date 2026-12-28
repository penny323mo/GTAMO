import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {AtlasPlane} from '../src/world/atlas.ts'
import {romaRadar as immediate} from '../src/ui/street-radar-roma.ts'

const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))
const index=new CityIndex(city)
let vertices=0
class Commands{
 ops=[]
 moveTo(x,z){vertices++;this.ops.push(['M',x,z])}
 lineTo(x,z){vertices++;this.ops.push(['L',x,z])}
 closePath(){this.ops.push(['Z'])}
 arc(...args){this.ops.push(['A',...args])}
 beginPath(){this.ops=[]}
}

function replay(renderer,d,p,drive){
 const g=new Commands(),layers=[]
 g.fill=function(path=this){layers.push(['fill',g.fillStyle,path.ops])}
 g.stroke=function(path=this){layers.push(['stroke',g.strokeStyle,g.lineWidth,g.lineCap,path.ops])}
 const plane=new AtlasPlane(288,288)
 plane.scale=96/(drive?120:72);plane.center(p)
 const draw=renderer(g,d,plane)
 draw?.ground();draw?.paths();draw?.surface()
 return layers
}

test('the two Roma outlines reuse their drawing commands across boarding, panning and fresh worker views',async()=>{
 const p=[24,-10.56],d=index.select(...p,220)
 const cases=[[d,p,false],[d,p,true],[index.select(-74,-3,220),[-74,-3],true],
   [index.select(151,40,220),[151,40],false],[index.select(-183,80,220),[-183,80],true]]
 const expected=cases.map(args=>replay(immediate,...args))
 const prior=globalThis.Path2D
 try{
   globalThis.Path2D=Commands
   const {romaRadar}=await import('../src/ui/street-radar-roma.ts?native')
   for(let i=0;i<cases.length;i++){
     vertices=0
     const actual=replay(romaRadar,...cases[i])
     assert.deepEqual(actual,expected[i])
     if(i===0)assert.ok(vertices>3000,'both mapped sides present')
     if(i===1)assert.ok(vertices<500,'static kerbs, bays and pavement should not be traced again on boarding')
   }
 }finally{
   if(prior===undefined)delete globalThis.Path2D
   else globalThis.Path2D=prior
 }
})
