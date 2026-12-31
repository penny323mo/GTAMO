import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'

const html=await readFile(new URL('../tools/latest/index.html',import.meta.url),'utf8')
const script=html.match(/<script>([\s\S]+?)<\/script>/)[1]
const base='https://penny323mo.github.io/GTAMO/'
async function open(href){
 const requests=[],location=new URL(href)
 await runInNewContext(script,{document:{getElementById:()=>({})},location,AbortController,crypto,setTimeout:(f,ms)=>setTimeout(f,ms).unref(),clearTimeout,
   history:{replaceState:(_s,_t,path)=>{location.href=new URL(path,location).href}},
   fetch:async url=>{requests.push(url);throw new Error('network unavailable')}})
 return {tried:requests.length,at:location.href}
}
test('a link shared through a social app opens the game, with the added marks removed',async()=>{
 for(const mark of ['?fbclid=IwAR0x-y_z','?utm_source=ig&utm_medium=social&igsh=abc','?gclid=1'])
   assert.deepEqual(await open(base+mark),{tried:1,at:base},mark)
})
test('any other address is still refused and left as it was',async()=>{
 for(const other of ['?start=roma','#callback','?fbclid=1&code=abc','?fbclid=1#callback','?fbclidx=1','?'+'code=1'])
   assert.deepEqual(await open(base+other),{tried:0,at:base+other},other)
})
test('while a release is still spreading the entry tries again by itself, and stops in the end',async()=>{
 const waits=[],status={},requests=[];let next
 const later=(f,ms)=>{if(ms===undefined)return;waits.push([f,ms]);return waits.length}
 await runInNewContext(script,{document:{getElementById:()=>status},location:new URL(base),AbortController,crypto,setTimeout:later,clearTimeout(){},
   fetch:async url=>{requests.push(url);throw new Error('not there yet')}})
 assert.equal(requests.length,1);assert.match(status.textContent,/自動再試/)
 let turns=0
 while(turns<20){next=waits.at(-1);const before=waits.length;if(next[1]===5500||turns&&/稍後再試/.test(status.textContent))break;await next[0]();turns++;if(waits.length===before)break}
 assert.equal(requests.length,7);assert.match(status.textContent,/稍後再試/);assert.ok(waits.map(w=>w[1]).reduce((a,b)=>a+b)>120000)
})
