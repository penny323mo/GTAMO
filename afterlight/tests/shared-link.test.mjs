import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {runInNewContext} from 'node:vm'

const html=await readFile(new URL('../tools/latest/index.html',import.meta.url),'utf8')
const script=html.match(/<script>([\s\S]+?)<\/script>/)[1]
const base='https://penny323mo.github.io/GTAMO/'
async function open(href){
 const requests=[],location=new URL(href)
 await runInNewContext(script,{document:{getElementById:()=>({})},location,AbortController,crypto,setTimeout,clearTimeout,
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
