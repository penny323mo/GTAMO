import type {Object3D} from 'three'

/** Stand a figure upright facing `yaw`. A seat or a door animation leaves the
 * root turned by a quaternion, which reads back as a half turn about x and z
 * whenever the car faced away. Writing y alone then mirrors the heading. */
export function stand(root:Object3D,yaw:number){root.rotation.set(0,yaw,0)}
