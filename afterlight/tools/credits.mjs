import {readFile,writeFile,readdir} from 'node:fs/promises'
import {join} from 'node:path'
const pkgs=['three','@dimforge/rapier3d-compat','@supabase/supabase-js','@supabase/auth-js','@supabase/functions-js','@supabase/postgrest-js','@supabase/realtime-js','@supabase/phoenix','@supabase/storage-js','tslib','iceberg-js']
let credit='Macao Afterlight | Third-party notices\nGeodata attribution and database licence in GEODATA.txt.\n'
for(const name of pkgs){
 const dir=join('node_modules',name)
 const p=JSON.parse(await readFile(join(dir,'package.json'),'utf8'))
 const match=(await readdir(dir)).find(s=>/^licen[sc]e(\..+)?$/i.test(s))
 if(!match)throw Error('Missing licence '+name)
 credit+='\n--- '+name+' '+p.version+' ---\n'+await readFile(join(dir,match),'utf8')+'\n'
}
await writeFile('public/THIRD-PARTY.txt',credit.replace(/\r\n/g,'\n').replace(/[ \t]+$/gm,'').trimEnd()+'\n')
