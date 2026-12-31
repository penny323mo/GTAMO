import type { CarStyle } from './car-styles.ts'
import { Bone, Group } from 'three'
import type { AxleBody } from '../sim/axle-dynamics.ts'
import { mounts } from './mounts.ts'
import { Surface, type Point } from './mesh.ts'

export type VehicleKind = 'car' | 'bike' | 'bus'
export type VehicleState = { ride?: AxleBody, distance: number, steer: number, damage?: number, lights?: boolean, door?: number, left?: boolean }

export const rubber = 0x181d25, trim = 0x29313d, chrome = 0xabbec6, alloy = 0x697d8b
export const lens = 0xd0ecfe, stop = 0xfc3f24, amber = 0xff9825, glass = 0x54819a
export const signs = [-1, 1] as const
/** In the finished game a gap between panels is the paint in shade, and narrow.
 * Drawn in black at full width it turns a car into a cartoon of one. */
export const finished = () => typeof document !== 'undefined'
export const gapOf = (paint: number) => !finished() ? trim :
  [16,8,0].reduce((c,k) => c | Math.round((paint>>k&255) * .3 + 6) << k, 0)
export const slim = (width: number, share = .55) => finished() ? width * share : width

// +Z forward means the driver's right is -X. The bus boards on the left.
export const designs = {
  car: { radius: .316, halfTrack: .768, tyreWidth: .224, front: 1.35, rear: -1.304, hinge: [-.875, .337, .939], nose: 1.8, colour: 0x277e8f },
  bike: { radius: .285, halfTrack: 0, tyreWidth: .124, front: .728, rear: -.674, hinge: [0, .7, -.21], nose: .491, colour: 0xc64b31 },
  bus: { radius: .425, halfTrack: .995, tyreWidth: .308, front: 2.667, rear: -2.465, hinge: [1.17, .36, 3.79], nose: 4.04, colour: 0x28817b }
} as const

export const twoDoors = { on: false }
export function chassis(kind: VehicleKind) {
  const d = designs[kind]
  const bones: Bone[] = []
  function add(name: string, parent: Bone | null, [x,y,z]: Point) {
    const bone = new Bone()
    bone.name = name
    bone.position.set(x, y, z)
    bones.push(bone)
    if (parent) parent.add(bone)
    return bone
  }
  const root = add('chassis', null, [0,0,0])
  const door = add('door', root, d.hinge)
  const nose = add('nose', root, [0, d.radius, d.nose])
  const wheels = []
  for (const front of [true, false]) {
    for (const side of d.halfTrack ? signs : [0]) {
      const point: Point = [d.halfTrack * side, d.radius, front ? d.front : d.rear]
      const label = (front ? 'front' : 'rear') + (side === 0 ? '' : side > 0 ? '.L' : '.R')
      const yaw = add('steer.' + label, root, point)
      const spin = add('wheel.' + label, yaw, [0,0,0])
      wheels.push({ yaw, spin, point, side, front, index: bones.indexOf(spin) })
    }
  }
  // The modelled saloon opens on both sides. Its second leaf comes last, so no other joint moves.
  const mount = mounts[kind]
  const steering = add('steering', root, mount.pivot)
  const steeringIndex = bones.indexOf(steering)
  for (const s of signs) {
    const control = new Group()
    control.name = s > 0 ? 'control.L' : 'control.R'
    control.position.set(mount.reach[0]*s, mount.reach[1], mount.reach[2])
    steering.add(control)
  }
  const left = kind === 'car' && twoDoors.on ? add('door.L', root, [-d.hinge[0],d.hinge[1],d.hinge[2]]) : undefined
  const leftIndex = left ? bones.indexOf(left) : 0
  const seat = new Group()
  seat.name = 'driver-seat'
  if(kind==='car')seat.userData.hingedSaloon=true
  seat.position.set(...mount.seat)
  return { root, door, left, leftIndex, nose, bones, wheels, d, steering, steeringIndex, seat }
}
export type Chassis = ReturnType<typeof chassis>
export type Assembly = { body: Surface, lamps: Surface, windows: Surface, rig: Chassis, paint: number, style?: CarStyle }

