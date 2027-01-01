/** Where the task marker goes, in clip coordinates, or nothing when it would only be in the way. */
export function markerPlace(x:number,y:number,behind:boolean,metres:number,foe=false):{x:number;y:number}|undefined{
  if(behind){x=-x;y=-y}
  // A rival in view already has a health bar; the damage shows there too.
  if(foe&&!behind&&Math.abs(x)<.96&&Math.abs(y)<.96&&metres<9)return
  const over=Math.max(Math.abs(x)/.86,Math.abs(y)/.62)
  if(behind||over>1){const k=1/Math.max(over,.001);x*=k;y*=k;if(behind&&over<1){x=(x<0?-1:1)*.86;y=0}}
  // Clear of the place name, map and job on the left and the buttons on the right.
  if(y>.3&&Math.abs(x)>.45)y=.3
  if(x<-.64&&y>-.14)y=-.14
  return {x,y}
}
