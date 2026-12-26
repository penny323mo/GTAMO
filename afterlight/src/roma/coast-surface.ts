import {contains} from '../world/index.ts'
import {apron,bridge} from './coast-survey.ts'
import type {Point} from '../world/types.ts'

// The mapped mainland ends at z=265.6, 1.97 metres before the bridge polygon.
// Extend the end wall back over the last half metre of solid pavement.
export const landing:Point[]=[[-189.78,265.08],[-181.66,265.08],[-181.73,267.63],[-189.72,267.63]]
export const deckLevel=.04

/** Call after vehicle roads, before the ordinary ground/water query. No sea infill. */
export function coastSurface(x:number,z:number):number|undefined{
  if(x< -202||x> -169||z<265||z>363)return
  if(contains(x,z,landing)||contains(x,z,bridge)||contains(x,z,apron))return deckLevel
}
