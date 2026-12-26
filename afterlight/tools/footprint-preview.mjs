import { build } from 'vite';
import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
const label = process.argv[2] || 'current';
if (!/^[a-z0-9_-]+$/i.test(label)) throw Error('Use a simple capture label');
const out = resolve('output/playwright/footprint',label);
await mkdir(out,{recursive:true});
const compressed = await readFile(process.argv[3] || resolve('public/macao.json.gz'));
const source = JSON.parse(gunzipSync(compressed));
const radius = 220;
const inside = ({points}) => {
  const xs = points.map(p=>p[0]), zs = points.map(p=>p[1]);
  return Math.min(...xs) <= radius && Math.max(...xs) >= -radius
    && Math.min(...zs) <= radius && Math.max(...zs) >= -radius;
};
const district = {buildings:source.buildings.filter(inside), roads:source.roads.filter(inside)};
const result = await build({configFile:false,publicDir:false,logLevel:'error',
  build:{write:false,minify:false,lib:{entry:resolve('tools/footprint-preview.ts'),name:'EnvelopeTest',formats:['iife']}}});
const bundle = (Array.isArray(result) ? result[0] : result).output.find(x=>x.type==='chunk').code;
const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({headless:true,executablePath:existsSync(chrome) ? chrome : undefined});
try {
  const page = await browser.newPage({viewport:{width:1100,height:640},deviceScaleFactor:1});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{
    if(['error','warning'].includes(msg.type()))console.log(msg.type(),msg.text().slice(0,240));
    if(msg.type()==='error') errors.push(msg.text());
  });
  await page.setContent('<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><body></body></html>');
  await page.addScriptTag({content:bundle});
  if(errors.length) throw Error(errors.join('\n'));
  const baseline = await page.evaluate(data=>window.prepare(data),district);
  const setup = await page.evaluate(()=>window.mount());
  const frames=[];
  for(const preset of ['east-day','west-day','court-night','east-night','high-day']) {
    const stats = await page.evaluate(p=>window.show(p),preset);
    const png = await page.screenshot({path:resolve(out,preset+'.png')});
    frames.push({...stats,sha256:createHash('sha256').update(png).digest('hex')});
  }
  const afterDisposal = await page.evaluate(()=>window.unmount());
  await page.evaluate(()=>window.finish());
  const record = {
    date:new Date().toISOString(),browser:browser.version(),size:[1100,640],
    dataset: {attribution:source.meta.attribution,licence:source.meta.licence,asOf:source.meta.asOf,
      digest:createHash('sha256').update(compressed).digest('hex'), origin:source.meta.origin},
    selection:'Bounds intersecting x,z in [-220,220] (metres)',buildings:district.buildings.length,roads:district.roads.length,
    bundle:createHash('sha256').update(bundle).digest('hex'),baseline,setup,frames,afterDisposal,errors,
  };
  await writeFile(resolve(out,'record.json'),JSON.stringify(record,null,2)+'\n');
  console.log(record);
  if(errors.length) throw Error('Browser errors during capture');
} finally { await browser.close(); }
