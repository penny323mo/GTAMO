/** Pitch of a patrol car's electronic siren at a moment of its loop: two long
 * wails, then a run of quick yelps. */
const wail=3.4,yelp=.36,yelps=10
export const sirenSeconds=wail*2+yelp*yelps
const low=620,high=1480
export function sirenPitch(t:number){
  const long=t<wail*2,span=long?wail:yelp,k=((long?t:t-wail*2)%span)/span,top=long?.42:.5
  // The pitch climbs fast and slides back more slowly.
  const up=k<top?Math.sin(k/top*Math.PI/2):Math.cos((k-top)/(1-top)*Math.PI/2)**.8
  return low*(high/low)**up
}
/** One loop of it, as it leaves a horn speaker. Whole cycles, so it has no seam. */
export function sirenWave(rate:number){
  const n=Math.round(sirenSeconds*rate),out=new Float32Array(n)
  let cycles=0
  for(let i=0;i<n;i++)cycles+=sirenPitch(i/rate)/rate
  const fit=Math.round(cycles)/cycles
  let p=0
  for(let i=0;i<n;i++){
    const a=p*Math.PI*2
    // A driven horn: strong odd harmonics, a little of the even ones.
    out[i]=Math.tanh(1.9*(Math.sin(a)+.34*Math.sin(2*a+.4)+.3*Math.sin(3*a)+.12*Math.sin(5*a)))*.62
    p=(p+sirenPitch(i/rate)/rate*fit)%1
  }
  return out
}
