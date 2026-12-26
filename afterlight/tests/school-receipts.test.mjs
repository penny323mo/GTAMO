/** Check the 21 actual, matched captures per engine with no runtime image dependency. */
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {inflateSync} from 'node:zlib'

const read=path=>JSON.parse(readFileSync(path,'utf8'))
const engines=['webgl','webgpu','webkit']
const file=(engine,name)=>'evidence/school-'+engine+'/'+name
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
if(process.env.SCHOOL_COMPARE==='1')test('63 independent images have matching camera definitions, intact payloads and consistent luminance',()=>{
 const receipts=engines.map(engine=>read(file(engine,'record.json')))
 for(const [i,r] of receipts.entries()){
  assert.deepEqual(r.errors,[])
  assert.equal(r.info.backend,i===1?'webgpu':'webgl')
  assert.equal(r.engine,i===2?'webkit':'chromium')
  assert.equal(r.frames.length,21)
  assert.equal(r.data,receipts[0].data)
  assert.equal(r.profile.intervals,90)
  assert.equal(r.release.released.textures,0)
  assert.equal(r.release.released.geometries,0)
 }
 const differences=[]
 for(let index=0;index<receipts[0].frames.length;index++){
  const first=receipts[0].frames[index]
  const captures=engines.map((engine,i)=>{
    const row=receipts[i].frames[index]
    for(const k of ['name','camera','lookAt','hour','wet','draws','triangles'])assert.deepEqual(row[k],first[k])
    const data=readFileSync(file(engine,row.name+'.png'))
    assert.equal(createHash('sha256').update(data).digest('hex'),row.sha256)
    return pixels(data)
  })
  const gpu=delta(captures[0].frame,captures[1].frame)
  const webkit=delta(captures[0].frame,captures[2].frame)
  differences.push({name:first.name,gpu,webkit,mean:captures.map(c=>c.mean),deviation:captures.map(c=>c.deviation)})
  assert.ok(gpu<12,first.name+' WebGPU RGB difference '+gpu)
  assert.ok(webkit<25,first.name+' WebKit RGB difference '+webkit)
 }
 writeFileSync('evidence/school-pixels.json',JSON.stringify(differences,null,2)+'\n')
 console.log('Max mean RGB absolute difference against WebGL2',Math.max(...differences.map(r=>r.gpu)),Math.max(...differences.map(r=>r.webkit)))
})
