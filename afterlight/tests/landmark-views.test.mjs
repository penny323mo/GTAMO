import test from 'node:test'
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'
import {bearing,front,walkSource,bridgeSample,review,sourceCheck,pool} from '../tools/roma/landmark-views.mjs'

const bytes=readFileSync('public/macao.json.gz')
const book=readFileSync('public/GEODATA.txt')
const city=JSON.parse(gunzipSync(bytes))

test('map axes are rotated against true north, including the Roma walk',()=>{
 const rot=city.meta.rotation,[c,s]=rot
 assert.equal(bearing(rot,s,-c),0)
 assert.equal(bearing(rot,c,s),90)
 assert.equal(bearing(rot,1,0),67.927)
 assert.equal(bearing(rot,-1,0),247.927)
 assert.throws(()=>bearing(rot,0,0))
})

test('terminate a sight ray at the first face, including a concave site',()=>{
 const ring=[[1,-4],[3,-4],[3,-1],[6,-1],[6,-4],[9,-4],[9,4],[1,4]]
 assert.equal(front([0,-2],[7,-2],ring),1)
 assert.equal(front([12,-2],[0,-2],ring),3)
 assert.equal(front([10,12],[10,-6],ring),undefined)
 assert.equal(front([-2,1],[1,4],ring),Math.hypot(3,3))
})

test('ramp decks, private passages, stairs and service tunnels cannot stand in for footpaths',()=>{
 const way={access:'',foot:'',bridge:false,tunnel:false,layer:0,kind:'footway'}
 assert.equal(walkSource(way,true),'mapped-path')
 assert.equal(walkSource({...way,kind:'secondary'},false),'estimated-verge')
 for(const diff of [{layer:1},{bridge:true},{tunnel:true},{access:'private'},{access:'permit'},
    {access:'no'},{foot:'no'},{kind:'steps'},{kind:'cycleway'},{kind:'motorway'}]){
   assert.equal(walkSource({...way,...diff},true),null)
 }
})

test('deck samples follow the oriented polyline, grade and surface identity',()=>{
 const w={points:[[23,4],[3,4],[3,14]],nodes:[21,22,23]}
 const alt=new Map([[21,2],[22,1],[23,0]])
 assert.deepEqual(bridgeSample(w,alt,25),[3,.5,9])
 assert.deepEqual(bridgeSample(w,alt,0),[23,2,4])
 assert.throws(()=>bridgeSample(w,alt,31))
 assert.throws(()=>bridgeSample(w,new Map(),4))
})

test('reject a registry from another source, date, supplement or packed city',()=>{
 const {meta}=city
 const source={sha256:meta.sha256,asOf:meta.asOf,citySha256:'5cab2d6077ea3fdd4765f80277ede4c770a1020df1407518b52cba96d0c30540',
   supplementSha256:'46253150b032dd0106383a514ba48fe343a0b876209fb411da6683866d500556'}
 sourceCheck(source,meta,bytes,book)
 for(const key of Object.keys(source))assert.throws(()=>sourceCheck({...source,[key]:'other'},meta,bytes,book))
})

test('retain untranslated sites and missing geometry instead of silently skipping them',()=>{
 const site={id:192179930,zh:'',pt:'',ref:'central',module:'school'}
 const data={sites:[site,{...site,id:123}],parcelSites:[],bridges:[],relations:[],visits:[],arrivals:[],references:{central:{gap:'street'}}}
 const result=pool(data,city,{})
 assert.equal(result.length,2)
 assert.equal(result[0].nameMissing,true)
 assert.equal(result[0].label.includes('192179930'),true)
 assert.equal(result[1].missing,'missing-footprint')
 assert.throws(()=>pool({...data,sites:[site,site]},city,{}))
})

test('browser results must match each camera, target and image, with no acceptance credit',()=>{
 const shot={id:'site-1-0',eye:[1,1.64,4],to:[3,5,6],backend:'WebGL2',triangles:96,draws:24}
 const plan=[{key:'site-1',camera:shot.eye,look:shot.to}]
 const result={releaseCredit:0,physicalDevice:false,errors:[],results:[shot]}
 const image=()=>({sha256:'a'.repeat(64),bytes:42000,width:1060,height:636})
 const rows=review(plan,result,image)
 assert.equal(rows[0].visualApproval,false)
 assert.equal(rows[0].releaseCredit,0)
 for(const change of [{id:'lost'}, {eye:[1,1,3]}, {to:[2,4,5]}, {backend:'WebGPU'}, {triangles:0}])
   assert.throws(()=>review(plan,{...result,results:[{...shot,...change}]},image))
 assert.throws(()=>review(plan,{...result,errors:['page error']},image))
 assert.throws(()=>review(plan,{...result,results:[]},image))
 assert.throws(()=>review(plan,result,()=>({...image(),width:512})))
 assert.throws(()=>review(plan,{...result,releaseCredit:1},image))
})

test('an OSM relation may close a long outline with a two-point way',()=>{
 const sup=JSON.parse(book.toString().split('--- ODbL supplement / JSON ---\n')[1])
 const data={sites:[],parcelSites:[],bridges:[],visits:[],arrivals:[],references:{east:{}},
  relations:[{id:10677169,name:'藝術博物館',ref:'east',members:[[192179918,'outer'],[770372402,'outer']]}]}
 const [museum]=pool(data,city,sup)
 assert.equal(museum.missing,undefined)
 assert.deepEqual(museum.outer,[192179918,770372402])
 sup.ways[770372402].points[0][1]+=1
 assert.equal(pool(data,city,sup)[0].missing,'missing-outer')
})

test('framing uses the real model height for a tower with no OSM height',()=>{
 const data={sites:[{id:192179922,module:'oneCentral',heightInputM:null}],parcelSites:[],bridges:[],visits:[],arrivals:[],relations:[]}
 assert.equal(pool(data,city,{})[0].heightHint,165.3)
})
