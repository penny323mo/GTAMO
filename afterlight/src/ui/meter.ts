/** ?fps=1: how smoothly the game really runs on this phone, for the owner to read out. */
export class Meter{
  private readonly box=document.createElement('output')
  private readonly times:number[]=[]
  private last=0
  private shown=0
  private readonly facts:()=>string
  constructor(facts:()=>string){
    this.facts=facts
    this.box.id='meter'
    this.box.style.cssText='position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 4px);transform:translateX(-50%);z-index:9;padding:3px 9px;border-radius:6px;background:#000a;color:#8dffb0;font:600 12px ui-monospace,monospace;pointer-events:none;white-space:nowrap'
    document.body.append(this.box)
  }
  tick(now:number){
    if(this.last)this.times.push(now-this.last)
    this.last=now
    if(now-this.shown<1000||!this.times.length)return
    this.shown=now
    const l=this.times.splice(0),mean=l.reduce((a,b)=>a+b,0)/l.length
    this.box.textContent=(1000/mean).toFixed(0)+' fps · 最長一格 '+Math.max(...l).toFixed(0)+' ms · '+this.facts()
  }
}
