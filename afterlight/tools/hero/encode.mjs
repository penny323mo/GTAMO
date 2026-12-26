// Run inside the isolated, pinned asset workshop. Only the sealed GLB is shipped.
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
const sharp=createRequire(resolve('codec/package.json'))('sharp')
sharp.concurrency(2)
const maps={
 Skin:['system/skins/young_asian_male/young_lightskinned_male_diffuse3.png',2048],
 Iris:['system/eyes/materials/brown_eye.png',1024,true],
 Brows:['system/eyebrows/eyebrow012/eyebrow012.png',512,true],
 Eyelashes:['system/eyelashes/eyelashes01/eyelashes01.png',512,true],
 Hair:['system/hair/short01/short01_diffuse.png',1024,true],
 Polo:['clothes/namuhekam_male_polo_shirt/Polo_Base_Color.png',1024],
 PoloDetail:['clothes/namuhekam_male_polo_shirt/Polo_Normal_OpenGL.png',1024],
 Trousers:['clothes/cortu_cargo_pants/cargo_pants_diff.png',1024],
 TrousersDetail:['clothes/cortu_cargo_pants/cargo_pants_norm.png',1024],
 Trainers:['system/clothes/shoes06/shoes06_diffuse.png',1024]
}
const digest=b=>createHash('sha256').update(b).digest('hex')
await mkdir('art',{recursive:true})
const manifest=[]
for(const [name,[path,side,alpha]] of Object.entries(maps)){
 const bytes=await readFile(path),reader=sharp(bytes)
 const dim=await reader.metadata()
 const out=name+(alpha?'.png':'.jpg')
 reader.resize({width:side,height:side,fit:'inside',withoutEnlargement:true})
 if(alpha)reader.png({compressionLevel:9})
 else reader.removeAlpha().jpeg({quality:name==='Skin'||name.endsWith('Detail')?96:92,chromaSubsampling:'4:4:4'})
 const data=await reader.toBuffer()
 await writeFile('art/'+out,data)
 manifest.push({name,path,sourceSHA256:digest(bytes),dimensions:[dim.width,dim.height],packedSHA256:digest(data),out,bytes:data.length})
 console.log(out,data.length)
}
await writeFile('art/records.json',JSON.stringify(manifest,null,2)+'\n')
