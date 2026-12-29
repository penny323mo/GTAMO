import type {AxleBody} from './axle-dynamics.ts'

// Fictional compact saloon. The 180 kg nose module stops at the accepted
// full bumper sweep. The other 1170 kg continues inside that envelope on
// two yielding longitudinal rails. Positive local +Z is the front.
const kg=1170,tau=.021,yieldSpeed=1.7,maxStroke=.449
export class CageRails {
  offset=0;stroke=0;elapsed=0;duration=0
  private anchored=0;private anchoredSpeed=0;private carriedSpeed=0
  get velocity(){return this.anchoredSpeed+this.carriedSpeed}
  beginStep(){this.frameImpulse=this.carriedSpeed=0}

  /** The parked-body solver has already exchanged centre-of-mass momentum.
   * Allocate 42% of the dissipated work to our two front rails at a nominal
   * 220 kN combined crush force. The 180 kg nose moves back while the
   * 1170 kg cabin moves forward, leaving the swept centre unchanged. */
  fold(b:AxleBody,work:number){
    const length=Math.min(maxStroke-this.stroke,.42*work/220000)
    if(length<=0)return
    const advance=length*180/(kg+180)
    this.stroke+=length;this.offset+=advance
    this.carriedSpeed+=advance*60
    for(let i=0;i<4;i++)b.travel[i]+=advance
  }
  momentum=0;force=0;work=0;incoming=0;faceImpulse=0;frameImpulse=0;energy=0
  get loading(){return this.elapsed<this.duration}
  engage(into:number,along:number){
    // A corner hit, side contact or low-speed parking touch cannot send
    // the cabin through the longitudinal rails. The rails yield once.
    if(this.incoming||this.stroke>=maxStroke||along>-.93||into<=2.3)return
    this.incoming=this.anchoredSpeed=into
    this.frameImpulse=this.faceImpulse=180*into
    this.momentum=kg*into
    this.energy=.5*kg*into*into
    this.duration=tau*Math.log1p(into/yieldSpeed)
    this.force=kg*(into+yieldSpeed)/tau
  }
  // Exact integration of m dv/dt = -c v - F_y through v = 0. The returned
  // time is the remainder of the fixed step available for elastic unloading.
  advance(h:number,b:AxleBody){
    if(!this.loading||h<=0)return h
    const dt=Math.min(h,this.duration-this.elapsed)
    this.elapsed+=dt
    const q=Math.exp(-this.elapsed/tau)
    const s=tau*(this.incoming+yieldSpeed)*(1-q)-yieldSpeed*this.elapsed
    const travel=Math.min(maxStroke-this.stroke,s-this.anchored)
    this.anchored=s
    this.stroke+=travel;this.offset+=travel
    for(let i=0;i<4;i++)b.travel[i]+=travel
    if(this.stroke>=maxStroke)this.duration=this.elapsed
    this.anchoredSpeed=this.loading?Math.max(0,(this.incoming+yieldSpeed)*q-yieldSpeed):0
    this.frameImpulse+=this.momentum-kg*this.anchoredSpeed
    this.momentum=kg*this.anchoredSpeed
    this.force=this.loading?kg*(this.anchoredSpeed+yieldSpeed)/tau:0
    this.work=this.energy-.5*kg*this.anchoredSpeed*this.anchoredSpeed
    return h-dt
  }
  /** The undamaged outer footprint continues protecting the shorter shell.
   * While backing away, use the already clear reverse path to bring the
   * conservative origin back under the cabin. The visible travel and wheel
   * arc still equal the accepted reverse distance. No new space is claimed. */
  withdraw(along:number,side:number,turn:number){
    if(!this.offset||this.loading||along>=0||Math.abs(side)>.0001||Math.abs(turn)>.0001)return 1
    const change=Math.min(this.offset,-along)
    this.offset-=change
    return 1+change/along
  }
}
