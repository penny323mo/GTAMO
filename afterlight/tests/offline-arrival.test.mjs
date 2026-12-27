import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'

const program=readFileSync('tools/service-worker.js','utf8')
const root='https://example.org/GTAMO-play/play/31807ad8c1faf8945669/'
const script=root+'assets/index-RcU-HW3a.js'
const stamp='a'.repeat(64)
const request={type:'recover-control',script,stamp}
const windowAt=(id,url=root)=>({type:'window',id,url})
function worker(peers=[],controlled=[]){
 const events={},calls=[],replies=[]
 let sender
 const self={location:new URL(root+'sw.js'),registration:{scope:root},
   addEventListener:(k,v)=>events[k]=v,
   clients:{
     matchAll:async options=>options?.includeUncontrolled?[sender,...peers.filter(c=>c.id!==sender?.id)]:controlled,
     claim:async()=>calls.push('claim')},
   skipWaiting(){throw Error('old tabs must stay live')}}
 const files={'index.html':'html','assets/index-RcU-HW3a.js':'code','assets/long.glb':'mesh','assets/worker-shared.js':'stable'}
 const caches={open:async()=>({match:async url=>url===root+'index.html'?{
   text:async()=>'<meta name="afterlight-release" content="'+stamp+'">'
 }:undefined})}
 vm.runInNewContext(program,{self,caches,BUILD:'31807ad8c1faf8945669',FILES:files,URL})
 async function post(source,data,port=true){
   sender=source
   const jobs=[]
   events.message({data,source,ports:port?[{postMessage:v=>replies.push(v)}]:[],waitUntil:value=>jobs.push(value)})
   await Promise.all(jobs)
 }
 async function activate(){
   caches.keys=async()=>[]
   const jobs=[]
   events.activate({waitUntil:job=>jobs.push(job)})
   await Promise.all(jobs)
 }
 return {post,activate,calls,replies}
}
test('the active worker can recover a navigation missed during activation in its own release',async()=>{
 const {post,calls}=worker()
 for(const name of ['?start=zone-b','index.html?start=roma']){
   await post(windowAt('A',root+name),request)
 }
 assert.deepEqual(calls,['claim','claim'])
})
test('control recovery ignores unrelated applications, credentials, unlisted assets and stale entry points',async()=>{
 const {post,calls}=worker()
 const local=windowAt('A')
 for(const url of [new URL('../',root).href,root+'child/',root+'elsewhere.html',root+'?access_token=fixture',
    root+'?code=fixture',root.replace('example.org','example.com')]){
   await post(windowAt('A',url),request)
 }
 for(const url of [root+'assets/index-OLD.js',root+'assets/worker-shared.js',root+'assets/long.glb',root+'index.html',script+'?scope=other',undefined]){
   await post(local,{...request,script:url})
 }
 await post(null,request)
 await post({...local,type:'worker'},request)
 await post(local,null)
 assert.deepEqual(calls,[])
})
test('a recovery never sweeps an unconfirmed window into this release',async()=>{
 const A=windowAt('a',root+'?start=zone-b')
 for(const url of [root,root+'index.html?code=example',root+'play/other/',root+'misc.html']){
   const B=windowAt('b',url),{post,calls}=worker([B])
   await post(A,request)
   await post(B,{...request,script:root+'assets/index-OLD.js'})
   assert.deepEqual(calls,[],url)
 }
})
test('two late windows in one release may recover together after both opt in',async()=>{
 const A=windowAt('a'),B=windowAt('b',root+'?start=roma')
 const {post,calls}=worker([A,B])
 await post(A,request)
 assert.deepEqual(calls,[])
 await post(B,request)
 assert.deepEqual(calls,['claim'])
})
test('an already controlled neighbour and a different scope do not block recovery',async()=>{
 const A=windowAt('a'),B=windowAt('b'),outside=windowAt('c',new URL('../',root).href)
 const {post,calls}=worker([B,outside],[B])
 await post(A,request)
 assert.deepEqual(calls,['claim'])
})
test('activation with old uncontrolled pages waits for a verified request',async()=>{
 const {activate,calls}=worker([windowAt('B')])
 await activate()
 assert.deepEqual(calls,[])
})
test('a stable JS asset alone is insufficient to identify an earlier document',async()=>{
 const {post,calls}=worker(),A=windowAt('A')
 for(const old of [undefined,'b'.repeat(64),stamp.slice(0,42)])await post(A,{...request,stamp:old})
 assert.deepEqual(calls,[])
 await post(A,request)
 assert.deepEqual(calls,['claim'])
})
test('version messages remain read-only and scoped',async()=>{
 const {post,calls,replies}=worker()
 await post(null,'version')
 assert.deepEqual(calls,[])
 assert.equal(replies.length,1)
 assert.equal(replies[0].build,'31807ad8c1faf8945669')
 assert.equal(replies[0].cache,'macao-afterlight:'+new URL(root).pathname+':'+replies[0].build)
})
