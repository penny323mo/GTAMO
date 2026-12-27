import {readFile,writeFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
const pkgs=['three','@dimforge/rapier3d-compat','@supabase/supabase-js','@supabase/auth-js','@supabase/functions-js','@supabase/postgrest-js','@supabase/realtime-js','@supabase/phoenix','@supabase/storage-js','tslib','iceberg-js']
let credit='GTAmo | Third-party notices\nGeodata attribution and database licence in GEODATA.txt.\n'
for(const name of pkgs){
 const dir=join('node_modules',name)
 const p=JSON.parse(await readFile(join(dir,'package.json'),'utf8'))
 const match=(await readdir(dir)).find(s=>/^licen[sc]e(\..+)?$/i.test(s))
 if(!match)throw Error('Missing licence '+name)
 credit+='\n--- '+name+' '+p.version+' ---\n'+await readFile(join(dir,match),'utf8')+'\n'
}
credit+='\n--- Poly Haven street surface materials · CC0 1.0 ---\nhttps://polyhaven.com/license\n'
for(const s of JSON.parse(await readFile('design/surfaces.json','utf8'))){
 credit+=s.id+' by '+s.authors.join(' & ')+' · '+s.source+'\n'
}
credit+='\n--- Character art · fitted and modified for GTAmo ---\n'
for(const a of JSON.parse(await readFile('design/hero/sources.json','utf8'))){
 credit+=a.title+' · '+a.license+'\n'+a.source+'\n'
}
const ink=JSON.parse(await readFile('design/hero/ink-source.json','utf8'))
credit+=ink.name+' by '+ink.author+' · '+ink.license+'\n'+ink.terms+'\n'+ink.source+'\n'
credit+='https://creativecommons.org/publicdomain/zero/1.0/\n'
credit+='\n--- Character locomotion · Rokoko free walk and run cycles ---\n'
credit+='02-walkforward and 05-running-treadmill · measured and retargeted for GTAmo.\n'
credit+='https://www.rokoko.com/resources/rokoko-mocap-16-free-walk-and-run-cycle-animations\n'
credit+='\n--- Basis Universal transcoder, Binomial LLC ---\nhttps://github.com/BinomialLLC/basis_universal\n'
credit+=await readFile('design/basis-apache-2.0.txt','utf8')
credit+='\n--- GTAmo UI TC · Modified subset of Noto Sans TC · SIL OFL 1.1 ---\n'
credit+='https://github.com/google/fonts/tree/3be1884c48c3e45b52ecc725676a08f87776373e/ofl/notosanstc\n'
credit+='Modified for GTAmo. Traditional Chinese UI glyphs, custom weight range and WOFF2 encoding.\n\n'
credit+=await readFile('design/type/OFL.txt','utf8')
await writeFile('public/THIRD-PARTY.txt',credit.replace(/\r\n/g,'\n').replace(/[ \t]+$/gm,'').trimEnd()+'\n')
