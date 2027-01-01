import type {ActionInput} from './figure-action.ts'
import type {Bone,Group,MeshStandardMaterial,SkinnedMesh} from 'three'
export type Control={root:Group;body:SkinnedMesh;joints:Record<string,Bone>;variant:number;figure?:string;seed?:number;dyed?:boolean}
export type Outfit={pose(state:{speed:number;action?:string}):void;settle():void;act?(input:ActionInput|undefined):void;dispose():void}
/** Set in a person's root userData: the recorded way of standing there. */
export const stanceKey='stance'
/** Set once the browser can load recorded figures. Without it (tests, tools)
 * a person keeps the plain generated body. */
export const stage:{
  dress?:(control:Control)=>Outfit
  /** Lets gear thin out at the lens together with whoever wears it. */
  clear?:(material:MeshStandardMaterial)=>void
}={}
