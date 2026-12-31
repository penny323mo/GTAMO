import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {gunzipSync,brotliDecompressSync} from 'node:zlib'
import {Raycaster,Vector3,Vector2} from 'three'
import {createSightline} from '../src/roma/sightline.ts'

const file=name=>readFileSync(new URL('../public/'+name,import.meta.url))
const data=JSON.parse(gunzipSync(file('macao.json.gz'))).buildings.filter(b=>
 [328757047,328757044,192179943,328757027,192179954,334133641,192179976,192179982].includes(b.id))
function makeCanvas(){
 const text=[]
 const ctx={
  fillText(t){text.push(t)},measureText(t){return {width:t.length*24}},
  save(){},restore(){},beginPath(){},closePath(){},clip(){},rect(){},stroke(){},fill(){},
  arc(){},lineTo(){},moveTo(){},fillRect(){},clearRect(){},strokeRect(){},scale(){},translate(){},rotate(){},ellipse(){},createLinearGradient:()=>({addColorStop(){}}),
 }
 const canvas={width:0,height:0,getContext:()=>ctx,text}
 return canvas
}
function fixture(run,source=data){
 const original=globalThis.document
 globalThis.document={createElement:makeCanvas}
 let view
 try{
   view=createSightline(source,true)
   view.update(new Vector3(-66,1.64,0),0,0);view.updateMatrixWorld(true)
   const inks=[]
   view.traverse(o=>{if(o.name.endsWith(':ink'))inks.push(o)})
   run(inks,view)
 }finally{
   view?.dispose()
   if(original===undefined)delete globalThis.document
   else globalThis.document=original
 }
}

test('actual west frontages share one bilingual atlas, retain lighting and release it exactly once',()=>fixture((inks,g)=>{
 assert.equal(inks.length,2)
 const a=inks[0].material
 assert.equal(inks[1].material,a)
 assert.ok(a.map?.isCanvasTexture&&a.emissiveMap===a.map)
 assert.ok(a.depthTest&&a.depthWrite&&a.alphaTest>0)
 assert.ok(a.map.image.width*a.map.image.height<=2048*1024)
 const text=a.map.image.text.join('')
 for(const word of ['建興龍廣場','東南亞花園','興海閣','東南亞商業中心','PRAÇA KIN HENG LONG','TONG NAM AH JARDIM','三橋小食','金帆','松月燒臘','MOP'])assert.ok(text.includes(word),word)
 const day=a.emissiveIntensity
 g.update(new Vector3(-52,1.6,0),1,.5)
 assert.ok(a.emissiveIntensity>day+.34)
 let disposed=0
 for(const o of [a,a.map,...inks.map(o=>o.geometry)])o.addEventListener('dispose',()=>disposed++)
 g.dispose();g.dispose();assert.equal(disposed,4)
},[...data,...data]))

test('each readable side is supported at the actual wall or projecting flag and never mirrored',()=>fixture((inks,g)=>{
 assert.equal(inks.length,2)
 const backing=[]
 g.traverse(o=>{if(o.isMesh&&!inks.includes(o))backing.push(o)})
 let count=0,blades=0
 for(const ink of inks){
  const {position,normal,uv}=ink.geometry.attributes
  for(let i=0;i<position.count;i+=4){
   const v=j=>new Vector3().fromBufferAttribute(position,i+j)
   const t=j=>new Vector2().fromBufferAttribute(uv,i+j)
   const centre=v(0).lerp(v(2),.5),n=new Vector3().fromBufferAttribute(normal,i)
   const width=v(1).sub(v(0)),height=v(3).sub(v(0))
   assert.ok(width.cross(height).normalize().dot(n)>.99,'front-facing geometry')
   assert.ok(t(1).sub(t(0)).cross(t(3).sub(t(0)))>0,'no reversed lettering')
   const hits=new Raycaster(centre,n.clone().negate(),.001,.073).intersectObjects(backing,false)
   assert.ok(hits.length,ink.name+' floating label '+i/4+' near '+centre.toArray())
   if(centre.x< -40&&Math.abs(n.x)>.99)blades++
   count++
  }
 }
 assert.ok(count>=42&&count<100)
 assert.ok(blades>=6)
}))

