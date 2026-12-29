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

export function streetProfile(params:URLSearchParams,preview:boolean,pages:boolean){
  const profile=pages?{
    figure:figureChoice(params.get('figure')??'natural'),
    motion:params.get('motion')??'N',
    pace:params.get('pace')??'recorded',
    vehicle:params.get('vehicle')??'touring'
  }:gameplayProfile(params,preview)
  return {
    ...profile,
    strike:params.get('strike')??(pages?'cmu':null),
    response:params.get('response')??(pages?'brace':null),
    vault:params.get('vault')??(pages?'step':null)
  }
}
