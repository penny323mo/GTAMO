import { Quaternion, Vector3 } from 'three'
import type { VehicleKind } from './chassis.ts'
import type { Point } from './mesh.ts'

interface Mount {
  seat: Point
  pivot: Point
  axis: Vector3
  ratio: number
  reach: Point
  hip: number
  lean: number
}

export const mounts: Record<VehicleKind, Mount> = {
  car: { seat:[-.409,0,.108], pivot:[-.409,.921,.48], axis:new Vector3(0,-.04,.161).normalize(),
    ratio:-1.48, reach:[.164,0,0], hip:.494, lean:-.177 },
  bike: { seat:[0,0,-.202], pivot:[0,.96,.477], axis:new Vector3(0,1,0),
    ratio:1, reach:[.31,.078,-.13], hip:.888, lean:.393 },
  bus: { seat:[-.617,0,3.642], pivot:[-.617,1.292,4.005], axis:new Vector3(0,-.147,.126).normalize(),
    ratio:-1.18, reach:[.207,0,0], hip:1.042, lean:.018 },
}

export function steerControl(kind: VehicleKind, yaw: number, rotation: Quaternion) {
  const m = mounts[kind]
  return rotation.setFromAxisAngle(m.axis, m.ratio * Math.max(-.67,Math.min(.67,yaw)))
}
