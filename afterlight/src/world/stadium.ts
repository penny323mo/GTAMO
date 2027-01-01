import type {Point} from './types.ts'

/** Macau Stadium and the Olympic pool beside it, from the map. © OpenStreetMap contributors, ODbL 1.0.
 * A stand is the line of its lowest seats, walked with the field on the right hand, and how deep it is. */
export type Terrace={line:readonly Point[];rows:number;deep:number;high:number}
const main:readonly Point[]=[[-1440.1,3632.1],[-1439.9,3620.1],[-1439.2,3614.7],[-1437.1,3607.5],[-1434.4,3602.4],[-1431,3597.2],[-1423,3588.1],[-1398,3563.8],[-1360.6,3529.1],[-1349,3519.6]]
const north:readonly Point[]=[[-1330,3509.9],[-1320.7,3509.5],[-1311,3511.5],[-1299.2,3515.8],[-1291.1,3520.9],[-1281.9,3530.6],[-1275.5,3542.7],[-1271.9,3556.3]]
const east:readonly Point[]=[[-1271.9,3568.9],[-1274.5,3580.9],[-1278.7,3591.7],[-1296,3612.9],[-1349.4,3667.6],[-1360.8,3675.3],[-1372.4,3679.7],[-1385.7,3681.6],[-1399.5,3679.7],[-1415.2,3672.4],[-1427.9,3662],[-1437.3,3649]]
export const terraces:readonly Terrace[]=[{line:main,rows:22,deep:25,high:14.2},{line:north,rows:14,deep:16,high:7.6},{line:east,rows:14,deep:17.5,high:7.6}]
export const tread=.8,rise=.4,walk=2
/** A point on a terrace: the corner i of its line, d behind the lowest seats. */
export function behind(t:Terrace,i:number,d:number):Point{
  const p=t.line[i]!,a=t.line[i-1]??p,b=t.line[i+1]??p,u=Math.hypot(p[0]-a[0],p[1]-a[1]),v=Math.hypot(b[0]-p[0],b[1]-p[1])
  const n:Point=[(u?(p[1]-a[1])/u:0)+(v?(b[1]-p[1])/v:0),-(u?(p[0]-a[0])/u:0)-(v?(b[0]-p[0])/v:0)],l=Math.hypot(...n),k=u&&v?l/2:1
  return [p[0]+n[0]/l*d/k,p[1]+n[1]/l*d/k]
}
/** The building at the back of the seats, which nobody walks through. */
export const backOf=(t:Terrace):Point[]=>{const d=t.rows*tread+walk,n=t.line.map((_,i)=>i);return [...n.map(i=>behind(t,i,d)),...n.reverse().map(i=>behind(t,i,t.deep))]}
/** The pool: its long front, and how far the wall stands back behind the columns. */
const a:Point=[-1531,3605.5],b:Point=[-1623.8,3693.1],l=Math.hypot(b[0]-a[0],b[1]-a[1])
export const pool={x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,c:(b[0]-a[0])/l,s:-(b[1]-a[1])/l,half:l/2,porch:5,hall:51,end:13}
export const poolAt=(u:number,v:number):Point=>[pool.x+u*pool.c+v*pool.s,pool.z-u*pool.s+v*pool.c]
export const poolRing:readonly Point[]=[poolAt(-pool.half,-pool.porch),poolAt(pool.half-pool.end,-pool.porch),poolAt(pool.half-pool.end,-21),[-1610.9,3715.7],[-1606.1,3719.1],[-1603.4,3717.4],[-1584.5,3738.1],[-1575.8,3736.1],[-1569,3732.4],[-1561,3727.1],[-1554.5,3721.3],[-1549.3,3715.3],[-1545.8,3707.5],[-1543.6,3699.2],[-1534.3,3690],[-1528.3,3689.6],[-1520.1,3687.2],[-1512.6,3682.8],[-1508,3678],[-1503.1,3670.8],[-1498.2,3662.1],[-1487.9,3651.3]]
export const stadiumLots:ReadonlyMap<number,number>=new Map([[405588366,14.2],[500566849,7.6],[500566850,7.6],[405588365,8.8],[405588367,15],[163731864,10]])
/** What is left standing in the way of each. */
export const stadiumBodies:ReadonlyMap<number,readonly Point[]>=new Map([[405588366,backOf(terraces[0]!)],[500566849,backOf(terraces[1]!)],[500566850,backOf(terraces[2]!)],[163731864,poolRing]])
/** The rooms behind the eastern seats, and the sports hall. */
export const eastRooms:readonly Point[]=[[-1263.4,3594.1],[-1259.9,3595.6],[-1248.9,3600.3],[-1248.6,3600.4],[-1242.4,3603.0],[-1247.5,3613.7],[-1252.2,3621.6],[-1258.5,3629.5],[-1262.4,3633.1],[-1334.8,3700.8],[-1339.7,3704.1],[-1342.9,3706.2],[-1355.1,3710.7],[-1356.9,3703.5],[-1360.7,3690.4],[-1354.0,3687.3],[-1347.2,3683.3],[-1340.9,3678.7],[-1272.0,3608.1],[-1265.2,3597.0]]
export const sportsHall:readonly Point[]=[[-1490.9,3567.9],[-1452.0,3579.9],[-1461.0,3597.2],[-1465.6,3612.9],[-1466.5,3625.5],[-1486.3,3619.3],[-1496.0,3616.3],[-1495.2,3612.1],[-1504.6,3609.4],[-1498.3,3590.4]]
