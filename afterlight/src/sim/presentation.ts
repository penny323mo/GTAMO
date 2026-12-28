// Present contact once, even when a slow display would otherwise draw the
// recovery pose first. Carry the exact remaining time to the next draw.
// RAF stamps can straddle a tick boundary (14, 25, 11 ms on WebKit).
// If a regular 60 or 30 Hz frame falls just short, borrow at most 1/4
// tick. Keep that debt in the accumulator, even at an impact-frame break.
// No prediction for a backlog, a suspended frame or a high-refresh half tick.
export function presentSteps(remaining:number,dt:number,step:()=>boolean,undrawn?:()=>void,elapsed?:number,previous=elapsed){
  if(!(dt>0)||!Number.isFinite(remaining))throw Error('Invalid presentation time')
  let debt=0
  if(elapsed!==undefined&&elapsed>=dt*.6&&elapsed<=dt*2.4&&remaining-elapsed<dt){
    const target=(elapsed<dt*1.75?1:2)*dt
    const short=target-remaining
    // A long, late callback can sit just across the *next* boundary.
    // Carry it once. The backlog check above prevents another deferral.
    // A sustained intermediate refresh rate (e.g. 40 Hz) needs both
    // ticks on alternate frames. Don't defer its second one at contact.
    // Across a short/long pair, only treat the second frame as late
    // when their *combined* duration rounds to two ticks, not three.
    const isolated=previous!==undefined&&(previous>dt*2.4||previous<dt&&previous+elapsed<dt*2.5)
    const late=target===dt&&isolated&&elapsed>dt*1.16&&short<=-dt&&short>=-dt*1.25
    if(short>0&&short<=dt*.25||late){
      debt=short
      remaining=target
    }
  }
  while(remaining>=dt){
    const present=step()
    remaining-=dt
    if(present)break
    // On a slow display, the next fixed step would overwrite the root
    // before the footwear solver has seen this intermediate footprint.
    if(remaining>=dt)undrawn?.()
  }
  return remaining-debt
}
