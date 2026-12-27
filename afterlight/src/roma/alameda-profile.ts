/** Alameda Dr. Carlos d'Assumpção, east kerb at Rua de Roma.
 * © OpenStreetMap contributors, ODbL 1.0. Inset depths and ramps
 * are visual fits. See design/roma-west-street.md. */
import type {ParkedPlacement} from './parked.ts'
import type {Location} from './furnish-layout.ts'
export const alamedaWay=770557476,parkCross=36.37
export const alamedaMin=-32.38,alamedaMax=43.88
const kerb:[number,number][]=[
 [alamedaMin,0],[-30.72,0],[-30.16,.14],[-29.71,.48],[-29.06,2.11],[-28.6,2.48],[-28.15,2.55],
 [-16.08,2.55],[-15.41,2.36],[-14.98,1.98],[-14.48,.53],[-14.12,.16],[-13.65,0],
 [12.75,0],[13.12,.11],[13.56,.46],[14.27,2.12],[14.69,2.46],[15.12,2.53],
 [30.91,2.53],[31.43,2.37],[31.81,2.02],[32.47,.42],[32.94,.09],[33.36,0],[alamedaMax,0]
]
// The road is slightly skew relative to local Z. Exact OSM anchors used
// for the zebra and both ends at the junction. Never move the lane axis.
export const gardenEdge=(z:number)=>z<0?-144.91+z*.25/55.13:
 z<=8.15?-144.91+z*.04/8.15:z<=22.64?-144.87+(z-8.15)*.07/14.49:
 z<=parkCross?-144.8+(z-22.64)*.06/13.73:-144.74+(z-parkCross)*.12/26.19
export const officeWall=(z:number)=>z<0?-135.69+(z+16.36)*1.32/53.62:-134.95+(z-9.72)*.79/53.83
export function bayEdge(z:number){
 const x=gardenEdge(z)
 for(let i=1;i<kerb.length;i++)if(z<=kerb[i][0]){
   const [a,u]=kerb[i-1],[b,v]=kerb[i]
   return x+u+(v-u)*Math.max(0,(z-a)/(b-a))
 }
 return x
}
export const alamedaRuns=[[-32.38,-16.56],[9.92,43.88]]
export function alamedaSeries(lo:number,hi:number){
 const stops=new Set([lo,hi,...kerb.map(s=>s[0]),8.15,22.64,alamedaMin+1.36,alamedaMax-1.36])
 for(const d of [-1.91,-1.35,0,1.35,1.91])stops.add(parkCross+d)
 for(let i=Math.ceil(lo);i<hi;i++)stops.add(i)
 return [...stops].filter(z=>z>=lo&&z<=hi).sort((a,b)=>a-b)
}
const clamp=(t:number)=>Math.max(0,Math.min(1,t))
export function bayHeight(z:number,d:number){
 const taper=clamp(Math.min(z-alamedaMin,alamedaMax-z)/1.36)
 const drop=clamp((Math.abs(z-parkCross)-1.35)/.56)
 return .105*taper*Math.max(drop,clamp((d-.19)/1.17))
}
export function alamedaGround(x:number,z:number){
 if(x< -145.1||x> -134.34||z<alamedaMin||z>alamedaMax||!Number.isFinite(x+z))return
 if(z> -16.56&&z<9.92){
   if(x<=-144.74&&(z<=-8.6||z>=4.62)&&x>=gardenEdge(z))return .105
   return
 }
 if(x<gardenEdge(z)||x>officeWall(z)+.12)return
 const d=x-bayEdge(z)
 return d<0?0:bayHeight(z,d)
}

export function alamedaParking():ParkedPlacement[]{
 return [-25.11,-19.13,17.77,28.17].map((z,i)=>({
   kind:i===0?'van':'car',seed:861220+i,x:gardenEdge(z)+1.27,z,
   yaw:.0044+(i%2?-.017:.013),color:[0x394751,0xe2e2db,0x242427,0x465052][i]
 }))
}
export function alamedaFurniture():Location[]{
 const set:Location[]=[]
 for(const [kind,x,z,size] of [
    ['tree',-141.53,-25.46,.96],['arm',-141.91,-18.36,.99],
    ['tree',-142.09,13.18,1.17],['tree',-141.36,25.27,1.04],
    ['meter',-141.97,20.64,1],['meter',-142.04,-22.46,1],
    ['arm',-143.63,33.54,1],['tree',-142.56,40.49,1.1],
 ] as const){
   set.push({kind,x,z,y:.105,size,side:z<0?'north':'south',id:'A-'+kind+'-'+z,
    variant:198+set.length,setback:x-bayEdge(z),source:'westCourt',estimated:true,yaw:-Math.PI/2})
 }
 return set
}
