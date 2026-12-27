import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {guiaDeck} from '../src/roma/guia-profile.ts'
const city=JSON.parse(gunzipSync(readFileSync('public/macao.json.gz')))

test('Western ascent follows the mapped bends in both directions at 5.4 m/s without exceeding the 14 cm planted step at 30 FPS',()=>{
  const samples=[],limit=.14
  for(const [id,reverse]of [[405470876,true],[405470875,true],[713990555,false],[543517902,false],[248820801,false]]){
    const way=city.paths.find(r=>r.id===id)
    const route=reverse?way.points.slice().reverse():way.points
    for(let i=1;i<route.length;i++){
      const [x,z]=route[i-1],[u,v]=route[i],n=Math.ceil(Math.hypot(u-x,v-z)/.18)
      for(let j=0;j<=n;j++)samples.push(guiaDeck(x+(u-x)*j/n,z+(v-z)*j/n)??0)
    }
  }
  assert.ok(samples.length>1000&&samples[0]===0&&samples.at(-1)>86)
  const worst=Math.max(...samples.slice(1).map((y,i)=>Math.abs(y-samples[i])))
  assert.ok(worst<=limit,`vertical step ${worst} m per 180 mm stride`)
})
