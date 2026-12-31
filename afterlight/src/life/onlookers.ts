interface Passer{id:number;x:number;y:number;z:number;alarm(from:{x:number;z:number},seconds:number):void;watch(at:{x:number;z:number},seconds:number):void}
/** How a street takes violence: those beside it run, those further off stop
 * and stare. Somebody on the ground clears more of the pavement than a slap. */
export function witness(people:readonly Passer[],at:{x:number;y:number;z:number},grave:boolean,victim?:number){
  const run=grave?13:6.5,see=grave?34:24
  for(const n of people){
    if(n.id===victim){n.alarm(at,9);continue}
    const d=Math.hypot(n.x-at.x,n.z-at.z)
    if(d>see||Math.abs(n.y-at.y)>1.7)continue
    // The bold ones hold on until it is close to them.
    if(d<run*(n.id%4?1:.6))n.alarm(at,grave?6+n.id%3:3.5)
    else if(n.id%5)n.watch(at,3.5+n.id%6)
  }
}
