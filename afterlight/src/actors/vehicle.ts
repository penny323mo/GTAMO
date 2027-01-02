import { type BufferGeometry, type Camera, DoubleSide, FrontSide, Group, MeshBasicMaterial, MeshStandardMaterial, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three'
import { chassis, designs, wheelGeometry, type Assembly, type Chassis, type VehicleKind, type VehicleState } from './chassis.ts'
import type { CrushPulse } from '../sim/sprung-mass.ts'
import { steerControl } from './mounts.ts'
import { Surface } from './mesh.ts'
import { motorcycle } from './motorcycle.ts'
import { transit } from './transit.ts'
import { saloon } from './saloon.ts'
import { dent } from './dent.ts'
import { glaze, lacquer, mirror } from '../render/reflections.ts'
import type { CarStyle } from './car-styles.ts'
import { finishPicture, sedan, sedanReady } from './sedan.ts'

/** Beyond this many metres a car is drawn from its lighter copy. */
const close = 17
type Shape = { body: BufferGeometry, windows: BufferGeometry, lamps: BufferGeometry }

function buildVehicle(kind: VehicleKind, rig: Chassis, paint: number, style: CarStyle, blank: boolean) {
  if (kind === 'car' && sedanReady()) {
    const far = sedan(1, rig, paint, style, blank)
    const picture = finishPicture()
    const finish = new MeshStandardMaterial({ vertexColors:true, roughness:1, metalness:1, roughnessMap:picture, metalnessMap:picture })
    const glazing = new MeshStandardMaterial({ vertexColors:true, roughness:.06, metalness:.2, transparent:true, opacity:.6, depthWrite:false, side:FrontSide })
    if (mirror.map) finish.envMap = glazing.envMap = mirror.map
    lacquer(finish);glaze(glazing)
    // Most cars only ever pass by: the full body is made for the first one to come close.
    let full: Shape | undefined
    const near = () => full ??= sedan(0, chassis(kind), paint, style, blank)
    return { get body() { return near().body }, get windows() { return near().windows }, get lamps() { return near().lamps },
      far: far as Shape | undefined, finish, glazing, users: 0, parts: () => [full, far] }
  }
  const parts: Assembly = { body: new Surface(), windows: new Surface(), lamps: new Surface(), rig, paint, style }
  wheelGeometry(parts)
  if (kind === 'car') saloon(parts)
  if (kind === 'bike') motorcycle(parts)
  if (kind === 'bus') transit(parts, blank)
  const body = parts.body.geometry()
  const windows = parts.windows.geometry()
  const lamps = parts.lamps.geometry()
  const finish = new MeshStandardMaterial({ vertexColors:true, roughness:.43, metalness:.24 })
  const glazing = new MeshStandardMaterial({
    vertexColors:true, roughness:.17, metalness:.25, transparent:true, opacity:.53, depthWrite:false, side:DoubleSide
  })
  glazing.forceSinglePass = true
  // Paint and glass mirror the street. Without a picture of their own they look like chalk.
  if (mirror.map) {
    finish.envMap = glazing.envMap = mirror.map
    finish.roughness = .3; glazing.roughness = .1
  }
  const whole = { body, windows, lamps }
  return { ...whole, far: undefined as Shape | undefined, finish, glazing, users: 0, parts: (): (Shape | undefined)[] => [whole] }
}
const eye = new Vector3()
const stock = new Map<string, ReturnType<typeof buildVehicle>>()
/** Models nobody drives just now, oldest first. Moulding a body takes longer than
 * a picture may, and the same nine cars keep coming round the corner. */
const idle = new Set<string>()
let room = 0
/** How many models to hold on to while nobody uses them. None lets go of all. */
export function keepIdleVehicles(most: number) {
  room = most
  for (const key of idle) { if (idle.size <= room) break; scrap(key) }
}
function scrap(key: string) {
  idle.delete(key)
  const model = stock.get(key)
  if (!model) return
  stock.delete(key)
  for (const shape of model.parts()) if (shape) { shape.body.dispose(); shape.windows.dispose(); shape.lamps.dispose() }
  model.finish.roughnessMap?.dispose()
  model.finish.dispose()
  model.glazing.dispose()
}

export function createVehicle(kind: VehicleKind, color?: number, style: CarStyle = 'saloon', blank = false) {
  const root = new Group()
  root.name = kind
  let paint = color ?? designs[kind].colour
  const rig = chassis(kind)
  const name = () => kind + '-' + style + '-' + paint.toString(16) + (blank ? '-blank' : '')
  let key = name(), model = stock.get(key) ?? buildVehicle(kind, rig, paint, style, blank)
  stock.set(key, model)
  idle.delete(key)
  model.users++
  const first = model.far ?? model
  const body = new SkinnedMesh(first.body, model.finish)
  const glazing = new SkinnedMesh(first.windows, model.glazing)
  const lamps = new SkinnedMesh(first.lamps, new MeshBasicMaterial({ vertexColors:true, toneMapped:false }))
  body.name = 'body'
  glazing.name = 'glazing'
  lamps.name = 'lights'
  body.castShadow = body.receiveShadow = true
  lamps.material.color.setScalar(.3)
  body.add(rig.root)
  root.add(body, glazing, lamps, rig.seat)
  root.updateMatrixWorld(true)
  const skeleton = new Skeleton(rig.bones)
  body.bind(skeleton)
  for (const skin of [glazing, lamps]) skin.bind(skeleton, body.bindMatrix)
  const clip = new Sphere(new Vector3(0, rig.d.radius * 2, 0), kind === 'bus' ? 5.95 : kind === 'bike' ? 1.57 : 2.95)
  for (const skin of [body, glazing, lamps]) skin.boundingSphere = clip.clone()
  let disposed = false, light = false, away = false
  const level = (far: boolean) => {
    const shape = far && model.far ? model.far : model
    light = far; body.geometry = shape.body; glazing.geometry = shape.windows; lamps.geometry = shape.lamps
  }
  if (model.far) {
    body.onBeforeRender = (_renderer, _scene, camera: Camera & { isPerspectiveCamera?: boolean }) => {
      if (!camera.isPerspectiveCamera) return
      const d = root.position.distanceToSquared(eye.setFromMatrixPosition(camera.matrixWorld))
      away = d > (light ? close - 2 : close) ** 2
    }
    level(true); away = true
  }
  const owned = new Set<BufferGeometry>()
  let previous = 0, depth = 0, twist = 0
  let strike: { pulse: CrushPulse, from: number, turn: number, end: number, bias: number } | undefined
  return {
    root,
    seat: rig.seat,
    get paint() { return paint },
    /** Another colour, and a whole body again: what a spray shop does. */
    repaint(colour: number, as: CarStyle = style) {
      if (disposed) return
      const old = model, was = key
      paint = colour; style = as; key = name()
      model = stock.get(key) ?? buildVehicle(kind, chassis(kind), paint, style, blank)
      stock.set(key, model); idle.delete(key); model.users++
      body.material = model.finish; glazing.material = model.glazing
      level(!!model.far && away)
      for (const g of owned) g.dispose()
      owned.clear(); previous = depth = twist = 0; strike = undefined
      if (!--old.users) { idle.add(was); keepIdleVehicles(room) }
    },
    /** A blow in the vehicle's own axes: point, inward direction and depth in metres. */
    crush(x: number, y: number, z: number, dx: number, dz: number, depth: number) {
      if (light && !disposed) level(false)
      if (!disposed) dent([body, glazing, lamps], owned, x, y, z, dx, dz, depth)
    },
    pose(state: VehicleState) {
      if (disposed) return
      if (away !== light && !owned.size) level(away)
      const spin = state.distance / rig.d.radius % (Math.PI * 2)
      const yaw = Math.max(-.67, Math.min(.67, state.steer))
      steerControl(kind, yaw, rig.steering.quaternion)
      const damage = Math.max(0, Math.min(1, state.damage ?? 0))
      const open = Math.max(0, Math.min(1, state.door ?? 0))
      for (const wheel of rig.wheels) {
        wheel.yaw.rotation.y = wheel.front ? yaw : 0
        if (kind === 'bike' && wheel.front) {
          const trail = wheel.point[2] - rig.steering.position.z
          wheel.yaw.position.x = Math.sin(yaw) * trail
          wheel.yaw.position.z = rig.steering.position.z + Math.cos(yaw) * trail
        }
        wheel.spin.rotation.x = spin
      }
      if (kind === 'car') {
        rig.door.rotation.y = 1.14 * (state.left ? 0 : open)
        if (rig.left) rig.left.rotation.y = state.left ? -1.14 * open : 0
      }
      if (kind === 'bus') {
        rig.door.position.x = rig.d.hinge[0] + .105 * Math.min(1, open * 4)
        rig.door.position.z = rig.d.hinge[2] - 1.034 * Math.max(0, (open-.25)/.75)
      }
      // Only the stock saloon has a deformable nose. The hinged door,
      // glass and lights retain their existing skin bindings.
      const pulse = kind === 'car' ? state.ride?.sprung?.pulse : undefined
      if (!damage || damage < previous) strike = undefined
      if (pulse && damage > previous && pulse !== strike?.pulse) {
        const amount = (damage - previous) * Math.max(0, -pulse.along)
        strike = { pulse, from: depth, turn: twist, end: depth + amount,
          bias: twist + amount * Math.max(-1, Math.min(1, -3.4 * pulse.side)) }
      }
      previous = damage
      depth = strike ? strike.from + (strike.end - strike.from) * strike.pulse.progress : damage
      twist = strike ? strike.turn + (strike.bias - strike.turn) * strike.pulse.progress : damage
      rig.nose.rotation.set(.131 * depth, .069 * twist, -.055 * twist)
      rig.nose.position.z = rig.d.nose - .16 * depth
      rig.nose.scale.z = 1 - .22 * depth
      if (mirror.map) {
        model.finish.envMapIntensity = state.lights ? .3 : model.far ? .85 : 1.15
        model.glazing.envMapIntensity = state.lights ? .35 : 1.5
      }
      lamps.material.color.setScalar(state.lights ? 1.66 : model.far ? .62 : .3)
    },
    dispose() {
      if (disposed) return
      disposed = true
      root.removeFromParent()
      skeleton.dispose()
      lamps.material.dispose()
      for (const g of owned) g.dispose()
      if (--model.users) return
      idle.add(key)
      keepIdleVehicles(room)
    }
  }
}
