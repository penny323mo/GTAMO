/** A Safari toolbar transition only changes the available height a little.
 * A fold, rotation or window split can replace all pointer coordinates.
 * No posture API, UA check or fixed hardware resolution is required. */
export function changedSurface(w:number,h:number,nextW:number,nextH:number){
  return Math.abs(w-nextW)>1 || (w>h)!==(nextW>nextH) ||
    Math.abs(h-nextH)>Math.max(64,.16*Math.min(nextH,h))
}
export function watchSurface(cancel:()=>void,signal:AbortSignal){
  let width=innerWidth,height=innerHeight
  const resize=()=>{
    const reset=changedSurface(width,height,innerWidth,innerHeight)
    width=innerWidth;height=innerHeight
    if(reset)cancel()
  }
  window.addEventListener('resize',resize,{signal})
  window.visualViewport?.addEventListener('resize',resize,{signal})
  window.addEventListener('orientationchange',cancel,{signal})
  window.addEventListener('pagehide',cancel,{signal})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel()},{signal})
}
