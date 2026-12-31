import {Quaternion,Vector3,type PerspectiveCamera} from 'three'

/** Glides from the driving view to the walking one when somebody gets out with
 * no door movement to cover the change. The walking view goes on solving its
 * own place: only the picture is blended, and put right again before each solve. */
export class ViewHandover{
  private readonly eye=new Vector3()
  private readonly turn=new Quaternion()
  private readonly trueEye=new Vector3()
  private readonly trueTurn=new Quaternion()
  private t=1
  private shown=false
  begin(c:PerspectiveCamera){this.eye.copy(c.position);this.turn.copy(c.quaternion);this.t=0;this.shown=false}
  /** Before the walking view is worked out. */
  before(c:PerspectiveCamera){
    if(!this.shown)return
    c.position.copy(this.trueEye);c.quaternion.copy(this.trueTurn);this.shown=false
  }
  /** Once it stands, and nothing else will move it. */
  after(c:PerspectiveCamera,dt:number){
    if(this.t>=1)return
    // Repainted without a new solve: the picture still holds the last blend.
    this.before(c)
    this.t=Math.min(1,this.t+dt/.6)
    if(this.t>=1||c.position.distanceTo(this.eye)>14){this.t=1;return}
    this.trueEye.copy(c.position);this.trueTurn.copy(c.quaternion);this.shown=true
    const k=this.t*this.t*(3-2*this.t)
    c.position.lerpVectors(this.eye,this.trueEye,k);c.quaternion.slerpQuaternions(this.turn,this.trueTurn,k)
    c.updateMatrixWorld()
  }
}
