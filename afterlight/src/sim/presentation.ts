// Present contact once, even when a slow display would otherwise draw the
// recovery pose first. Carry the exact remaining time to the next draw.
export function presentSteps(remaining:number,dt:number,step:()=>boolean,undrawn?:()=>void){
  if(!(dt>0)||!Number.isFinite(remaining))throw Error('Invalid presentation time')
  while(remaining>=dt){
    const present=step()
    remaining-=dt
    if(present)break
    // On a slow display, the next fixed step would overwrite the root
    // before the footwear solver has seen this intermediate footprint.
    if(remaining>=dt)undrawn?.()
  }
  return remaining
}
