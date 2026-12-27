import type {City,Point} from './types.ts'
import {lakeSource} from './nam-van-data.ts'

// OSM park 960068373 v2 uses one chord across a bend of way 484211669
// v22. Clip just that chord, only after the lake has joined land 1.
// Hash [joined host points, park points] so indices never apply to a new survey.
const joinedPair='e5ad51547e6537b6f5a27788759bc2da92b34ef959c1883588b41b99f2489f7a'

function crossing([x,z]:Point,[u,v]:Point,[a,b]:Point,[c,d]:Point):Point{
 const t=((a-x)*(d-b)-(b-z)*(c-a))/((u-x)*(d-b)-(v-z)*(c-a))
 return [x+t*(u-x),z+t*(v-z)]
}

export async function clipNamVanBank({meta,land,parks}:Pick<City,'meta'|'land'|'parks'>){
 if(!('sha256' in meta)||meta.sha256!==lakeSource||meta.asOf!=='2026-12-25T21:21:35Z')return
 const hosts=land.filter(l=>l.id===1),lawns=parks.filter(p=>p.id===960068373)
 if(hosts.length!==1||lawns.length!==1||!globalThis.crypto?.subtle)return
 const bank=hosts[0].points,p=lawns[0].points
 if(bank.length!==1522||p.length!==31)return
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([bank,p])))
 if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==joinedPair)return
 const start=crossing(p[14],p[15],bank[1025],bank[1024])
 const end=crossing(p[14],p[15],bank[1022],bank[1021])
 const bend=structuredClone(bank.slice(1022,1025)).reverse()
 lawns[0].points=[...p.slice(0,15),start,...bend,end,...p.slice(15)]
}