test('there is no orphan signage in an absent, moved or partially streamed street',()=>{
 fixture(inks=>assert.equal(inks.length,0),[])
 fixture(inks=>assert.equal(inks.length,0),data.map(b=>({...b,points:b.points.map(([x,z])=>[x-33,z+4])})))
 fixture(inks=>{
   assert.equal(inks.length,1)
   const text=inks[0].material.map.image.text.join('')
   assert.ok(!text.includes('三橋小食')&&!text.includes('東南亞商業中心'))
 },data.filter(b=>[328757027,192179954].includes(b.id)))
})

// Read the shipped WOFF2 directory and its real cmap. Browser fallback can
// otherwise hide unsupported TC characters even when a face loads cleanly.
function coverage(b){
  assert.equal(b.toString('ascii',0,4),'wOF2')
  let i=48,offset=0,target=0
  const read=()=>{let size=0,c;do{c=b[i++];size=size*128+(c&127)}while(c&128);return size}
  for(let j=0;j<b.readUInt16BE(12);j++){
    const flag=b[i++],tag=flag&63,version=flag>>6
    if(tag===63)i+=4
    const len=read()
    if(tag===0)target=offset
    offset+=((tag===10||tag===11)?version===0:version!==0)?read():len
  }
  const cmap=brotliDecompressSync(b.subarray(i,i+b.readUInt32BE(20))).subarray(target)
  const entries=new Set()
  for(let k=0;k<cmap.readUInt16BE(2);k++){
   const d=cmap.subarray(cmap.readUInt32BE(8+8*k))
   const fmt=d.readUInt16BE(0)
   if(fmt===4){
    const n=d.readUInt16BE(6)/2
    for(let j=0;j<n;j++){
     const hi=d.readUInt16BE(14+2*j),lo=d.readUInt16BE(16+2*n+2*j),delta=d.readUInt16BE(16+4*n+2*j),vo=16+6*n+2*j,r=d.readUInt16BE(vo)
     for(let c=lo;c<=hi;c++){
      const id=r?d.readUInt16BE(vo+r+2*(c-lo)):c
      if(id&&((id+delta)&65535))entries.add(String.fromCodePoint(c))
     }
    }
   } else if(fmt===12){
    for(let j=0;j<d.readUInt32BE(12);j++){
     const lo=d.readUInt32BE(16+j*12),hi=d.readUInt32BE(20+j*12)
     for(let c=lo;c<=hi;c++)entries.add(String.fromCodePoint(c))
    }
   } else throw Error(String(fmt))
  }
  return entries
}

test('every Chinese character actually printed is present in the bundled offline font',()=>fixture(inks=>{
 const coverageSet=coverage(file('assets/gtamo-tc.woff2'))
 const copy=inks[0].material.map.image.text.join(''),chars=new Set(copy.match(/\p{Script=Han}/gu))
 assert.ok(chars.size>96)
 assert.deepEqual([...chars].filter(c=>!coverageSet.has(c)),[])
 for(const word of ['亞花園','海藍置業','西灣商行','水色旅遊','潮禾海鮮','TRÊS PONTES','PATO ASSADO','38','42','46','16'])
   assert.ok(copy.includes(word),word)
}))

test('a delayed local face refreshes a live sheet and cannot resurrect a disposed one',async()=>{
 const original=globalThis.document,waiting=[]
 globalThis.document={createElement:makeCanvas,fonts:{check:()=>false,load:()=>new Promise(resolve=>waiting.push(resolve))}}
 const build=()=>createSightline(data,true)
 const a=build(),b=build()
 try{
   const texture=g=>g.getObjectByName('roma:kin-heng-long:ink').material.map
   const hot=texture(a),stale=texture(b),h=hot.version,s=stale.version
   assert.equal(waiting.length,2)
   b.dispose()
   for(const wake of waiting)wake([{}])
   await Promise.resolve()
   assert.equal(hot.version,h+1)
   assert.equal(stale.version,s)
 }finally{
   a.dispose();b.dispose()
   if(original===undefined)delete globalThis.document
   else globalThis.document=original
 }
})

test('both streets retain their frontages in either winding order with no slot overflow',()=>{
 const reverse=data.map(b=>({...b,points:b.points.slice().reverse()}))
 const count=inks=>inks.map(m=>m.geometry.attributes.position.count)
 let forward
 fixture(inks=>forward=count(inks))
 fixture(inks=>assert.deepEqual(count(inks),forward),reverse)
})
