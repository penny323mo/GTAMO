import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'
import {keepLatestAddress} from '../src/ui/latest-bookmark.ts'
import {followRelease} from '../src/ui/offline-update.ts'

const html=await readFile(new URL('../tools/latest/index.html',import.meta.url),'utf8')
const script=html.match(/<script>([\s\S]+?)<\/script>/)[1]
for(const home of ['/GTAMO/','/GTAMO-play/game/']){
const base='https://penny323mo.github.io'+home
const build='8'.repeat(20),pin=base+'play/'+build+'/'
async function check(href){
 const requests=[],status={}
 const ctx={document:{getElementById:()=>status},location:new URL(href),AbortController,crypto,
   setTimeout:(f,ms)=>setTimeout(f,ms).unref(),clearTimeout,fetch:async(url,opts)=>{requests.push([url,opts.cache]);throw new Error('network unavailable')}}
 await runInNewContext(script,ctx)
 return {requests,status}
}
test(home+' the Pages game bookmark probes its own live manifest and never crosses into the existing site',async()=>{
 const {requests,status}=await check(base)
 assert.equal(requests.length,1)
 const [url,mode]=requests[0]
 assert.equal(new URL(url).pathname,home+'play/version.json')
 assert.equal(mode,'no-store')
 assert.equal(status.href,base+'play/')
 for(const target of [base+'?start=roma',base+'#callback',base+'play/',base.replace(home,'/other/'),
                    base.replace('penny323mo.github.io','example.org')])
   assert.equal((await check(target)).requests.length,0)
})

test(home+' a verified Pages launch keeps one bookmark and a pinned base, callbacks and other projects stay untouched',()=>{
 for(const href of [pin+'#latest',pin,pin+'?x=y#latest',pin.replace(home,'/other/')+'#latest']){
  const entries=[],manifest={},bases=[],location=new URL(href)
  const ctx={history:{replaceState:(_s,_t,u)=>entries.push(u.href)},URL,location,
   document:{querySelector:()=>manifest,createElement:()=>({}),head:{prepend:b=>bases.push(b.href)},getElementById:()=>null}}
  runInNewContext('let installedEntry;'+keepLatestAddress.toString()+';keepLatestAddress()',ctx)
  if(href===pin+'#latest'){
    assert.deepEqual(entries,[base])
    assert.deepEqual(bases,[pin])
    assert.equal(manifest.href,base+'play/manifest.webmanifest')
  }else assert.deepEqual(entries,[])
 }
})

test(home+' a returning game tab updates only through its own verifier',async()=>{
 const targets=[],status={}
 const ctx={window:{addEventListener(){},setTimeout:()=>1},URL,clearTimeout,navigator:{onLine:true},
  location:{href:base,replace:t=>targets.push(t)},sessionStorage:{getItem(){},setItem(){}},
  document:{visibilityState:'visible',body:{dataset:{}},addEventListener(){},querySelector:()=>null,
    getElementById:id=>({loading:{classList:{contains:()=>true}},titleMenu:{getAttribute:()=>'false'},titleFresh:status})[id]},
  MutationObserver:class{observe(){}}}
 runInNewContext(followRelease.toString(),ctx)
 ctx.followRelease(undefined,new URL('play/',base),build,{},async url=>{
   assert.equal(url.href,base+'play/')
   return 'b'.repeat(20)
 })
 await new Promise(ok=>setImmediate(ok))
 assert.deepEqual(targets,[base])
})
}