/** A shaped, chamfered section with genuine depth, used on the trim and interior. */
export function shell(g: Surface, colour: number, [x,y,z]: Point, [width,height,length]: Point, radius: number) {
  const w = width / 2, h = height / 2, l = length / 2
  const r = Math.min(radius, w * .8, l * .8, h * .8)
  const ring = (oy: number, bevel: number): Point[] => {
    const a = w - bevel, b = l - bevel, c = r * .7
    return [[-a+c,b],[a-c,b],[a,b-c],[a,-b+c],[a-c,-b],[-a+c,-b],[-a,-b+c],[-a,b-c]]
      .map(([px,pz]): Point => [x+px,y+oy,z+pz])
  }
  g.sweep(colour, [ring(-h,r*.5),ring(-h+r*.6,0),ring(h-r*.6,0),ring(h,r*.5)])
}

/** Crosswise lathe with the spin axis down X. Each row is [axial offset, radial distance]. */
export function lathe(g: Surface, colour: number, [x,y,z]: Point, rows: number[][], sides = 24, caps = false) {
  const rings = rows.map(([offset, radius]) => Array.from({ length: sides }, (_, i): Point => {
    const a = i * Math.PI * 2 / sides
    return [x + offset, y + Math.sin(a) * radius, z - Math.cos(a) * radius]
  }))
  g.sweep(colour, rings, [], caps)
}

export function wheelGeometry({ body: g, rig }: Assembly) {
  const r = rig.d.radius, h = rig.d.tyreWidth * .5
  const bike = rig.d.halfTrack === 0
  const bus = rig.d.radius > .4
  const inside = r * (bike ? .755 : bus ? .558 : .656)
  for (const { point, index, side } of rig.wheels) {
    const [x,y,z] = point
    g.bind(index)
    lathe(g, rubber, point, [[-h*.79,inside],[-h,.82*r],[-h*.87,.963*r],[-h*.63,r],[h*.63,r],[h*.87,.963*r],[h,.82*r],[h*.79,inside],[-h*.79,inside]])
    lathe(g, chrome, point, [[-h*.85,inside*.848],[-h*.92,inside*.966],[-h*.87,inside*1.02],
      [h*.87,inside*1.02],[h*.92,inside*.966],[h*.85,inside*.848],[-h*.85,inside*.848]])
    if (!bike) lathe(g, trim, point, [[-h*.66,inside*.91],[h*.66,inside*.91]], 20, true)
    lathe(g, alloy, point, [[-h*.99,inside*.26],[h*.99,inside*.26]], 12, true)
    for (const s of bike ? [1] : [side]) {
      const lip = bike ? 0 : h * s
      const spokes = bus ? 8 : 6
      for (let j = 0; j < spokes; j++) {
        const angle = j * Math.PI * 2 / spokes
        const start: Point = [x+lip*.92, y+Math.cos(angle)*inside*.19, z+Math.sin(angle)*inside*.19]
        const end: Point = [x+lip*.78, y+Math.cos(angle+.16)*inside*.922, z+Math.sin(angle+.16)*inside*.922]
        g.tube(chrome, start, end, bike ? .017 : .025, bike ? .011 : .031, 5)
      }
    }
    if (bike) lathe(g, alloy, point, [[-h*.72,inside*.54],[-h*.53,inside*.54]], 16, true)
  }
  g.bind(0)
}

/** Wheel openings are cut directly into the lower contour, exposing the tyre under the fender. */
export function archStations(z: number, radius: number, trackY: number, sill: number): [number, number][] {
  const stations: [number, number][] = [[z-radius-.017, sill]]
  for (let i = 0; i <= 10; i++) {
    const t = i * Math.PI / 10
    stations.push([z - Math.cos(t) * radius, trackY + Math.sin(t) * radius])
  }
  stations.push([z+radius+.017, sill])
  return stations
}

export function rail(g: Surface, colour: number, points: Point[], radius: number, n = 6) {
  for (let i=1; i<points.length; i++) g.tube(colour, points[i-1], points[i], radius, radius, n)
}
