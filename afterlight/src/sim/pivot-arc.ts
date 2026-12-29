import {pivotHeading} from '../actors/pivot-takes.ts'

// 143_32 is baked every other source frame from 336. Enter at 352 and
// hand off at 500. The simulation owns both the sweep and facing so an
// attack can take control on any tick, even between displayed frames.
export const pivotSeconds=.46
export const pivotFrame=(phase:number)=>352+(500-352)*phase
const start=pivotHeading[8],span=pivotHeading.at(-1)!-start
export function pivotFraction(phase:number){
 const i=(pivotFrame(phase)-336)/2,k=Math.min(pivotHeading.length-2,Math.floor(i))
 return (pivotHeading[k]+(pivotHeading[k+1]-pivotHeading[k])*(i-k)-start)/span
}
