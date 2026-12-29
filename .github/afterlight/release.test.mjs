import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtemp,mkdir,writeFile,readFile,readdir,link,symlink,rename,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {verifyRelease,checkPaths,checkSource} from './release.mjs'
const hash=b=>createHash('sha256').update(b).digest('hex')
// A one-pixel WebP for a fully sealed fixture, independent of the game repository.
const webp=Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA','base64')
// Use the approved local artwork, font and licence. No network or build is needed.
const logoPath='assets/gtamo-skyline.webp',fontPath='assets/gtamo-tc.woff2'
const source=new URL('../../afterlight/',import.meta.url)
const logo=await readFile(new URL('public/'+logoPath,source))
const font=await readFile(new URL('public/'+fontPath,source))
const ofl=await readFile(new URL('design/type/OFL.txt',source),'utf8')
const credit=await readFile(new URL('public/THIRD-PARTY.txt',source),'utf8')
const picture='<img class="gameLogo" src="./'+logoPath+'" width="2172" height="724" alt="GTAmo" fetchpriority="high">'
const markup='<link rel="preload" as="font" type="font/woff2" href="./'+fontPath+'" crossorigin>'+
  '<link rel="stylesheet" href="./assets/index-fixture.css">'+
  '<section id="pause" hidden><header><h1>'+picture+'</h1></header></section>'+
  '<section id="loading"><h1 id="launchTitle" aria-label="GTAmo">'+picture+'</h1></section>'
const sheet='@font-face{font-family:GTAmo UI TC;src:url(../'+fontPath+')format("woff2");font-weight:600 850}'+
  ':root{font-family:GTAmo UI TC,system-ui}.gameLogo{display:block;width:100%;height:auto;object-fit:contain}'
