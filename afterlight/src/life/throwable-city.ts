import type {ThrowKind} from './throwable-model.ts'

type Ground=(x:number,z:number)=>number|undefined
type Spot=[string,ThrowKind,number,number,number,number]
/** Fictional gameplay placements in local metres, not survey observations.
 * Columns are walk id, type, X, Z, yaw and the measured render-skin offset
 * from walkFloor. The offsets do not alter the character's ground surface. */
const spots:Spot[]=[
  ['xian','crate',159.9538,28.6751,4.3365,-.024],
  ['alameda','bin',-187.1485,-19.178,3.2233,-.009],
  ['garden','can',-184.5828,143.878,.0823,.007],
  ['lotus','can',-184.7841,273.2565,3.0663,0],
  ['play','bin',-104.1372,255.4308,4.1721,.0115],
  ['art','crate',132.7036,72.1421,4.1192,-.024],
  ['ccm','can',197.67,77.2065,3.7697,.0001],
  ['star','can',-478.0627,-286.5162,3.3601,.016],
  ['arc','crate',-462.5698,-12.6283,5.9777,-.019],
  ['wynn','bin',-714.1882,-268.6563,3.622,.006],
  // The clipped Zone B grass here now sits 1 mm above street datum.
  ['mgm','can',-460.3214,379.6458,.6379,.001],
]
export const cityProps=spots.map(([walk,kind,x,z,yaw])=>({id:'walk-'+walk+'-'+kind,kind,x,z,yaw,size:1}))

/** Flat landing pads follow the actual artwork only close to these sites.
 * Blend out to the gameplay ground over 36 cm. Nonzero deck overrides win. */
export function citySurface(sample:Ground):Ground{
  return (x,z)=>{
    const base=sample(x,z)
    if(base)return base
    for(const pad of spots){
      const dx=x-pad[2],dz=z-pad[3],d2=dx*dx+dz*dz
      if(d2<1)return pad[5]*Math.min(1,(1-Math.sqrt(d2))/.36)
    }
    return base
  }
}

/** Rapier checks both directions of a collision mask. A floor must match
 * the body's low row AND its high column. Low bit 6 stays the kerb. */
export function propLayers(i:number){
  if(!Number.isInteger(i)||i<0||i>=48)throw new RangeError('Street prop collision capacity')
  const row=1<<(i%6),column=1<<(8+Math.floor(i/6))
  return {body:((row<<16)|0xff|column)>>>0,floor:((column<<16)|row)>>>0}
}
