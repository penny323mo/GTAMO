// What body damage costs a driven vehicle. The original rule took up to 72%
// of the top speed from the first dent on, and held a write-off at 14 km/h.
export type Wear={top(damage:number):number;power(damage:number):number;limp:number
  /** Damage from losing this much speed, in metres a second, beyond a harmless bump. */
  harm(lost:number):number}
export const brittle:Wear={top:d=>1-.72*d,power:d=>1-.6*d,limp:4,harm:v=>v*v*.004}
const loss=(damage:number)=>Math.max(0,Math.min(1,(damage-.55)/.45))
/** A dented car keeps its pace. A write-off can still reach a garage. One
 * tree at 60 km/h costs a quarter of the car, not all of it. */
export const enduring:Wear={top:d=>1-.35*loss(d),power:d=>1-.3*loss(d),limp:8,harm:v=>Math.min(.4,v**1.5*.0045)}
