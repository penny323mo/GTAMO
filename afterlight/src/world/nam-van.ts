import type {City} from './types.ts'
import {lakeRings,lakeSource} from './nam-van-data.ts'

// The PBF coast and the lake meet on the same 189 m edge, in opposite
// directions. Replacing it by the remainder of the lake ring cuts a bay
// into land 1. Existing water, ground, footpaths and charts all see it.
// Never connect an updated coastline to a different historical lake.
const packedCoast='7d2f32ac78524843bc4bd0fca2ec672678ff7c3049fa58db6b6a0e0825bf3aeb'
export async function attachNamVan({meta,land}:Pick<City,'meta'|'land'>){
 if(!('sha256' in meta)||meta.sha256!==lakeSource||meta.asOf!=='2026-12-25T21:21:35Z')return
 const [lake,...islands]=lakeRings
 const hosts=land.filter(p=>p.id===1)
 if(hosts.length!==1||islands.some(i=>land.some(p=>p.id===i.id)))return
 const host=hosts[0],p=host.points,b=lake.points
 if(p.length!==1190||!globalThis.crypto?.subtle)return
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(p)))
 if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==packedCoast)return
 const first=731,j=134
 if(p[first][0]!==b[j+1][0]||p[first][1]!==b[j+1][1]||p[first+1][0]!==b[j][0]||p[first+1][1]!==b[j][1])return
 const rest=[...b.slice(j+2),...b.slice(0,j)]
 host.points=[...p.slice(0,first+1),...structuredClone(rest),...p.slice(first+1)]
 land.push(...islands.map(({id,points})=>({id,points:structuredClone(points)})))
}
