// Run from the repository root. The staging destination must be new.
// Reject unexpected paths and links before reading or staging release files.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lstat,mkdir,readdir,readFile,writeFile} from 'node:fs/promises'
import {dirname,join,relative,resolve,sep} from 'node:path'
import {pathToFileURL} from 'node:url'

const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const allowed=/^(?:assets\/[\w-][\w.-]*\.(?:js|css|wasm|ktx2|glb|ogg|webp|woff2)|index\.html|manifest\.webmanifest|mark\.svg|lantern-(?:192|512|mask)\.png|touch\.png|ribbon\.wasm|macao\.json\.gz|GEODATA\.txt|THIRD-PARTY\.txt)$/
const game='GTAmo'
const art='assets/macao-dusk.webp'
const logo='assets/gtamo-skyline.webp',font='assets/gtamo-tc.woff2'
const licence='design/type/OFL.txt'
// Byte length and SHA-256 of the reviewed OFL text bundled with the subset.
const oflBytes=4387
const oflHash='babcfe66c8a098b2fa279bc724a3a342f8124f77ce18941fbcc1bbb39823cded'
// These are the two reviewed originals. A fresh seal alone must not approve
// different artwork, a substituted font, or a stale licence notice.
const approved=new Map([
  [logo,'6297083c3916a438f4664254789cca649945d27793d05a788e85a2f7e34101dd'],
  [font,'0c187586d176a28d93a0e0e9da7c620c0ed04742858d402aff68094c65d7cac7']
])
const notice='--- GTAmo UI TC · Modified subset of Noto Sans TC · SIL OFL 1.1 ---\n'+
  'https://github.com/google/fonts/tree/3be1884c48c3e45b52ecc725676a08f87776373e/ofl/notosanstc\n'+
  'Modified for GTAmo. Traditional Chinese UI glyphs, custom weight range and WOFF2 encoding.\n\n'
