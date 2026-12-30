import type {ActionInput} from './figure-action.ts'
import type {Bone,Group,SkinnedMesh} from 'three'
export type Control={root:Group;body:SkinnedMesh;joints:Record<string,Bone>;variant:number;figure?:string;seed?:number}
export type Outfit={pose(state:{speed:number;action?:string}):void;settle():void;act?(input:ActionInput|undefined):void;dispose():void}
/** Set once the browser can load recorded figures. Without it (tests, tools)
 * a person keeps the plain generated body. */
export const stage:{dress?:(control:Control)=>Outfit}={}
