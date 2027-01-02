// node tools/gis/bus-routes.mjs <overpass bus stops .json> public/macao.json.gz src/world/stop-routes.ts
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const [,,stops,map,to]=process.argv
const routes=new Map(JSON.parse(readFileSync(stops)).elements.map(e=>[e.id,e.tags.route_ref])),{stops:known}=JSON.parse(gunzipSync(readFileSync(map)))
const rows=known.map(s=>[s.id,(routes.get(s.id)??'').split(/[;,]/).map(r=>r.trim().toUpperCase()).filter(r=>/^[A-Z0-9]{1,5}$/.test(r))]).filter(r=>r[1].length)
writeFileSync(to,'/** Bus routes calling at each stop, from OpenStreetMap (route_ref, January 2027). Written by tools/gis/bus-routes.mjs. */\nexport const stopRoutes:Readonly<Record<number,string>>={'+rows.map(([i,r])=>i+":'"+r.join(' ')+"'").join(',')+'}\n')
