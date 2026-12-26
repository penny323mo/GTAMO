import {hash} from './parked-geometry.ts'
import type {ParkedPlacement,VehicleKind} from './parked.ts'

type Side='north'|'south'
type Kerb=(x:number,side:Side)=>number
export type RomaBay=ParkedPlacement & {
 id:string;side:Side;estimated:true;width:number;depth:number;vacant:boolean
}

/** A visual layout, never a claim of surveyed or current meter coordinates.
 * Estimated rows use Roma's local coordinates (+X east along the one-way,
 * +Z school side). See design/roma-parking.md for dates, gaps and references. */
export function romaBays(curb:Kerb,grade=0):RomaBay[]{
 const bays:RomaBay[]=[]
 const row=(prefix:string,side:Side,x0:number,pitch:number,types:string,angle:number,empty:number[])=>{
   const north=side==='north'
   for(let i=0;i<types.length;i++){
     const kind:VehicleKind=types[i]==='s'?'scooter':types[i]==='v'?'van':'car'
     const small=kind==='scooter',x=x0+pitch*i,edge=curb(x,side)
     if(!Number.isFinite(edge+grade))throw RangeError('Invalid Roma bay surface')
     const seed=prefix.charCodeAt(0)*100+i+1
     const width=small?.904:2.24,depth=small?2.06:4.87
     const yaw=(north?angle:Math.PI+angle)+(small&&hash(seed+609)%6===0?Math.PI:0)
     const extent=.5*(width*Math.abs(Math.sin(yaw))+depth*Math.abs(Math.cos(yaw)))
     const z=edge+(north?1:-1)*(extent+(small?.13:prefix==='C'?.038:.071))
     const color=prefix==='D'&&i===0?0xeeeae2:prefix==='D'&&i===1?0x202833:undefined
     bays.push({id:prefix+(i+1),kind,side,seed,x,z,y:grade,yaw,color,width,depth,estimated:true,vacant:empty.includes(i)})
   }
 }
 row('A','north',16.8,.989,'ssssssssssssss',.162,[7])
 row('B','north',35.29,2.87,'cvvccvc',.339,[4])
 row('C','north',91.17,2.766,'vvcvcvccv',.013,[2])
 row('D','south',22.7,4.44,'vvcvcv',1.014,[4])
 row('E','south',58.03,4.44,'cvvvccvcv',1.014,[3,6])
 row('F','south',99.12,.992,'ssssssssssssssssss',.156,[1,7,13,14])
 return bays
}

// Direction here belongs to the rendered vehicle. The marked bay and
// its symmetric physics footprint stay fixed when a driver backs in.
const fleet:Record<string,readonly [number,0|1,boolean?]>={
 B1:[0x943d35,0], B2:[0xe6e5da,1,true], B3:[0x19364a,0], B4:[0xb8a084,1,true],
 B6:[0x483e48,1], B7:[0xe7e9ec,0],
 C1:[0xdbdbd9,0], C2:[0x34535b,1,true], C4:[0x6d343b,0], C5:[0xc4ccd1,0,true],
 C6:[0x314354,1], C7:[0x893d30,1], C8:[0x2e3239,0,true], C9:[0xd4ccba,0],
 D1:[0xeeeae2,1], D2:[0x202833,0], D3:[0x8b8071,0], D4:[0x425166,1,true], D6:[0xdfdeda,0],
 E1:[0xcbd3da,0], E2:[0x273345,0], E3:[0xd2c7b0,1,true], E5:[0x365256,1,true],
 E6:[0x632e32,0], E8:[0xe0e1de,1,true], E9:[0x3e4c56,1],
}

/** Seeded subsetting retains the same registration, paint and yaw for a given
 * bay at every occupancy. Per-vehicle offsets fit inside the larger bay. */
export function romaParking(curb:Kerb,grade=0,occupancy=1):ParkedPlacement[]{
 if(!Number.isFinite(occupancy)||occupancy<0||occupancy>1)throw RangeError('Invalid Roma parking density')
 const out:ParkedPlacement[]=[]
 for(const b of romaBays(curb,grade)){
   if(b.vacant||hash(b.seed+558)*2**-32>=occupancy)continue
   const small=b.kind==='scooter'
   const drift=(n:number)=>hash(b.seed+n)*2**-32-.5
   const shift=(small?.044:.124)*drift(11),yaw=b.yaw+drift(13)*(small?.075:.041)
   const finish=fleet[b.id]
   out.push({
     kind:b.kind,seed:b.seed,x:b.x+Math.cos(b.yaw)*shift,z:b.z-Math.sin(b.yaw)*shift,
     y:grade,yaw,color:finish?.[0]??b.color,style:finish?.[1],reversed:finish?.[2],
   })
 }
 return out
}