function checkIdentity(payload){
  for(const [name,digest] of approved)
    assert.equal(hash(payload.get(name)),digest,'Unapproved GTAmo asset '+name)
  const credits=payload.get('THIRD-PARTY.txt'),start=credits.indexOf(notice)
  assert.ok(start!==-1&&start===credits.lastIndexOf(notice),'Missing or duplicate OFL notice')
  const offset=start+Buffer.byteLength(notice)
  assert.equal(hash(credits.subarray(offset,offset+oflBytes)),oflHash,'Incomplete or changed OFL text')
  const html=payload.get('index.html').toString()
    .replace(/<!--[\s\S]*?-->|<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
  // Validate the two real image elements in their own headings. A string
  // in a script, a preload or two references in just one panel do not count.
  const image='<img class="gameLogo" src="./'+logo+'" width="2172" height="724" alt="GTAmo" fetchpriority="high">'
  assert.equal(html.split(image).length,3,'Expected two logo images')
  const title=html.match(/<section\b(?![^>]*\s(?:hidden|style=|aria-hidden="true"))[^>]* id="loading"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  const pause=html.match(/<section\b[^>]* id="pause"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  assert.equal(title?.match(/<h1 id="launchTitle" aria-label="GTAmo">\s*([\s\S]*?)\s*<\/h1>/)?.[1],image,'Title logo')
  const header=pause?.match(/<header>([\s\S]*?)<\/header>/)?.[1]
  assert.equal(header?.match(/<h1>\s*([\s\S]*?)\s*<\/h1>/)?.[1],image,'Pause logo')
  assert.ok(html.includes('<link rel="preload" as="font" type="font/woff2" href="./'+font+'" crossorigin>'),'Local font preload')
  return html
}
function checkStyles(html,payload){
  const refs=Array.from(html.matchAll(/<link rel="stylesheet"(?: crossorigin)? href="\.\/(assets\/[\w.-]+\.css)">/g),m=>m[1])
  assert.ok(refs.length&&refs.every(file=>payload.has(file)),'Missing linked stylesheet')
  const css=refs.map(file=>payload.get(file).toString()).join('\n').replace(/\/\*[\s\S]*?\*\//g,'')
  const face=css.match(/@font-face\s*\{([^}]*font-family:\s*["']?GTAmo UI TC["']?;[^}]*)\}/)?.[1]
  assert.ok(face&&/src:\s*url\(["']?\.\.\/assets\/gtamo-tc\.woff2["']?\)\s*format\(["']woff2["']\)/.test(face)&&
    /font-weight:\s*600 850(?:;|$)/.test(face)&&/:root\s*\{[^}]*font-family:\s*["']?GTAmo UI TC["']?,/.test(css),'Local font face')
  assert.doesNotMatch(css,/(?:#launchTitle|#pause\s+h1|#pause\s+header|\.gameLogo)\s*\{[^}]*(?:display:\s*none|visibility:\s*hidden|opacity:\s*0(?:;|\}))/,'Hidden logo rule')
  const rules=Array.from(css.matchAll(/\.gameLogo\s*\{([^}]+)\}/g),m=>m[1])
  assert.ok(rules.length===1&&/(?:^|;)display:block(?:;|$)/.test(rules[0])&&
    /(?:^|;)width:100%(?:;|$)/.test(rules[0])&&/(?:^|;)height:auto(?:;|$)/.test(rules[0])&&
    !/(?:opacity|visibility|clip-path):/.test(rules[0]),'Missing or hidden logo style')
}
const icons=[
  ['lantern-192.png','192x192','any'],
  ['lantern-512.png','512x512','any'],
  ['lantern-mask.png','512x512','maskable']
]
const launchFiles=['manifest.webmanifest','mark.svg','touch.png',art,logo,font,...icons.map(([name])=>name)]
function checkLaunch(payload){
  const manifest=JSON.parse(payload.get('manifest.webmanifest'))
  const fields={name:game,short_name:game,id:'./',scope:'./',start_url:'./',display:'standalone'}
  for(const [key,value] of Object.entries(fields))assert.equal(manifest[key],value,'Manifest field '+key)
  assert.ok(Array.isArray(manifest.icons)&&manifest.icons.length===icons.length,'Manifest icon count')
  for(const [name,size,purpose] of icons){
    assert.ok(manifest.icons.some(i=>(i.src===name||i.src==='./'+name)&&i.type==='image/png'&&
      i.sizes===size&&(i.purpose===undefined?'any':i.purpose)===purpose),'Manifest icon '+name)
  }
  const bytes=payload.get(art)
  assert.ok(bytes.length>20&&bytes.toString('latin1',0,4)==='RIFF'&&bytes.readUInt32LE(4)===bytes.length-8&&
    bytes.toString('latin1',8,12)==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(bytes.toString('latin1',12,16))&&
    bytes.readUInt32LE(16)>0&&bytes.readUInt32LE(16)<=bytes.length-20,'Invalid launch WebP')
}
async function folder(path){
  assert.ok((await lstat(path)).isDirectory(),'Required real directory missing or linked')
}
async function regular(path){
  const stat=await lstat(path)
  assert.ok(stat.isFile()&&stat.nlink===1,'Link or non-regular file rejected')
}
export async function checkPaths(root,names){
  await folder(root)
  const dirs=new Map()
  for(const name of names){
    let current=root
    for(const part of name.split('/')){
      assert.ok(part&&part!=='.'&&part!=='..'&&!part.includes('\\'),'Invalid relative path')
      if(!dirs.has(current)){
        await folder(current)
        dirs.set(current,new Set(await readdir(current)))
      }
      assert.ok(dirs.get(current).has(part),'Missing file or case mismatch in '+name)
      current=join(current,part)
    }
    await regular(current)
  }
}
export async function checkSource(root){
  const paths=['package.json','package-lock.json','tsconfig.json','vite.config.ts','index.html','vercel.json',
    'release-time.json','tools/mark-release.mjs',
    'tools/check-release.mjs','tools/service-worker.js','tools/seal.mjs','public/GEODATA.txt','public/THIRD-PARTY.txt',
    'public/macao.json.gz','public/ribbon.wasm','public/assets/long.glb','public/assets/cuts.glb','design/surfaces.json',
    licence,...launchFiles.map(name=>'public/'+name)]
  const imports=new Set()
  for(const dir of ['src','tests']){
    for(const name of await readdir(join(root,dir),{recursive:true})){
      if(!/\.(?:ts|mjs)$/.test(name))continue
      const file=join(root,dir,name)
      const text=await readFile(file,'utf8')
      // Match the reference token before its opening quote. Skip complete
      // string literals containing generated source (e.g. node -e or a
      // simulated output chunk), which resolve outside the source module.
      const refs=/(?:\bfrom\s*|\bimport\s*\(?\s*|new URL\(\s*)['"](\.\.?\/[^'"\n]+?\.(?:ts|mjs|js|css|json|wasm|gz|glb))['"]|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g
      for(const match of text.matchAll(refs)){
        if(!match[1])continue
        if(match[0].startsWith('new URL')&&!/^,\s*import\.meta\.url/.test(text.slice(match.index+match[0].length)))continue
        imports.add(relative(root,resolve(dirname(file),match[1])).split(sep).join('/'))
      }
    }
  }
  await checkPaths(root,[...paths,...imports])
  assert.equal(hash(await readFile(join(root,licence))),oflHash,'Unexpected source OFL')
  const branding=new Map([['index.html',await readFile(join(root,'index.html'))]])
  for(const name of [...approved.keys(),'THIRD-PARTY.txt'])branding.set(name,await readFile(join(root,'public',name)))
  checkIdentity(branding)
  console.log('Exact path checks',paths.length,'inputs and',imports.size,'literal relative imports')
}

export async function verifyRelease(root,expected,target){
  await checkPaths(root,['package.json','tools/service-worker.js','dist/version.json','dist/sw.js'])
  const dist=join(root,'dist')
  const raw=await readFile(join(dist,'version.json'))
  const {build,files}=JSON.parse(raw)
  assert.match(build,/^[0-9a-f]{20}$/)
  if(target||expected!==undefined)assert.equal(build,expected,'Review and supply the exact build ID')
  const version=JSON.parse(await readFile(join(root,'package.json'))).version
  const meta={game,version,files}
  const source=await readFile(join(root,'tools/service-worker.js'),'utf8')
  assert.ok(raw.equals(Buffer.from(JSON.stringify({...meta,build})+'\n')),'Unexpected version payload')
  assert.equal(hash(JSON.stringify(meta)+source).slice(0,20),build,'Seal mismatch')
  const worker=await readFile(join(dist,'sw.js'))
  const header='const BUILD='+JSON.stringify(build)+',FILES='+JSON.stringify({...files,'version.json':hash(raw)})+';\n'
  assert.ok(worker.equals(Buffer.from(header+source)),'Worker header or code changed')
  const names=Object.keys(files)
  for(const name of names){
    assert.ok(allowed.test(name)&&!/(?:secret|\.env|\.pem|\.map$)/i.test(name),'Unapproved release file')
    assert.match(files[name],/^[0-9a-f]{64}$/)
  }
  assert.equal(new Set(names.map(n=>n.toLowerCase())).size,names.length,'Case collision')
  for(const name of ['index.html','GEODATA.txt','THIRD-PARTY.txt','macao.json.gz',
    'ribbon.wasm','assets/long.glb','assets/cuts.glb',...launchFiles])assert.ok(names.includes(name),name)
  assert.ok(names.some(n=>n.startsWith('assets/worker-')))
  await folder(join(dist,'assets'))
  const entries=[...await readdir(dist),...(await readdir(join(dist,'assets'))).map(n=>'assets/'+n)]
  assert.deepEqual(entries.sort(),[...names,'assets','version.json','sw.js'].sort(),'Unexpected or missing files')
  const payload=new Map([['version.json',raw],['sw.js',worker]])
  for(const name of names){
    const file=join(dist,name)
    await regular(file)
    const bytes=await readFile(file)
    assert.equal(hash(bytes),files[name],name)
    payload.set(name,bytes)
  }
  checkLaunch(payload)
  checkStyles(checkIdentity(payload),payload)
  if(target){
    await mkdir(target)
    await mkdir(join(target,'assets'))
    for(const [name,bytes] of payload)await writeFile(join(target,name),bytes,{flag:'wx'})
  }
  return build
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const root=resolve('afterlight')
  await checkPaths(process.cwd(),['afterlight/package.json'])
  if(process.argv[2]==='inputs')await checkSource(root)
  else{
    assert.ok(['verify','stage'].includes(process.argv[2]))
    const stage=process.argv[2]==='stage'
    const target=stage?join(process.env.RUNNER_TEMP,'afterlight-pages'):undefined
    const build=await verifyRelease(root,stage?process.env.EXPECTED_BUILD:undefined,target)
    console.log('Verified sealed build',build)
  }
}
