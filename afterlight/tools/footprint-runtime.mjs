import assert from 'node:assert/strict';
import {build} from 'vite';
import {chromium,webkit} from 'playwright';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {existsSync} from 'node:fs';
const label=process.argv[2]||'current';
if(!/^[a-z0-9_-]+$/i.test(label))throw Error('Use a simple capture label');
const root=resolve(process.argv[3]||'.');
const {CityIndex}=await import(pathToFileURL(resolve(root,'src/world/index.ts')));
const raw=await readFile(resolve(root,'public/macao.json.gz'));
const city=JSON.parse(gunzipSync(raw));
const index=new CityIndex(city);
const views=[[0,0],[84,0],[0,0],[-84,0],[0,0]].map(([x,z])=>{
  const district=index.select(x,z,220);
  return {x,z,buildings:district.buildings,roads:district.roads};
});
const out=resolve('output/playwright/footprint',label);
await mkdir(out,{recursive:true});
const buildResult=await build({configFile:false,publicDir:false,logLevel:'error',
  build:{write:false,minify:false,lib:{entry:resolve('tools/footprint-runtime.ts'),name:'FootprintRuntime',formats:['iife']}}});
const bundle=(Array.isArray(buildResult)?buildResult[0]:buildResult).output.find(x=>x.type==='chunk').code;
const chrome=chromium.executablePath();
const engine=process.env.ENGINE==='webkit'?webkit:chromium;
const backend=process.env.RENDERER==='webgpu'?'webgpu':'webgl';
const browser=await engine.launch({headless:true,timeout:20000,...(engine===chromium&&existsSync(chrome)?{executablePath:chrome}:{})});
const timeout=setTimeout(()=>browser.close().catch(()=>{}),80000);
try {
  const width=844,height=390;
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:true,isMobile:true});
  const errors=[],warnings=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',msg=>{
    if(msg.type()==='error')errors.push(msg.text().slice(0,350));
    if(msg.type()==='warning')warnings.push(msg.text().slice(0,350));
  });
  await page.route('https://architecture.invalid/**',route=>route.fulfill({status:200,contentType:'text/html',
    body:'<!DOCTYPE html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body></body></html>'}));
  await page.goto('https://architecture.invalid/');
  await page.addScriptTag({content:bundle});
  const report=await page.evaluate(input=>window.runFixture(input),{backend,views,width,height});
  const shot=await page.screenshot({path:resolve(out,'runtime.png')});
  const final=await page.evaluate(()=>window.closeFixture());
  const result={date:new Date().toISOString(),engine:engine.name(),browserVersion:browser.version(),viewport:[width,height],
    environment:'Desktop headless browser using a touch viewport. No physical device.',
    dataset:{digest:createHash('sha256').update(raw).digest('hex'),attribution:city.meta.attribution,licence:city.meta.licence},
    script:createHash('sha256').update(bundle).digest('hex'),image:createHash('sha256').update(shot).digest('hex'),
    ...report,...final,errors,warnings:[...new Set(warnings)]};
  await writeFile(resolve(out,'runtime.json'),JSON.stringify(result,null,2)+'\n');
  console.log({actual:result.actual,baseline:result.baseline,released:result.released,shared:result.shared,
    releases:result.releases,errors:errors.slice(0,3),warnings:result.warnings.slice(0,3),
    frames:result.runs.map(r=>[r.x,r.calls,r.triangles,r.meshes.geometries,r.meshes.textures])});
  assert.equal(result.actual,backend==='webgpu'?'WebGPU':'WebGL2');
  assert.deepEqual(errors,[]);
  assert.ok(result.runs.every(r=>r.calls>5 && r.triangles>1000 && r.shopCount>0));
  assert.ok(result.hasAtlas && result.shared,'overlapping streams must share stable shop lettering');
  assert.ok(result.runs.every(r=>r.signReleases===0));
  assert.equal(result.releases,1);
  assert.equal(result.released.geometries,result.baseline.geometries);
  assert.equal(result.released.textures,result.baseline.textures);
}finally{
  clearTimeout(timeout);
  await browser.close();
}
