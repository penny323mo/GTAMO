/** Sixteen shop walls on one sheet, four across, as WebP.
 * node tools/blender/goods-pack.mjs rendered-dir public/assets/goods.webp
 * The browser does the encoding; the order is that of src/city/goods-picture.ts. */
import {readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {goodsOrder} from '../../src/city/goods-picture.ts'
const [dir,out]=process.argv.slice(2),w=684,h=342
const walls=await Promise.all(goodsOrder.map(async k=>'data:image/png;base64,'+(await readFile(resolve(dir,k+'.png'))).toString('base64')))
const browser=await chromium.launch(),page=await browser.newPage()
const data=await page.evaluate(async ({walls,w,h})=>{
  const c=Object.assign(document.createElement('canvas'),{width:w*4,height:h*4}),g=c.getContext('2d');g.imageSmoothingQuality='high';g.filter='saturate(.9)'
  for(const [i,src] of walls.entries()){const m=new Image();m.src=src;await m.decode();g.drawImage(m,i%4*w,(i>>2)*h,w,h)}
  return c.toDataURL('image/webp',.84)
},{walls,w,h})
await browser.close()
if(!data.startsWith('data:image/webp'))throw Error('This browser cannot write WebP')
await writeFile(out,Buffer.from(data.split(',')[1],'base64'))
