// Aggregate references and repeatable measurements: tools/hero/measure-gait.mjs.
// These are authored anatomical controls for our +Z rig, not animation tracks.
type Rotation={x:number;y:number;z:number}
const rotation=():Rotation=>({x:0,y:0,z:0})
const side=()=>({shoulder:rotation(),elbow:rotation(),hand:rotation(),clavicle:rotation(),grip:0})
type Arm=ReturnType<typeof side>
export type GaitSample={spine:Rotation;chest:Rotation;L:Arm;R:Arm}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t

function swing(out:Arm,s:number,run:number,walkSize:number,runSize:number,c:number,sn:number,
    twice:number,twiceSin:number){
  const {shoulder,elbow,hand,clavicle}=out
  const wave=.925*c-.38*sn
  // The clavicle is implicit on the street rig. Fold its small elevation and
  // protraction corrections into the shoulder exactly once, in YXZ radians.
  clavicle.x=.012*wave
  clavicle.y=-s*mix(.016,.041,run)*(.65-.35*wave)
  clavicle.z=s*mix(.012,.033,run)+s*wave*mix(.013,.027,run)
  const walk=.004+walkSize*(.196*wave-.015*twice-.01*twiceSin)
  const pump=.143+runSize*(.49*wave+.018*twice+.043*twiceSin)
  shoulder.x=mix(walk,pump,run)+clavicle.x
  shoulder.y=-s*mix(.018-.031*sn,.104-.035*wave,run)+clavicle.y
  shoulder.z=s*mix(.003-.038*wave,.151-.092*wave,run)+clavicle.z
  // In bind pose the proxy's two arm links already differ by ~21 degrees.
  // Flexion peaks after the backswing, independently of humeral extension.
  elbow.x=mix(.038+walkSize*(.048*sn+.004*c-.054*twice),
    -1.352+runSize*(.127*c+.022*sn-.107*twice-.013*twiceSin),run)
  elbow.y=s*mix(-.018-.017*sn,-.058-.029*sn,run)
  elbow.z=s*mix(-.019+.012*c,-.063+.043*c,run)
  hand.x=mix(-.036+.014*sn,-.095+.037*sn-.027*twice,run)
  hand.y=s*mix(.041-.018*c,.085-.025*c,run)
  hand.z=-s*mix(.043+.014*sn,.093+.033*sn,run)
  out.grip=-s*mix(.29-.038*sn,1.053-.069*wave,run)
}

/** Phase zero is left contact, half a cycle later the right foot plants.
 * Local YXZ radians at full activity. The caller layers idle and turn banking.
 * Pass a scratch sample as the last argument to avoid allocations per person. */
export function gaitReference(phase:number,speed:number,runMix?:number,
    out:GaitSample={spine:rotation(),chest:rotation(),L:side(),R:side()}):GaitSample{
  const v=Number.isFinite(speed)?Math.abs(speed):0
  const r=clamp(runMix!==undefined&&Number.isFinite(runMix)?runMix:(v-1.95)/1.05)
  const a=(Number.isFinite(phase)?phase%1:0)*Math.PI*2
  const c=Math.cos(a),sn=Math.sin(a),twice=c*c-sn*sn,twiceSin=2*sn*c
  const walkSize=.68+.46*clamp((v-.45)/1.64),runSize=.91+.24*clamp((v-2.5)/3.25)
  const size=mix(walkSize,runSize,r)
  // Express the measured shoulder line relative to the animated hips. The
  // leading side rotates back just before heel strike, then drops in support.
  const pelvisYaw=-Math.cos(a+mix(.14,.71,r))*mix(.161,.225,r)
  const pelvisRoll=Math.sin(a-.31)*mix(.028,.034,r)
  const yaw=mix(.171*(.922*c-.386*sn),.317*(.972*c-.235*sn),r)*size-pelvisYaw
  const roll=mix(.066*(.474*c-.88*sn),.107*(.867*c-.498*sn),r)*size-pelvisRoll
  const load=mix(.52*twice-.85*twiceSin,-.39*twice-.92*twiceSin,r)
  out.spine.x=mix(.051+.009*load,.102+.0068*Math.min(6,v)+.014*load,r)
  out.spine.y=.46*yaw
  out.spine.z=.41*roll
  out.chest.x=mix(-.012+.004*load,.018+.004*load,r)
  out.chest.y=.54*yaw
  out.chest.z=.59*roll
  swing(out.L,1,r,walkSize,runSize,c,sn,twice,twiceSin)
  swing(out.R,-1,r,walkSize,runSize,-c,-sn,twice,twiceSin)
  return out
}
