import type {ActionInput} from './figure-action.ts'
import type {Bone,Group,MeshStandardMaterial,SkinnedMesh} from 'three'
export type Control={root:Group;body:SkinnedMesh;joints:Record<string,Bone>;variant:number;figure?:string;seed?:number;dyed?:boolean}
export type Outfit={pose(state:{speed:number;action?:string;ground?:(x:number,z:number)=>number|null|undefined}):void;settle():void;act?(input:ActionInput|undefined):void;dispose():void}
/** Set in a person's root userData: the recorded way of standing there. */
export const stanceKey='stance'
/** Under this name whoever moves with weight carries a change of pace. */
export const shiftKey='shift'
/** Set once the browser can load recorded figures. Without it (tests, tools)
 * a person keeps the plain generated body. */
export const stage:{
  /** Height of the street under a shoe, for whoever brings none along. */
  ground?:(x:number,z:number)=>number|null|undefined
  dress?:(control:Control)=>Outfit
  /** Lets gear thin out at the lens together with whoever wears it. */
  clear?:(material:MeshStandardMaterial)=>void
}={}
