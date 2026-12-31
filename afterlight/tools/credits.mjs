import {readFile,writeFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
const pkgs=['three','@dimforge/rapier3d-compat','@supabase/supabase-js','@supabase/auth-js','@supabase/functions-js','@supabase/postgrest-js','@supabase/realtime-js','@supabase/phoenix','@supabase/storage-js','tslib','iceberg-js']
let credit='GTAmo | Third-party notices\nGeodata attribution and database licence in GEODATA.txt.\n'
// The original landmark supplement stays independently reproducible.
const grant=JSON.parse(await readFile('design/roma/carvalho-access.json','utf8'))
credit+='\n--- Ponte Governador Nobre de Carvalho · bus and taxi access ---\n'
credit+='© OpenStreetMap contributors · ODbL 1.0\nhttps://www.openstreetmap.org/copyright\n'
credit+='https://opendatacommons.org/licenses/odbl/1-0/\n'
credit+='Source https://download.geofabrik.de/asia/china/macau/\n'
credit+='Ten ways with selected access tags, directions and projected points in metres as in GEODATA.txt.\n'
credit+='--- ODbL supplement / JSON ---\n'+JSON.stringify(grant)+'\n'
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
credit+='\n'+await readFile('design/hero/motion-credits.txt','utf8')
credit+='\n--- Microsoft Rocketbox Avatar Library · MIT License ---\n'+await readFile('design/people/rocketbox-mit.txt','utf8')
credit+='\n'+await readFile('design/people/action-credits.txt','utf8')
credit+='\n'+await readFile('design/cars/credits.txt','utf8')+'\n'+await readFile('design/cars/mpl-2.0.txt','utf8')
credit+='\n'+await readFile('design/sound/credits.txt','utf8')
credit+='\n'+await readFile('design/landmarks/credits.txt','utf8')
credit+='\n--- Basis Universal transcoder, Binomial LLC ---\nhttps://github.com/BinomialLLC/basis_universal\n'
credit+=await readFile('design/basis-apache-2.0.txt','utf8')
credit+='\n--- GTAmo UI TC · Modified subset of Noto Sans TC · SIL OFL 1.1 ---\n'
credit+='https://github.com/google/fonts/tree/3be1884c48c3e45b52ecc725676a08f87776373e/ofl/notosanstc\n'
credit+='Modified for GTAmo. Traditional Chinese UI glyphs, custom weight range and WOFF2 encoding.\n\n'
credit+=await readFile('design/type/OFL.txt','utf8')
const output=credit.replace(/\r\n/g,'\n').replace(/[ \t]+$/gm,'').trimEnd()+'\n'
const file='public/THIRD-PARTY.txt'
if(process.argv.includes('--check')){
 if(await readFile(file,'utf8')!==output)throw Error('Stale credits in '+file)
}else await writeFile(file,output)
