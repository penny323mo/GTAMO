type At={x:number;y:number;z:number}
/** What the sun does to a lens in a wide square. In a street between tall houses half the
 * picture lies in shade and the print looks right; where everything ahead is in the sun the same
 * exposure bleaches paving, pale walls and haze alike. The eye closes down a little there. It asks
 * a few rays how much of the walls and the ground ahead the sun reaches, and never reads the picture. */
export class Iris{
  private wait=0
  private goal=1
  private now=1
  private fresh=true
  /** Most the picture is darkened, with all of it in the sun at noon. */
  static readonly least=.68
  get value(){return this.now}
  /** The next picture starts already adapted, after a jump to another place. */
  reset(){this.fresh=true;this.wait=0}
  static closed(lit:number){const t=Math.max(0,Math.min(1,(lit-.2)/.5));return 1-(1-Iris.least)*t*t*(3-2*t)}
  /** sight: metres to the first wall between two points. sun points at the sun.
   * night: 0 by day, 1 in the dark. */
  step(dt:number,eye:At,yaw:number,sight:(a:At,b:At)=>number,sun:At,night:number,rain=0){
    if((this.wait-=dt)<=0&&night<1){
      this.wait=.45
      let lit=0
      const reach=90,y=Math.max(eye.y,2.6),far=160
      const sunny=(x:number,h:number,z:number)=>sight({x,y:h,z},{x:x+sun.x*far,y:h+sun.y*far,z:z+sun.z*far})>far-.5?1:0
      for(let i=-3;i<=3;i++){
        const a=yaw+i*.3,s=Math.sin(a),c=Math.cos(a),d=sight({x:eye.x,y,z:eye.z},{x:eye.x+s*reach,y:y+reach*.06,z:eye.z+c*reach})
        // No wall at all: bright haze. Else a hand in front of it.
        lit+=d>reach-.5?1:sunny(eye.x+s*(d-.25),y+(d-.25)*.06,eye.z+c*(d-.25))
        const g=Math.min(9,d*.55);lit+=sunny(eye.x+s*g,eye.y-1.4,eye.z+c*g)
      }
      this.goal=Iris.closed(lit/14)
    }
    const want=1-(1-this.goal)*(1-night)*(1-.6*rain)
    this.now=this.fresh?want:this.now+(want-this.now)*(1-Math.exp(-dt*1.6))
    this.fresh=false
    return this.now
  }
}
