import type {Obstacle} from './physics.ts'

// Keep the architectural envelope separate from its live contact surface.
// Roma, Rapier and the chase camera share the same obstacle references.
const slopedFronts=new WeakMap<Obstacle,number>()

export function setSlopedFront(box:Obstacle,height:number){
  slopedFronts.set(box,height)
}

export function contactFrontHeight(box:Obstacle|undefined){
  return box&&(box.frontHeight??slopedFronts.get(box))
}
