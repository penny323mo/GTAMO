import {figureChoice} from './actors/figure-adapter.ts'

// The release channel selects the defaults. A diagnostic comparison may
// override a single system without altering the player's stored appearance.
export function gameplayProfile(params:URLSearchParams,preview:boolean){
  return {
    figure:figureChoice(params.get('figure')??(preview?'natural':null)),
    motion:params.get('motion')??(preview?'F':null),
    pace:params.get('pace')??(preview?'recorded':null),
    vehicle:params.get('vehicle')??(preview?'compliant':null)
  }
}
