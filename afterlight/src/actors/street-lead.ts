import {loadGoods} from '../city/goods-picture.ts'
import {loadSedan} from './sedan.ts'
import type {PersonState} from './person.ts'
import {bindHumanoid} from './humanoid.ts'
import {baseLook,proportions,type Look} from './appearance.ts'
import {FigureGait,PoseFade} from './figure-gait.ts'
import {buildFigure,dressResidents,openFigures,writeGait,type FigureId} from './figures.ts'
import {Brace} from './brace.ts'
import type {Lead} from './lead.ts'
import {FigureAction,type ActionInput} from './figure-action.ts'

const gaits=new Set(['idle','walk','run'])
/** The player on the recorded street figure. Contacts, seats, doors and
 * fights bind to its skeleton directly; the stride is the recording itself. */
export async function loadStreetLead(renderer:Parameters<typeof openFigures>[0],id:FigureId='male-10'):Promise<Lead>{
  const library=openFigures(renderer)
  const [template,motions]=await Promise.all([library.load(id),library.motion(),loadSedan(),loadGoods()])
  dressResidents(library)
  const figure=buildFigure(template),root=figure.root
  root.userData.person=true
  root.scale.setScalar(proportions(baseLook).scale)
  figure.mesh.frustumCulled=false;figure.mesh.userData.solid=true
  const rig=bindHumanoid(root),gait=new FigureGait(motions,template.sex)
  const fade=new PoseFade(figure.bones.slice(0,motions.body))
  const legs=new Brace(figure.bones)
  let action:FigureAction|undefined
  library.action().catch(()=>{})
  let last=NaN,look:Look={...baseLook},disposed=false
  function pose(state:PersonState){
    rig.pose(state)
    const action=state.action??'idle'
    const walking=gaits.has(action)&&!state.ready&&!state.reacting
    const dt=state.time-last,cut=!(dt>=0&&dt<.5)
    if(walking){
      gait.update({time:state.time,speed:action==='idle'&&Math.abs(state.speed)<.05?0:state.speed,yaw:root.rotation.y})
      writeGait(figure,gait)
      legs.feel(state.time,action==='idle'&&Math.abs(state.speed)<.05?0:state.speed,root.rotation.y);legs.apply(root)
    }else{gait.reset();legs.reset()}
    fade.apply(walking?'gait':action==='drive'?'drive':'act',cut?0:dt,cut||action==='drive')
    last=state.time
    // His hair would come through the roof: settle lower and further back.
    const low=action==='drive'&&state.vehicle==='car'?1:0
    sunk=low?Math.min(1,sunk+(cut?1:dt*3)):0
    if(sunk){const hips=figure.bones[0].position;hips.y-=.05*sunk;hips.z-=.05*sunk}
    root.updateMatrixWorld(true)
  }
  let sunk=0
  /** Recorded fighting over the settled pose. False until it has loaded. */
  function fight(dt:number,input:ActionInput){
    if(!action){
      if(!library.actions)return false
      action=new FigureAction(library.actions,figure)
    }
    action.apply(dt,input)
    root.updateMatrixWorld(true)
    return true
  }
  const lead={...rig,pose,gait,fight,get acting(){return action},
    feet:[rig.joints['foot.L']!,rig.joints['foot.R']!],jointCount:figure.bones.length,
    editing(){},acceptLook(){},finish:'natural' as const,hasFingers:true,partCount:1,
    dress(value:Look){look=value},get look(){return look},visibleCuts:0,
    reset(){rig.reset();gait.reset();legs.reset();action?.reset();fade.reset();last=NaN},
    dispose(){
      if(disposed)return
      disposed=true
      rig.dispose();figure.dispose();library.dispose()
    }}
  return lead as unknown as Lead
}
