/** Compare two captures from the same independent fixture. Only image reading, no editing. */
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {sprayTexture} from '../src/roma/furnish-trees.ts'

test('all colour channels agree on the foliage opacity field used by both renderers',()=>{
 const t=sprayTexture(),pixels=t.image.data
 let mismatches=0
 for(let i=0;i<pixels.length;i+=4){
   if(pixels[i]!==pixels[i+1]||pixels[i]!==pixels[i+2])mismatches++
 }
 t.dispose()
 assert.equal(mismatches,0)
})
const zones={
 west:[422,313,306,121],
 court:[516,290,381,137],
}
if(process.env.FURNISH_PAIR)test('canopy pixel coverage is comparable at the same far camera positions',async()=>{
 const {chromium}=await import('playwright')
 const labels=process.env.FURNISH_PAIR.split(',')
 assert.equal(labels.length,2)
 const browser=await chromium.launch({channel:'chromium'})
 const notes=[]
 try{
  const page=await browser.newPage()
  for(const label of labels){
   assert.match(label,/^[a-zA-Z0-9_-]+$/)
   const dir=resolve('evidence',label)
   const report=JSON.parse(await readFile(resolve(dir,'report.json'),'utf8'))
   const coverage={}
   for(const [name,region] of Object.entries(zones)){
     const frame=report.frames.find(x=>x.key===name)
     const buff=await readFile(resolve(dir,name+'.png'))
     assert.equal(createHash('sha256').update(buff).digest('hex'),frame.sha256)
     coverage[name]=await page.evaluate(async({png,region})=>{
       const im=new Image();im.src='data:image/png;base64,'+png
       await im.decode()
       if(im.width!==1118||im.height!==692)throw Error('unexpected fixture size')
       const canvas=document.createElement('canvas')
       canvas.width=im.width;canvas.height=im.height
       const ctx=canvas.getContext('2d')
       ctx.drawImage(im,0,0)
       const p=ctx.getImageData(...region).data
       let n=0
       for(let i=0;i<p.length;i+=4){
         const r=p[i],g=p[i+1],b=p[i+2]
         if(g>r*1.106&&g>b*1.094&&g<158)n++
       }
       return n/(p.length/4)
     },{png:buff.toString('base64'),region})
   }
   notes.push({label,engine:report.engine,backend:report.info.backend,coverage})
  }
 }finally{await browser.close()}
 await writeFile(resolve('evidence',labels.join('-versus-')+'.json'),JSON.stringify({zones,notes},null,2)+'\n')
 console.log(JSON.stringify(notes))
 for(const name of Object.keys(zones)){
   const [a,b]=notes.map(note=>note.coverage[name])
   assert.ok(Math.min(a,b)>.12&&Math.min(a,b)/Math.max(a,b)>.82,name+' coverage '+a+' / '+b)
 }
})
