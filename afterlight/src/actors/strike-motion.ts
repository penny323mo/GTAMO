import {Vector3} from 'three'
import {createKickMotion} from './kick-contact.ts'
import type {EncounterPose} from '../life/encounters-pose.ts'
import {clamp,mix,rotate,smooth,type Arm,type Body,type Chain} from './encounter-pose-ik.ts'

// World-metre distance from the resident's root to the guarded waist,
// including the leading knuckles. The near meshes have different coat cuts
// and build scales. Keep the same contact through recoil, independent of LOD.
const waist=[.216,.193,.189,.204,.185,.195,.221,.217]
type Attack=EncounterPose&{offhand?:boolean}
type Arms=readonly {arm:Arm,leg:Chain,s:number}[]

/** The simulation owns the striking side and the hit window. All movement is
 * sampled from that same timeline, including replays and skipped draw ticks.
 * Coordinates are in the rig frame (+Z forward, -X on the right). */
export function createStrikeMotion(actor:Body,arms:Arms,kick:Vector3){
  const j=actor.joints,hips=j.pelvis!,spine=j.spine!,chest=j.chest!,head=j.head!
  const point=new Vector3()
  const targeted=createKickMotion(actor,arms,kick)
  const rear=arms.find(a=>a.s<0)!.leg
  const scale=new Vector3(),result={side:-1,pitch:0,advance:0,lift:0,plant:0,raise:0}
  return function strike(p:Attack){
    const t=p.stagePhase,loading=p.stage==='windup',contact=p.stage==='active'
    const foot=p.action==='kick',counter=p.action==='counter',heavy=counter||!!p.offhand
    const side=heavy?1:-1,dir=-side
    const aimed=!foot&&!!p.contact
    // Brake into the range step gradually instead of turning on the full
    // pelvis offset in the last walking tick.
    const anchor=1-smooth(.08,aimed?3.4:.46,actor.motion?.speed??0)
    // Keep the right glove leading between taps. The overlay already fades
    // this stance into locomotion once the last attack is actually over.
    const ready=p.stage==='recovery'?smooth(.5,.8,t):0
    result.side=side;result.pitch=0;result.advance=0;result.lift=0
    // Each joint starts and brakes at a different time. The hips lead the
    // shoulder into contact and keep turning as the hand starts to withdraw.
    const coil=loading?smooth(0,counter?.22:.34,t)*(1-smooth(counter?.26:aimed?.255:.4,counter?.69:aimed?.905:.88,t)):0
    const drive=loading?smooth(counter?.14:aimed?.185:.29,.83,t):contact?1-.025*t:.975*(1-smooth(.06,.72,t))
    const turn=loading?smooth(counter?.18:aimed?.21:.34,.96,t):contact?1-.047*smooth(.3,1,t):.953*(1-smooth(0,.64,t))
    const extend=loading?smooth(foot?.57:counter?.105:aimed?.163:.405,1,t):
      contact?1-.087*smooth(.08,1,t):.913*(1-smooth(0,foot?.39:.53,t))
    if(p.contact||p.obstacle!==undefined)hips.parent!.getWorldScale(scale)
    const boundary=p.obstacle===undefined?Infinity:Math.max(.083,(p.obstacle-.082)/scale.z)
    if(foot&&p.contact)return targeted(p,p.contact,scale.z,boundary,side)
    if(foot){
      // Shift over the planted shoe before folding the striking leg. During
      // recoil the heel comes back under a still-raised knee before landing.
      const shift=loading?smooth(0,.42,t):contact?1:1-smooth(.48,.98,t)
      const lift=loading?smooth(.105,.575,t):contact?1:1-smooth(.42,.91,t)
      hips.position.x+=dir*.091*shift*anchor
      hips.position.y-=anchor*(.042+.037*coil+.013*lift)
      hips.position.z+=anchor*(.07*drive-.024*coil)
      rotate(hips,0,(dir*(.226*drive-.119*coil)+.065*ready)*anchor,0)
      rotate(spine,.091-.186*lift-.07*turn,-dir*(.21*turn-.117*coil),dir*.092*shift)
      rotate(chest,.04-.119*lift,-dir*(.286*turn-.116*coil)+.087*ready,-dir*.037*shift)
      rotate(head,-.061+.205*lift,dir*.216*turn-.13*ready,-dir*.062*shift)
      for(const {s,arm} of arms){
        // One glove balances the raised leg, the other stays at the jaw.
        const sweep=s===side?turn:0
        point.set(s*(.177+.221*sweep)+dir*.043*shift,1.441-.215*sweep,.276+.061*sweep-.083*lift)
        point.z+=(s<0?.071:-.012)*ready
        point.z=Math.min(point.z,boundary)
        arm.reach(point,1.18-.6*sweep,.98,.43+.52*sweep,-s*.22)
      }
      // The idle rig already staggers its ankles. Bring both heels to the
      // same forward line without displacing the support foot or the root.
      kick.set(side*(.037*lift-.047*extend),.496*lift+.284*extend,(.159-side*.056)*lift+(.688-side*.006)*extend)
      result.pitch=.61*lift-1.19*extend
      if(Number.isFinite(boundary)){
        const room=Math.max(0,boundary-.206)
        const fraction=clamp(room/Math.max(.02,kick.z))
        kick.z*=fraction
        kick.y*=.23+.77*fraction
        result.pitch*=fraction
      }
    }else{
      const travel=heavy?.163:.117
      // The third, confirmed combination changes level during the gather.
      // The same recovery and hit window still govern its single contact.
      const body=p.bodyHook&&p.contact&&!heavy
      const dip=body?(loading?smooth(0,.49,t):contact?1:1-smooth(.06,.79,t)):0
      const cut=body?(loading?smooth(.01,.55,t)*(1-smooth(.56,1,t)):0):0
      // The impact cue is in world metres. Convert through the actual rig,
      // including the player's height, before aiming the knuckle. A resident
      // winding up a reply is already leaning towards the incoming glove.
      const cue=p.contact,standard=heavy?1.008:.955
      // A passerby's shoulders swing away during the first turn. Aim the
      // opening straight at the sternum without extending forward reach.
      const opening=cue&&!cue.engaged&&!heavy&&!body
      let reach=standard,level=heavy?1.424:1.37,step=0,progress=0,close=0
      if(cue){
        const depth=body?(waist[cue.variant??-1]??.2):cue.engaged?.221:.124
        const gap=(cue.gap-depth)/scale.z
        reach=Math.min(boundary,clamp(gap,.422,1.48))
        const chestHeight=cue.engaged?1.342:opening?1.235:1.326
        level=body?clamp((1.086+cue.rise)/scale.y,.924,1.32):
          clamp((chestHeight+cue.rise)/scale.y,1.094,opening?1.4:1.454)
        // At close quarters the shoulder must stop short of its own wrist.
        close=1-smooth(.43,.78,reach)
        const extension=reach-standard
        step=clamp(extension*1.035,-.119,.505)
        // A short forward step and a soft back knee add range, not arm length.
        progress=loading?smooth(.03,.956,t):contact?1:1-smooth(.02,.857,t)
        const large=Math.max(0,step)*progress
        const raise=loading?smooth(0,.54,t)*(1-smooth(.47,.756,t)):
          contact?0:smooth(.44,.617,t)*(1-smooth(.632,.94,t))
        result.advance=Math.max(0,step)*.96*(loading?smooth(.085,.9,t):contact?1:1-smooth(.19,.875,t))
        // The captured gait already includes a last settling step. Keep
        // the lead shoe down while that rear ankle is still in the air.
        result.lift=Math.min(.086,Math.max(0,step)*.30)*raise*(1-smooth(.088,.098,rear.point.y))
        hips.position.y-=large*(.021+.542*large)*anchor
      }
      hips.position.x+=dir*(.024*drive-.034*coil)*anchor
      hips.position.y-=anchor*(.047+.027*coil+(heavy?.046:.033)*drive)
      hips.position.z+=anchor*(travel*(1-.79*close)*drive+step*progress-.034*coil)
      rotate(hips,0,(dir*((heavy?.228:.164)*drive-.137*coil)+.065*ready)*anchor,0)
      rotate(spine,.108+.137*drive*(1-.70*close)+.044*coil,dir*(.158*turn-.146*coil),-dir*(.068*coil-.04*drive))
      rotate(chest,.048+.092*turn,dir*((heavy?.436:.377)*turn*(1-.6*close)-.239*coil)+.087*ready,dir*.057*turn)
      rotate(head,-.103-.135*drive,-dir*((heavy?.716:.602)*turn-.42*coil)-.13*ready,-dir*.084*turn)
      if(body){
        hips.position.y-=.071*dip*anchor
        hips.position.x-=.043*cut*anchor
        rotate(hips,0,-.124*cut+.102*turn,0)
        rotate(spine,.106*dip,-.109*cut+.065*turn,.079*cut)
        rotate(chest,.045*dip,.167*turn-.19*cut,.074*cut)
        rotate(head,-.12*dip,.22*cut-.216*turn,-.113*cut)
      }
      const collar=side<0?j['clavicle.R']:j['clavicle.L']
      if(collar)rotate(collar,0,dir*(.285*extend-.073*coil),dir*-.086*extend)
      for(const {s,arm} of arms){
        const lead=(s<0?.071:-.012)*ready
        if(s===side){
          // A direct opening jab, then a longer cross on the other side.
          const arc=body?.137*cut:heavy?.046*Math.sin(Math.PI*extend):0
          point.set(s*(mix(.172+.051*coil,opening?.03:.051,extend)+arc),
            mix(1.418-.049*coil-.124*cut,level,extend),mix(.259-.056*coil,reach,extend)+lead)
          const pitch=mix(1.14,body?-.098:.07,extend)
          if(cue){
            // Carry the glove with the step, then extend from that guard.
            // Keep the wrist ahead of the actual moving shoulder through
            // recoil so the two-bone solver cannot reverse its elbow.
            point.z+=Math.max(0,step)*(progress-extend)
            arm.chain.capture()
            point.z=Math.max(point.z,arm.chain.start.z+.155+.116*Math.cos(pitch))
            point.y=Math.min(point.y,arm.chain.start.y+.082+.36*extend**3)
          }
          point.z=Math.min(point.z,boundary)
          arm.reach(point,pitch,.99,.406+(aimed?.2*anchor:.2)*coil+arc*5+.33*dip,-s*(.16+.37*extend+.47*dip))
        }else{
          point.set(s*(.174+.037*drive),1.443-.036*drive,.262+(travel+.036)*drive+step*progress+.029*coil+lead)
          if(cue){
            arm.chain.capture()
            point.z=Math.max(point.z,arm.chain.start.z+.216)
          }
          point.z=Math.min(point.z,boundary)
          arm.reach(point,1.21,.98,.408,-s*.18)
        }
      }
    }
    return result
  }
}
