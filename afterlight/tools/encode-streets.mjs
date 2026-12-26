import {readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const dir=resolve(process.argv[2])
const bin=process.argv[3]||join(dir,'node_modules/@gpu-tex-enc/basis/bin/darwin-arm64/basisu')
const hash=b=>createHash('sha256').update(b).digest('hex')
const records=[]
for(const id of ['asphalt_03','brushed_concrete_04','concrete_pavement']){
 const asset=JSON.parse(await readFile(join(dir,id+'-record.json')))
 for(const [key,e] of Object.entries(asset.files)){
  assert.match(e.filename,/^[a-z0-9_]+\.jpg$/)
  const input=join(dir,e.filename)
  assert.equal(hash(await readFile(input)),e.sha256)
  const output=e.filename.replace('.jpg','.ktx2')
  const extra=key==='nor_gl'?['-normal_map','-mip_renorm','-uastc','-uastc_level','2','-uastc_rdo_l','0.7','-uastc_rdo_m']:key==='arm'?['-linear','-q','196']:['-q','220']
  const result=join('public/assets',output)
  execFileSync(bin,['-file',input,'-output_file',result,'-max_threads','2','-ktx2','-mipmap','-y_flip',...extra],{maxBuffer:1024*1024})
  const encoded=await readFile(result)
  Object.assign(e,{output,digest:hash(encoded),bytes:encoded.length})
  console.log(output,encoded.length)
 }
 records.push(asset)
}
await writeFile('design/surfaces.json',JSON.stringify(records,null,2)+'\n')
