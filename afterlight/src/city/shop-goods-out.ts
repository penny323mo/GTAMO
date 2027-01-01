import {things,type Thing,type ThingKind} from './street-things.ts'
import type {ShopAnchor} from './shop-signs.ts'
import type {Obstacle} from '../sim/physics.ts'

const out:Record<string,ThingKind[]>={
  cafe:['stools','easel'],noodles:['stools','stools','easel'],bakery:['easel','cartons'],tea:['easel','cartons'],
  clothes:['table','table','easel'],shoes:['table','easel'],toys:['table','cartons'],books:['table','easel'],
  flowers:['pots'],fruit:['pots','cartons'],grocer:['cartons','pots'],pharmacy:['cartons','easel'],hardware:['cartons','table'],
  electric:['cartons'],phones:['easel','table'],property:['easel'],salon:['easel'],optician:['easel'],laundry:['cartons'],pawn:[],
}
/** What shops have put out on the pavement: against their own front, never before
 * a door, and not at every shop. Whoever walks by keeps the rest of the width. */
export function goodsOut(shops:readonly ShopAnchor[],solids:readonly Obstacle[]):Thing[]{
  const list:Thing[]=[],cell=(v:number)=>Math.floor(v/6),key=(i:number,j:number)=>(i+32768)*65536+j+32768,near=new Map<number,Obstacle[]>()
  for(const o of solids){const k=key(cell(o.x),cell(o.z)),l=near.get(k);if(l)l.push(o);else near.set(k,[o])}
  const around=(x:number,z:number,hit:(o:Obstacle)=>boolean)=>{for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)if(near.get(key(cell(x)+i,cell(z)+j))?.some(hit))return true;return false}
  for(const s of shops){
    const f=s.front,kinds=f&&out[f.trade]
    if(!f||!kinds?.length||f.shut)continue
    const n=(Math.imul(s.seed^0x51ed27,0x2c1b3c6d)>>>8),want=n%20<8?0:n%20<16?1:2
    for(let i=0;i<want&&f.spots.length;i++){
      const at=f.spots[((n>>>5)+i*2)%f.spots.length]!,kind=kinds[((n>>>9)+i)%kinds.length]!,size=things[kind]
      if(list.some(t=>Math.hypot(t.x-at.x,t.z-at.z)<2))continue
      const c=Math.cos(s.yaw),q=Math.sin(s.yaw)
      // Lamp posts, trees and bins were there first, with room to squeeze by.
      if(around(at.x,at.z,o=>{const dx=o.x-at.x,dz=o.z-at.z,r=Math.max(o.width,o.depth)/2
        return Math.abs(dx*c-dz*q)<size.u/2+r+.2&&Math.abs(dx*q+dz*c)<size.v/2+r+.85}))continue
      list.push({kind,x:at.x,z:at.z,yaw:s.yaw+Math.PI,seed:n+i*977})
    }
  }
  return list
}