const icons=[
  {src:'lantern-192.png',sizes:'192x192',type:'image/png'},
  {src:'lantern-512.png',sizes:'512x512',type:'image/png'},
  {src:'lantern-mask.png',sizes:'512x512',type:'image/png',purpose:'maskable'}
]
async function sample(t,{game='GTAmo',manifest={},art=webp,omit,patch={}}={}){
  const dir=await mkdtemp(join(tmpdir(),'afterlight-ci-'))
  t.after(()=>rm(dir,{force:true,recursive:true}))
  const root=join(dir,'afterlight'),dist=join(root,'dist'),target=join(dir,'site')
  await mkdir(join(dist,'assets'),{recursive:true});await mkdir(join(root,'tools'))
  const version='0.1.0',worker='// fixture worker\n'
  const files={},data={
    'assets/macao-dusk.webp':art,[logoPath]:logo,[fontPath]:font,'THIRD-PARTY.txt':credit,
    'index.html':markup,'assets/index-fixture.css':sheet,...patch,
    'manifest.webmanifest':JSON.stringify({name:'GTAmo',short_name:'GTAmo',id:'./',scope:'./',start_url:'./',
      display:'standalone',icons,...manifest})
  }
  for(const name of ['GEODATA.txt','assets/worker-a.js','assets/long.glb','assets/cuts.glb',
    'macao.json.gz','mark.svg','ribbon.wasm','touch.png',...icons.map(i=>i.src),...Object.keys(data)]){
    if(name===omit)continue
    const bytes=data[name]??name
    files[name]=hash(bytes)
    await writeFile(join(dist,name),bytes)
  }
  const meta={game,version,files}
  const build=hash(JSON.stringify(meta)+worker).slice(0,20)
  const raw=JSON.stringify({...meta,build})+'\n'
  await writeFile(join(dist,'version.json'),raw)
  await writeFile(join(dist,'sw.js'),'const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify({...files,'version.json':hash(raw)})+';\n'+worker)
  await writeFile(join(root,'tools/service-worker.js'),worker)
  await writeFile(join(root,'package.json'),JSON.stringify({version}))
  return {root,dist,target,build,dir}
}
test('copies exactly the verified sealed bytes into a new release-only folder',async t=>{
  const {root,dist,target,build}=await sample(t)
  assert.equal(await verifyRelease(root,build,target),build)
  assert.deepEqual((await readdir(target,{recursive:true})).sort(),(await readdir(dist,{recursive:true})).sort())
  assert.deepEqual(await readFile(join(target,'sw.js')),await readFile(join(dist,'sw.js')))
  assert.deepEqual(await readFile(join(target,'assets/macao-dusk.webp')),webp)
  assert.deepEqual(await readFile(join(target,logoPath)),logo)
  assert.deepEqual(await readFile(join(target,fontPath)),font)
  assert.equal(JSON.parse(await readFile(join(target,'version.json'))).game,'GTAmo')
  await assert.rejects(verifyRelease(root,build,target))
})
test('rejects a wrong approval digest, missing asset, modified worker or changed payload',async t=>{
  const {root,dist,target,build}=await sample(t)
  await assert.rejects(verifyRelease(root,'0'.repeat(20),target))
  for(const name of ['sw.js','assets/long.glb','assets/macao-dusk.webp','manifest.webmanifest','version.json']){
    const path=join(dist,name),bytes=await readFile(path)
    await writeFile(path,Buffer.concat([bytes,Buffer.from(' ')]))
    await assert.rejects(verifyRelease(root,build,target));await writeFile(path,bytes)
  }
  await rename(join(dist,'assets/cuts.glb'),join(root,'removed.glb'))
  await assert.rejects(verifyRelease(root,build,target))
  await assert.rejects(readdir(target),{code:'ENOENT'})
})
test('rejects extra files, dotfiles, links, case mismatches, and linked directories',async t=>{
  const {root,dist,target,build}=await sample(t)
  for(const name of ['.env','assets/extra.js','readme.md']){
    await writeFile(join(dist,name),'n/a')
    await assert.rejects(verifyRelease(root,build,target));await rm(join(dist,name))
  }
  for(const alias of [link,symlink]){
    const name=join(dist,'index.html'),backup=join(root,'backup')
    await rename(name,backup);await alias(backup,name)
    await assert.rejects(verifyRelease(root,build,target));await rm(name);await rename(backup,name)
  }
  await rename(join(dist,'assets'),join(root,'outside'));await symlink(join(root,'outside'),join(dist,'assets'))
  await assert.rejects(verifyRelease(root,build,target))
  await assert.rejects(readdir(target),{code:'ENOENT'})
})
test('checks exact component spelling even on a case-insensitive host',async t=>{
  const {root}=await sample(t)
  await checkPaths(root,['dist/GEODATA.txt','dist/assets/long.glb'])
  await assert.rejects(checkPaths(root,['dist/geodata.txt']))
  await assert.rejects(checkPaths(root,['dist/Assets/long.glb']))
  await assert.rejects(checkPaths(root,['../outside']))
})

// These fixtures are internally consistent, including their version, worker and hashes.
// A release must also satisfy the public identity and offline asset contract.
async function rejectSealed(t,options,reason){
  const {root,build,target}=await sample(t,options)
  await assert.rejects(verifyRelease(root,build,target),reason)
  await assert.rejects(readdir(target),{code:'ENOENT'})
}
test('rejects a freshly sealed legacy or incorrectly cased game name',async t=>{
  for(const game of ['Macao Afterlight','GTAMO'])await rejectSealed(t,{game},/Unexpected version payload/)
})
test('rejects missing launch assets or invalid WebP content even after resealing',async t=>{
  for(const omit of ['assets/macao-dusk.webp','touch.png','mark.svg',...icons.map(i=>i.src),'manifest.webmanifest'])
    await rejectSealed(t,{omit},new RegExp(omit.replaceAll('.','\\.')))
  for(const art of [Buffer.from('not a WebP'),webp.subarray(0,-1)])
    await rejectSealed(t,{art},/Invalid launch WebP/)
})
test('rejects stale app labels and cross-scope launches even after resealing',async t=>{
  for(const manifest of [{name:'澳門夜行 · Macao Afterlight'},{short_name:'GTAMO'},{id:'/'},{scope:'/'},
    {start_url:'/play/'},{display:'browser'}])await rejectSealed(t,{manifest},/Manifest field/)
})
test('rejects missing, duplicate, stale and mislabelled home icons even after resealing',async t=>{
  for(const bad of [icons.slice(0,2),[...icons,icons[0]],[icons[0],icons[0],icons[2]],
    [{...icons[0],src:'lantern-192.png?v=old'},...icons.slice(1)],
    [{...icons[0],sizes:'512x512'},...icons.slice(1)],
    [{...icons[0],type:'image/svg+xml'},...icons.slice(1)],
    [...icons.slice(0,2),{...icons[2],purpose:'any'}]])
    await rejectSealed(t,{manifest:{icons:bad}},/Manifest icon/)
})

test('rejects missing, swapped and altered branded assets even under a fresh seal',async t=>{
  for(const omit of [fontPath,logoPath,'THIRD-PARTY.txt','assets/index-fixture.css'])
    await rejectSealed(t,{omit},/gtamo-|THIRD-PARTY|stylesheet/)
  for(const [asset,valid] of [[logoPath,logo],[fontPath,font]]){
    const tampered=Buffer.from(valid);tampered[tampered.length-3]^=1
    for(const bad of [webp,Buffer.from('wOF2'),tampered])
      await rejectSealed(t,{patch:{[asset]:bad}},/Unapproved GTAmo/)
  }
})
test('checks both title and pause logo positions and rejects hidden or decorative substitutes',async t=>{
  for(const bad of [markup.replace('id="loading"','id="loading" hidden'),
    markup.replace(picture,''),markup.replace(picture+'</h1></section>','</h1></section>'),
    markup.replace(picture,'<!--'+picture+'-->'),markup.replace(picture,'<template>'+picture+'</template>'),
    markup.replace('alt="GTAmo"','alt=""'),markup.replace('class="gameLogo"','hidden class="gameLogo"'),
    markup.replace('<header>','<header hidden>'),markup.replace('id="launchTitle"','id="retired"'),
    markup.replace(picture,picture+picture),markup.replace('./'+logoPath,'./assets/macao-dusk.webp'),
    markup.replace('width="2172"','width="1"'),markup.replace('src="./'+logoPath,'data-src="./'+logoPath)])
    await rejectSealed(t,{patch:{'index.html':bad}},/logo/)
})
test('requires the sealed local font, usable logo styles and complete upstream licence',async t=>{
  for(const bad of [sheet.replace('600 850','700'),sheet.replace('../'+fontPath,'/'+fontPath),
    sheet.replace(':root{font-family:GTAmo UI TC',':root{font-family:Arial'),
    sheet.replace('display:block','display:none'),sheet+'.gameLogo{opacity:0}',sheet+'#pause h1{display:none}',sheet+'#launchTitle{visibility:hidden}'])
    await rejectSealed(t,{patch:{'assets/index-fixture.css':bad}},/font|logo/)
  for(const bad of [credit.replace(ofl,''),credit.replace('SIL OFL 1.1','old'),credit.slice(0,-20),
    credit.replace('with Reserved Font Name', 'altered'),credit.replace('ofl/notosanstc','ofl/unrelated')])
    await rejectSealed(t,{patch:{'THIRD-PARTY.txt':bad}},/OFL/)
  await rejectSealed(t,{patch:{'index.html':markup.replace(' crossorigin','')}},/font preload/)
})

test('requires the source artwork, font, licence and full credit ahead of the build',async t=>{
  const {root,dist}=await sample(t)
  const put=async(name,data)=>{
    const path=join(root,name)
    await mkdir(join(path,'..'),{recursive:true})
    await writeFile(path,data)
  }
  for(const name of ['src','tests'])await mkdir(join(root,name))
  for(const name of ['package-lock.json','tsconfig.json','vite.config.ts','vercel.json',
      'tools/check-release.mjs','tools/seal.mjs','design/surfaces.json','tools/mark-release.mjs'])await put(name,'{}')
  for(const name of ['manifest.webmanifest','touch.png','mark.svg','assets/macao-dusk.webp',logoPath,fontPath,
      'GEODATA.txt','THIRD-PARTY.txt','macao.json.gz','ribbon.wasm','assets/long.glb','assets/cuts.glb',...icons.map(i=>i.src)])
    await put('public/'+name,await readFile(join(dist,name)))
  await put('index.html',markup)
  await put('design/type/OFL.txt',ofl)
  await assert.rejects(checkSource(root),/Missing file.*release-time\.json/)
  await put('release-time.json','{}')
  await checkSource(root)
  // A generated Rollup chunk and a node -e program live in string
  // literals. Relative references in the module itself still have to exist.
  await put('tests/reference.mjs',[`const chunk='new URL("./generated.wasm",import.meta.url)'`,
    `const command="import example from './vite.config.ts'"`].join('\n'))
  await checkSource(root)
  for(const reference of ["import './absent.ts'","import('./absent.mjs')","export {a} from './absent.js'",
    "new URL('./absent.wasm',import.meta.url)","new URL('./absent.wasm', import.meta.url)"]){
    await put('tests/checked.mjs',"const fixture='ignore'; "+reference)
    await assert.rejects(checkSource(root),/Missing file/)
  }
  await put('tests/checked.mjs',"import '../vite.config.ts'")
  await checkSource(root)
  for(const name of ['public/'+logoPath,'public/'+fontPath,'design/type/OFL.txt','public/THIRD-PARTY.txt','index.html']){
    const file=join(root,name),before=await readFile(file)
    await put(name,'test alteration')
    await assert.rejects(checkSource(root),/GTAmo asset|OFL|logo/)
    await rm(file)
    await assert.rejects(checkSource(root),/Missing file/)
    await put(name,before)
  }
})
