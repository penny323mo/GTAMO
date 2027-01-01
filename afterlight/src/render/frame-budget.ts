// A narrow desktop window alone is not a touch device.
// Some WebKit touch contexts report zero touch points.
export const touchDisplay=()=>matchMedia('(pointer:coarse)').matches&&(navigator.maxTouchPoints>0||'ontouchstart' in window)

const scales=[1,.825,.675,.55]
/** The street keeps its sharpness: at most a quarter off each way. Jagged edges are no cure for a slow picture. */
const sharp=[1,.875,.75]
export class FrameBudget{
  private ceiling=1
  private enabled=false
  private level=0
  private last?:number
  private duration=0
  private frames=0
  private misses=0
  private stalls=0
  private steady=0
  private longest=0
  private clear=0
  private recovery=6
  private probation=0
  /** Aim at sixty pictures a second, not only at thirty. */
  brisk=false
  /** What a picture took before the last step down was tried, and seconds to leave it alone when that did not help. */
  private trial=0
  private idle=0
  private get scales(){return this.brisk?sharp:scales}
  get ratio(){return this.enabled?Math.max(1,this.ceiling*this.scales[this.level]!):this.ceiling}
  configure(dpr:number,touch:boolean,automatic:boolean){
    const ceiling=Math.min(dpr,2)
    this.enabled=touch&&automatic&&ceiling>1
    if(!this.enabled||ceiling!==this.ceiling){
      this.level=this.probation=this.trial=this.idle=0
      this.recovery=6
    }
    this.ceiling=ceiling
    this.reset()
  }
  // A discontinuity clears the timing history, not the current resolution.
  reset(){
    this.last=undefined
    this.duration=this.frames=this.misses=this.longest=this.clear=this.stalls=this.steady=0
  }
  private lower(){
    if(this.level>=this.scales.length-1||this.ratio<=1)return false
    if(this.probation)this.recovery=Math.min(24,this.recovery*2)
    this.probation=0
    this.level++
    return true
  }
  sample(now:number){
    if(!this.enabled)return false
    const previous=this.last
    this.last=now
    if(previous===undefined)return false
    const ms=now-previous
    if(!(ms>0&&ms<=3000)){this.reset();return false}
    // A single interruption can't burn through the normal timing window.
    // Repeated foreground stalls must not keep resetting it indefinitely.
    // Pauses, visibility changes and option changes call reset separately.
    if(ms>750){
      const stalls=this.stalls+1
      this.reset()
      this.last=now
      if(stalls===3)return this.lower()
      this.stalls=stalls
      return false
    }
    const bounded=Math.min(ms,150)
    this.duration+=bounded
    this.longest=Math.max(this.longest,bounded)
    this.frames++
    // Four frames at 20 Hz between two freezes are still overloaded.
    // Keep the short interruption filter separate from the full window.
    if(this.stalls){
      this.steady=ms<=34.4?this.steady+1:0
      if(this.steady>=4)this.stalls=this.steady=0
    }
    if(ms>33.8)this.misses++
    if(this.duration<1000)return false
    this.stalls=this.steady=0

    // Rounding 30 Hz to 33/34 ms and an isolated long frame must not count
    // as sustained pressure. Recovery requires spare capacity, not just 30 Hz.
    // Discard the largest sample once. Clipping every miss to 50 ms hid
    // persistent 16.7 / 66.7 ms alternation (24 FPS) as a steady 30 Hz.
    const slow=this.misses>=6&&this.misses*4>=this.frames&&
      this.duration-this.longest>34.4*(this.frames-1)
    const fast=this.duration<=22*this.frames&&this.misses*20<=this.frames
    const each=(this.duration-this.longest)/Math.max(1,this.frames-1)
    this.duration=this.frames=this.misses=this.longest=0
    this.clear=fast&&this.level?this.clear+1:0
    if(slow&&this.lower()){
      this.trial=0
      this.reset()
      return true
    }
    if(this.brisk&&!slow){
      if(this.trial){
        // Fewer pixels, and no faster: the processor is the one that is busy. Give them back.
        const won=each<this.trial*.94
        this.trial=0
        if(!won){this.level--;this.idle=20;this.reset();return true}
      }
      if(this.idle>0)this.idle--
      else if(each>19&&this.level<2&&this.lower()){this.trial=each;this.reset();return true}
    }
    if(this.clear>=this.recovery){
      this.level--
      this.probation=3
    }else{
      if(this.probation>0&&--this.probation===0)this.recovery=6
      return false
    }
    this.reset()
    return true
  }
}
