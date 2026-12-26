import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'

const read=path=>JSON.parse(readFileSync(path,'utf8'))
const engines=['webgl','webgpu','webkit']
const file=(engine,name)=>'evidence/coast-'+engine+'/'+name
const signature=Buffer.from([137,80,78,71,13,10,26,10])
const paeth=(left,up,ul)=>{
 const a=Math.abs(up-ul),b=Math.abs(left-ul),c=Math.abs(up+left-2*ul)
 return a<=b&&a<=c?left:b<=c?up:ul
}
function pixels(data){
 assert.ok(data.subarray(0,8).equals(signature))
 const width=data.readUInt32BE(16),height=data.readUInt32BE(20)
 assert.deepEqual([width,height,data[24],data[28]],[1100,740,8,0])
 assert.ok(data[25]===2||data[25]===6)
 const bpp=data[25]===2?3:4,stride=width*bpp
 const compressed=[]
 for(let at=8;at<data.length;){
   const n=data.readUInt32BE(at)
   if(data.toString('ascii',at+4,at+8)==='IDAT')compressed.push(data.subarray(at+8,at+8+n))
   at+=n+12
 }
 const raw=inflateSync(Buffer.concat(compressed))
 assert.equal(raw.length,height*(stride+1))
 const frame=new Uint8Array(width*height*3)
 let sum=0,sq=0
 for(let y=0,k=0;y<height;y++){
   const start=y*(stride+1)+1,filter=raw[start-1]
   assert.ok(filter<=4)
   for(let j=0;j<stride;j++){
     const i=start+j
     const a=j<bpp?0:raw[i-bpp],b=y?raw[i-stride-1]:0,c=j>=bpp&&y?raw[i-stride-bpp-1]:0
     raw[i]+=filter===4?paeth(a,b,c):filter===3?(a+b)>>1:filter===2?b:filter===1?a:0
     if(j%bpp===3)continue
     const value=raw[i]
     frame[k++]=value;sum+=value;sq+=value*value
   }
 }
 const mean=sum/frame.length
 const deviation=Math.sqrt(sq/frame.length-mean*mean)
 assert.ok(deviation>14,'non-flat colour variance '+deviation)
 return {frame,mean,deviation}
}
function delta(a,b){
 let sum=0
 for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i])
 return sum/a.length
}
function goldPixels(a){
 let n=0,y0=740,y1=0
 for(let y=339;y<382;y++)for(let x=532;x<=567;x++){
   const i=(y*1100+x)*3
   if(a[i]>a[i+2]+16&&a[i]>a[i+1]+6){n++;y0=Math.min(y0,y);y1=Math.max(y1,y)}
 }
 return {n,height:y1-y0+1}
}
if(process.env.COAST_COMPARE==='1')test('92 local renders match cameras and hashes, including 1 km gold silhouette',()=>{
 const receipts=['before',...engines].map(e=>read(file(e,'record.json')))
 for(const [i,r] of receipts.entries()){
   assert.equal(r.before,i===0);assert.equal(r.frames.length,23)
   assert.deepEqual(r.errors,[]);assert.deepEqual(r.warnings,[])
   assert.equal(r.info.backend,i===2?'webgpu':'webgl')
   assert.equal(r.data,receipts[0].data)
   assert.equal(r.bundle,receipts[0].bundle)
   assert.equal(r.release.released.geometries,0)
   assert.equal(r.release.released.textures,0)
   assert.equal(r.release.memory.length,4)
 }
 const rows=[]
 for(let j=0;j<23;j++){
   const baseline=receipts[0].frames[j]
   const captures=['before',...engines].map((engine,index)=>{
     const row=receipts[index].frames[j]
     for(const k of ['name','camera','lookAt','hour','wet','fov'])assert.deepEqual(row[k],baseline[k])
     if(index)for(const k of ['draws','triangles'])assert.equal(row[k],receipts[1].frames[j][k])
     const bytes=readFileSync(file(engine,row.name+'.png'))
     assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256)
     if(index===0)return null
     return pixels(bytes)
   }).slice(1)
   const [a,b,c]=captures.map(o=>o.frame)
   const gpu=delta(a,b),webkit=delta(a,c)
   const gold=baseline.name==='far'?captures.map(o=>goldPixels(o.frame)):undefined
   const row={name:baseline.name,gpu,webkit,gold,lum:captures.map(o=>[o.mean,o.deviation])}
   rows.push(row)
   console.log(row.name,gpu.toFixed(3),webkit.toFixed(3),gold??'')
   assert.ok(gpu<14&&webkit<18,JSON.stringify(row))
   if(gold)for(const g of gold)assert.ok(g.n>=15&&g.height>=8,JSON.stringify(gold))
 }
 writeFileSync('evidence/coast-pixels.json',JSON.stringify(rows,null,2)+'\n')
})
