import { JumpLayer } from './jump.ts'
import { newMotion,resetMotion,stride,type MotionInput } from './locomotion.ts'
import { Bone, Group, Mesh, MeshStandardMaterial, Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3, type Object3D } from 'three'
import type { VehicleKind } from './chassis.ts'
import { mounts, steerControl } from './mounts.ts'
import { acquire } from './pool.ts'
import { nearResident } from './npc-near.ts'
import { Surface, type Point } from './mesh.ts'
import { stage, type Outfit } from './figure-stage.ts'

export type PersonAction = 'idle' | 'walk' | 'run' | 'jump' | 'vault' | 'drive' | 'guard' | 'strike' | 'dodge' | 'counter'
export type PersonState = MotionInput & {
  /** In the water: strokes swum and how hard, and metres from the root up to the surface. */
  swim?:{stroke:number;effort:number;rise?:number;ledge?:number;depth:number}
  vaultSeconds?:number
  vaultSupport?:Readonly<{top:number;rise:number;descend:number;distance:number}>
  action?: PersonAction, vehicle?: VehicleKind, steer?: number, ready?: boolean }
export type PersonOptions = { figure?: string, seed?: number, hero?: boolean, variant?: number, lod?: 'high' | 'low', dyed?: boolean }

const sides = [-1, 1] as const
const sideName = (s: number) => s > 0 ? '.L' : '.R'

function makeRig() {
  const bones: Bone[] = []
  const ids: Record<string, number> = {}
  const rest: Record<string, Vector3> = {}
  function add(name: string, parent: string | null, point: Point) {
    const bone = new Bone()
    bone.name = name
    ids[name] = bones.length
    bones.push(bone)
    rest[name] = new Vector3(...point)
    bone.position.copy(rest[name])
    if (parent) {
      bone.position.sub(rest[parent])
      bones[ids[parent]].add(bone)
    }
    return bone
  }
  const pelvis = add('pelvis', null, [0, .93, 0])
  const spine = add('spine', 'pelvis', [0, 1.065, 0])
  const chest = add('chest', 'spine', [0, 1.26, 0])
  const head = add('head', 'chest', [0, 1.534, .004])
  const limbs = sides.map(s => {
    const suffix = sideName(s)
    const thigh = add('thigh' + suffix, 'pelvis', [s * .097, .91, 0])
    const knee = add('knee' + suffix, thigh.name, [s * .097, .49, 0])
    const foot = add('foot' + suffix, knee.name, [s * .097, .092, 0])
    const shoulder = add('shoulder' + suffix, 'chest', [s * .192, 1.421, 0])
    const elbow = add('elbow' + suffix, shoulder.name, [s * .238, 1.132, -.024])
    const hand = add('hand' + suffix, elbow.name, [s * .249, .877, .05])
    const grip = add('grip' + suffix, hand.name, [s * .255, .798, .066])
    const upperChain: [Bone,Bone,Bone] = [shoulder, elbow, hand]
    const lowerChain: [Bone,Bone,Bone] = [thigh, knee, foot]
    return { s, thigh, knee, foot, shoulder, elbow, hand, grip, upperChain, lowerChain }
  })
  return { bones, ids, pelvis, spine, chest, head, limbs, motion:newMotion(), jump:undefined as JumpLayer|undefined, joints:Object.fromEntries(bones.map(b=>[b.name,b])) }
}
type Rig = ReturnType<typeof makeRig>

const jacket = 0x13565b, dark = 0x132d38, bright = 0x238084, stripe = 0xf7ad55
const skin = 0xc08765, lip = 0x8d5445, hair = 0x181e27, hairLight = 0x2d343e
const denim = 0x29384d, fold = 0x1c2638, seam = 0x3d5269, sole = 0xeee0c8, black = 0x141923

function face(g: Surface, ids: Rig['ids'], style = 0) {
  g.bind(ids.head)
  g.profile(skin, [
    [1.546, .031, .042, .044], [1.564, .055, .071, .028], [1.604, .073, .085, .016],
    [1.642, .079, .093, .010], [1.664, .081, .09, .007], [1.695, .082, .096, .005],
    [1.738, .076, .088, .002], [1.766, .052, .061, .002]
  ], 20)
  for (const s of sides) {
    g.oval(skin, [s * .08, 1.629, -.003], [.014, .027, .016], 8, 5)
    g.oval(lip, [s * .088, 1.63, -.001], [.007, .016, .009], 7, 4)
    // Recessed lash line, iris, a catchlight and a tapered brow.
    g.oval(0x673f35, [s * .031, 1.656, .091], [.017, .0067, .0049], 10, 4)
    g.oval(0xe4d0b3, [s * .031, 1.655, .092], [.015, .0047, .0045], 10, 4)
    g.oval(0x241e20, [s * .03, 1.655, .096], [.0052, .0051, .0017], 8, 4)
    g.oval(0xffefcf, [s * .03 - .001, 1.657, .0975], [.0013, .0012, .0009], 6, 3)
    const arched = [1, 3, 5, 6].includes(style)
    g.tube(hair, [s * .013, arched ? 1.675 : 1.669, .098], [s * .041, 1.676, .089], arched ? .0024 : .0038, arched ? .0028 : .0046, 6)
    g.tube(hair, [s * .041, 1.676, .089], [s * .058, 1.671, .071], arched ? .0028 : .0046, .0016, 6)
  }
  g.profile(skin, [[1.615, .011, .006, .106], [1.622, .014, .011, .108], [1.65, .007, .006, .101], [1.67, .006, .005, .095]], 9)
  g.oval(lip, [0, 1.594, .101], [.023, .004, .003], 12, 4)
  g.tube(0x693c34, [-.021, 1.595, .099], [.021, 1.595, .099], .0015, .0015, 5)
  // A cropped nape and a swept crown surround a real jawline.
  g.profile(hair, [[1.565, .055, .041, -.043], [1.603, .079, .065, -.036],
    [1.675, .087, .079, -.025], [1.714, .09, .103, -.006], [1.755, .085, .099, -.003, -.007],
    [1.782, .051, .071, -.002, -.015], [1.791, .018, .032, .002, -.019]], 16)
  for (const s of sides) {
    g.profile(hair, [[1.631, .006, .014, .023, s * .076], [1.683, .015, .043, .014, s * .071],
      [1.735, .017, .054, .009, s * .066]], 8)
  }
  for (let i = 0; i < (style === 0 || style === 3 ? 7 : 0); i++) {
    const x = (i - 3) * .021, z = .088 - Math.abs(x) * .43
    const edge = Math.abs(x) * .4
    g.profile(i === 1 || i === 4 ? hairLight : hair, [
      [1.684 + i * .004, .004, .006, z, x - .012], [1.723 - edge * .36, .023, .026, z - .003, x - .004],
      [1.75 - edge * .41, .024, .038, z - .021, x + .007], [1.782 - edge, .02, .029, z - .052, x + .015],
      [1.789 - edge, .009, .024, z - .08, x + .017]
    ], 7)
  }
}

function torso(g: Surface, id: Rig['ids']) {
  g.bind(id.pelvis, id.spine)
  g.profile(denim, [[.837, .126, .09, -.013], [.91, .179, .124, -.011], [.997, .159, .103, 0, 0, .38]], 16)
  g.profile(fold, [[.952, .166, .114, 0], [.992, .165, .113, 0]], 16)
  g.profile(dark, [[.963, .177, .121, .001], [1.026, .181, .126, .001, 0, .55]], 16)
  g.bind(id.spine, id.chest)
  g.profile(jacket, [[1.001, .18, .13], [1.036, .191, .137], [1.096, .175, .119, .001],
    [1.17, .167, .118, 0, 0, .18], [1.305, .196, .132, .005, 0, .85], [1.394, .21, .122, 0, 0, 1],
    [1.441, .207, .101, -.01, 0, 1], [1.469, .138, .087, -.011, 0, 1], [1.49, .074, .072, -.006, 0, 1]], 16)
  g.bind(id.chest)
  g.profile(skin, [[1.444, .075, .073, 0], [1.515, .059, .06, .001], [1.577, .058, .063, .009]], 12)
  g.profile(dark, [[1.43, .163, .105, -.01], [1.474, .127, .099, -.013], [1.493, .095, .088, -.013],
    [1.513, .091, .079, -.014]], 16)
  g.profile(bright, [[1.501, .094, .085, -.014], [1.515, .093, .082, -.014]], 16)
  // Rounded hood at the back with a contrasting liner.
  g.profile(dark, [[1.306, .042, .023, -.119], [1.359, .115, .051, -.111], [1.42, .151, .069, -.095],
    [1.469, .141, .056, -.087], [1.5, .103, .048, -.065]], 14)
  g.profile(bright, [[1.451, .15, .064, -.093], [1.463, .145, .063, -.09]], 14)
  for (const s of sides) {
    g.tube(stripe, [s * .055, 1.469, .085], [s * .047, 1.403, .123], .003, .003, 5)
    g.tube(stripe, [s * .047, 1.403, .123], [s * .052, 1.34, .137], .003, .002, 5)
    g.tube(sole, [s * .052, 1.34, .137], [s * .051, 1.327, .137], .004, .004, 5)
  }
  g.tube(dark, [0, 1.464, .094], [0, 1.36, .136], .009)
  g.tube(dark, [0, 1.36, .136], [0, 1.231, .13], .008)
  g.tube(sole, [0, 1.415, .123], [0, 1.387, .137], .006)
  g.bind(id.spine)
  g.tube(dark, [0, 1.24, .129], [0, 1.115, .125], .008)
  g.tube(dark, [0, 1.115, .125], [0, .99, .132], .008)
  for (const s of sides) {
    g.tube(dark, [s * .079, 1.045, .131], [s * .153, 1.143, .06], .01)
    g.tube(bright, [s * .077, 1.045, .136], [s * .151, 1.143, .066], .004)
  }
  // Diagonal sling and a rounded canvas courier pack, readable from the play camera.
  g.bind(id.spine, id.chest)
  g.ribbon(black, [[-.148, 1.458, .081], [-.11, 1.395, .108], [-.067, 1.337, .137],
    [.002, 1.255, .142], [.061, 1.187, .12], [.127, 1.111, .092], [.164, 1.081, .068]],
    [0, 0, 1], .022, .006, [1, 1, .99, .66, .26, 0, 0])
  g.ribbon(black, [[-.148, 1.454, .085], [-.15, 1.47, .03], [-.15, 1.469, -.047],
    [-.145, 1.455, -.111]], [0, 1, 0], .022, .006, [1, 1, 1, 1])
  g.ribbon(black, [[-.145, 1.46, -.107], [-.119, 1.414, -.154], [-.077, 1.362, -.165],
    [-.051, 1.323, -.154], [-.013, 1.258, -.161]], [0, 0, -1], .023, .007, [1, 1, 1, .94, .7])
  g.bind(id.spine)
  g.ribbon(black, [[.13, 1.15, -.147], [.165, 1.114, -.106], [.178, 1.093, -.035], [.183, 1.081, .026], [.161, 1.08, .068]],
    [1, 0, 0], .023, .008)
  g.bind(id.spine, id.chest)
  g.profile(black, [[1.058, .093, .039, -.12, .04], [1.082, .147, .063, -.122, .04, .1],
    [1.237, .15, .067, -.131, .024, .7], [1.282, .117, .051, -.123, .013, .9]], 12)
  g.profile(0xa44728, [[1.086, .113, .036, -.158, .043], [1.108, .129, .042, -.16, .043, .12],
    [1.199, .131, .044, -.165, .035, .6], [1.233, .118, .038, -.162, .032, .7]], 12)
  g.profile(0xe17b38, [[1.183, .135, .048, -.168, .035, .55], [1.242, .13, .045, -.161, .03, .75]], 12)
  g.bind(id.spine)
  g.tube(sole, [-.041, 1.153, -.201], [.026, 1.153, -.213], .006)
  g.tube(sole, [.026, 1.153, -.213], [.06, 1.17, -.212], .006)
  g.tube(sole, [.06, 1.17, -.212], [.086, 1.163, -.208], .006)
}

function limbDetails(g: Surface, id: Rig['ids'], s: number) {
  const suffix = sideName(s), x = s * .097
  g.bind(id['thigh' + suffix], id['knee' + suffix])
  g.profile(denim, [[.461, .071, .072, .003, x, .82], [.502, .073, .081, .004, x, .36], [.525, .077, .087, .002, x, .1],
    [.614, .086, .099, -.008, x], [.739, .094, .108, -.013, x], [.86, .096, .115, -.013, x * .91], [.941, .082, .103, -.008, x * .89]], 12)
  g.profile(seam, [[.635, .02, .061, -.012, x * 1.78], [.765, .024, .073, -.011, x * 1.83]], 8)
  g.profile(fold, [[.727, .024, .072, -.011, x * 1.84], [.767, .024, .074, -.011, x * 1.84]], 8)
  g.bind(id['knee' + suffix])
  g.profile(denim, [[.116, .055, .057, -.003, x], [.16, .067, .065, -.01, x], [.19, .061, .06, -.004, x],
    [.35, .076, .082, -.013, x], [.436, .066, .072, .001, x], [.477, .076, .081, .002, x], [.51, .066, .07, .004, x]], 12)
  g.profile(fold, [[.104, .056, .059, -.002, x], [.148, .069, .069, -.007, x]], 10)
  g.profile(seam, [[.135, .068, .068, -.007, x], [.142, .069, .07, -.007, x]], 10)
  g.bind(id['foot' + suffix])
  g.profile(black, [[0, .055, .132, .049, x], [.015, .06, .14, .048, x]], 14)
  g.profile(sole, [[.013, .061, .14, .048, x], [.035, .063, .141, .048, x], [.046, .06, .136, .047, x]], 14)
  g.profile(dark, [[.038, .061, .136, .047, x], [.057, .059, .129, .046, x], [.08, .055, .101, .024, x],
    [.111, .055, .074, -.003, x], [.128, .051, .065, -.004, x]], 12)
  g.tube(stripe, [x + s * .052, .061, -.011], [x + s * .06, .067, .052], .009)
  g.tube(stripe, [x + s * .06, .067, .052], [x + s * .049, .054, .109], .009)
  for (let i = 0; i < 3; i++) {
    g.tube(sole, [x - .026, .103 - .007 * i, .06 + .018 * i], [x + .026, .104 - .007 * i, .06 + .018 * i], .003, .003, 5)
  }

  g.bind(id['shoulder' + suffix], id['elbow' + suffix])
  g.profile(jacket, [[1.105, .059, .061, -.022, s * .239, .86], [1.148, .063, .07, -.024, s * .237, .24],
    [1.219, .065, .068, -.019, s * .231], [1.347, .073, .079, -.008, s * .212], [1.407, .079, .084, 0, s * .195],
    [1.445, .065, .067, -.005, s * .185], [1.467, .038, .045, -.009, s * .169]], 12)
  g.profile(bright, [[1.306, .074, .081, -.011, s * .22], [1.345, .075, .082, -.008, s * .213]], 12)
  g.profile(stripe, [[1.297, .074, .08, -.011, s * .221], [1.308, .075, .082, -.011, s * .22]], 12)
  g.bind(id['elbow' + suffix])
  g.profile(skin, [[.858, .033, .039, .052, s * .249], [.934, .041, .045, .036, s * .25],
    [1.042, .052, .055, .001, s * .246], [1.135, .047, .052, -.025, s * .238]], 10)
  g.profile(jacket, [[.989, .053, .059, .017, s * .25], [1.027, .064, .066, .01, s * .248],
    [1.069, .059, .064, -.004, s * .244], [1.133, .067, .07, -.025, s * .238], [1.149, .058, .06, -.021, s * .237]], 10)
  g.profile(dark, [[.979, .054, .058, .017, s * .25], [1.023, .063, .07, .013, s * .249]], 10)
  if (s < 0) {
    g.profile(black, [[.889, .038, .044, .046, s * .25], [.914, .041, .046, .04, s * .25]], 10)
    g.oval(seam, [s * .289, .903, .043], [.011, .02, .021], 8, 4)
  }
  g.bind(id['hand' + suffix])
  g.profile(skin, [[.78, .024, .039, .067, s * .25], [.809, .031, .048, .064, s * .255],
    [.85, .035, .043, .06, s * .252], [.887, .031, .034, .049, s * .249]], 10)
  g.bind(id['grip' + suffix])
  for (let i = 0; i < 4; i++) {
    const z = .034 + i * .02
    g.tube(skin, [s * .255, .799, z], [s * .247, .747 - .009 * Math.sin(i), z + .009], .012, .009, 6)
  }
  g.bind(id['hand' + suffix])
  g.tube(skin, [s * .233, .847, .084], [s * .22, .795, .112], .017, .012, 7)
}

const cycle = (v: number) => v - Math.floor(v)
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const upper = .42, lower = .398, ankle = .092, hipOffset = .02

/** Solve the sagittal two-link chain to keep the whole sole flat during stance. */
function plant(leg: Rig['limbs'][number], hip: number, z: number, lift: number, pitch = 0) {
  const down = hip - ankle - lift
  const bend = Math.acos(clamp((down * down + z * z - upper * upper - lower * lower) / (2 * upper * lower), -1, 1))
  const thigh = -Math.atan2(z, down) - Math.atan2(lower * Math.sin(bend), upper + lower * Math.cos(bend))
  leg.thigh.rotation.x = thigh
  leg.knee.rotation.x = bend
  leg.foot.rotation.x = pitch - bend - thigh
}

function vault(rig: Rig, phase: number) {
  const tuck = Math.sin(Math.PI * phase)
  const hip = .909 - .138 * tuck
  rig.pelvis.position.y = hip + hipOffset
  // Hinge through the full trunk and open the leading hip. The knee
  // clears the ribs instead of rising through the lower abdomen.
  rig.spine.rotation.x = .296 * tuck
  // Keep the street rig's order even on the first vault after a seek.
  rig.chest.rotation.set(.866*tuck,-.28*tuck,0,'YXZ')
  rig.spine.rotation.z=.162*tuck
  rig.head.rotation.x = -.61 * tuck
  for (const leg of rig.limbs) {
    const leading = leg.s > 0
    const z = leading ? .48 : -.33
    const lift = leading ? .194 : .25
    plant(leg, hip, z * tuck, lift * tuck, (leading ? -.21 : .49) * tuck)
    leg.thigh.rotation.z=(leading?.31:-.124)*tuck
    leg.shoulder.rotation.x = -1.27 * tuck
    leg.shoulder.rotation.z = leg.s * .17 * tuck
    leg.elbow.rotation.x = -.29 * tuck
    leg.hand.rotation.x = .62 * tuck
  }
}

function seated(rig: Rig) {
  const hip = .536
  rig.pelvis.position.y = hip + hipOffset
  rig.spine.rotation.x = -.136
  rig.head.rotation.x = .112
  for (const leg of rig.limbs) {
    plant(leg, hip, .58, 0)
    leg.shoulder.rotation.x = -.874
    leg.shoulder.rotation.z = -.092 * leg.s
    leg.elbow.rotation.x = -1.061
    leg.hand.rotation.x = .12
    leg.grip.rotation.z = -leg.s * 1.38
  }
}

function defensive(rig: Rig, action: PersonAction, phase: number) {
  const active = Math.sin(phase * Math.PI) ** 2
  const duck = action === 'dodge' ? active : 0
  const punch = action === 'strike' ? 1 : action === 'counter' ? -1 : 0
  const hip = .807 - .115 * duck
  rig.pelvis.position.y = hip + hipOffset
  rig.spine.rotation.x = .169 + .28 * duck + .094 * Math.abs(punch) * active
  rig.spine.rotation.z = .545 * duck
  rig.chest.rotation.y = -.13 + .53 * punch * active
  rig.head.rotation.x = -.164
  rig.head.rotation.z = -.21 * duck
  rig.head.rotation.y = -rig.chest.rotation.y * .86
  for (const limb of rig.limbs) {
    const extension = limb.s === -punch ? active : 0
    plant(limb, hip, limb.s * .231, 0)
    limb.shoulder.rotation.x = -.796 - extension * 1.08
    limb.shoulder.rotation.z = limb.s * (-.291 + .4 * extension)
    limb.elbow.rotation.x = -2.07 + 1.885 * extension
    limb.hand.rotation.x = -.115
    limb.grip.rotation.z = -limb.s * 1.48
  }
}

// Fixed work vectors keep the mounted IK pass allocation-free.
const startJoint = new Vector3(), endJoint = new Vector3(), point = new Vector3()
const axis = new Vector3(), elbowPoint = new Vector3(), restBone = new Vector3(), goal = new Vector3()
const local = new Quaternion(), parent = new Quaternion(), steering = new Quaternion()

/** Two-link inverse kinematics in actor-local space. A pole keeps each elbow and knee on the correct side. */
function reach(chain: [Bone,Bone,Bone], base: Vector3, target: Vector3, pole: Vector3, parentFrame: Quaternion) {
  const [first,second,last] = chain
  const a = second.position.length(), b = last.position.length()
  const distance = clamp(axis.subVectors(target,base).length(), Math.abs(a-b)+.001, a+b-.0001)
  axis.normalize()
  const along = (a*a + distance*distance - b*b) / (2*distance)
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  elbowPoint.copy(base).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  local.copy(parentFrame).invert()
  first.quaternion.setFromUnitVectors(restBone.copy(second.position).normalize(),goal.subVectors(elbowPoint,base).applyQuaternion(local).normalize())
  parent.copy(parentFrame).multiply(first.quaternion)
  local.copy(parent).invert()
  second.quaternion.setFromUnitVectors(restBone.copy(last.position).normalize(),goal.subVectors(target,elbowPoint).applyQuaternion(local).normalize())
  local.copy(parent).multiply(second.quaternion).invert()
}

const pole = new Vector3(), contact = new Vector3(), shoulders = new Quaternion()
function mounted(rig: Rig, kind: VehicleKind, steer: number) {
  const m = mounts[kind]
  rig.pelvis.position.y = m.hip + hipOffset
  const turn = kind === 'bike' ? clamp(steer, -.67, .67) : 0
  rig.spine.rotation.x = m.lean + Math.abs(turn) * .097
  rig.chest.rotation.y = .57 * turn
  rig.head.rotation.x = -rig.spine.rotation.x * .83
  rig.head.rotation.y = -.38 * turn
  shoulders.copy(rig.spine.quaternion).multiply(rig.chest.quaternion)
  steerControl(kind,steer,steering)
  for (const leg of rig.limbs) {
    const s = leg.s
    if (kind === 'bike') {
      startJoint.set(s*.097,m.hip,0)
      endJoint.set(s*.19,.389,.125)
      reach(leg.lowerChain,startJoint,endJoint,pole.set(s*.554,0,1),rig.pelvis.quaternion)
      leg.foot.quaternion.copy(local)
    } else {
      plant(leg,m.hip,kind === 'car' ? .593 : .579,kind === 'car' ? .388 : .466)
    }
    startJoint.set(s*.192,.161,0).applyQuaternion(rig.chest.quaternion)
    startJoint.y += .195
    startJoint.applyQuaternion(rig.spine.quaternion)
    startJoint.y += m.hip+hipOffset+.135
    contact.set(s*m.reach[0],m.reach[1],m.reach[2]).applyQuaternion(steering)
    contact.add(point.set(m.pivot[0]-m.seat[0],m.pivot[1]-m.seat[1],m.pivot[2]-m.seat[2]))
    endJoint.copy(contact).add(point.set(s*.007,kind==='bike'?.045:.006,kind==='bike'?-.067:-.08))
    reach(leg.upperChain,startJoint,endJoint,pole.set(s*.385,-1,-.17),shoulders)
    leg.hand.quaternion.setFromUnitVectors(restBone.copy(leg.grip.position).normalize(),goal.subVectors(contact,endJoint).applyQuaternion(local).normalize())
    leg.grip.rotation.z = -s * 1.36
  }
}

const helmetPaint = [0xe0e5df,0x23272b,0x9c2a25,0x2f5479,0xd8b33a,0x8f979b] as const
function riderHelmet(paint = 0) {
  const g = new Surface()
  g.profile(helmetPaint[paint]!,[[.043,.089,.102,0],[.076,.109,.123,.005],[.188,.113,.134,.005],
    [.241,.096,.118],[.276,.061,.078],[.286,.022,.033]],18)
  g.profile(0x122b37,[[.088,.109,.119,.021],[.103,.117,.132,.022],[.177,.116,.135,.019],[.19,.107,.129,.013]],18)
  g.profile(0xf7a637,[[.069,.109,.122,.006],[.08,.112,.126,.007]],18)
  for (const s of sides) g.oval(0x263741,[s*.113,.153,-.015],[.013,.028,.028],8,4)
  return g.geometry(false)
}

function posePerson(rig: Rig, state: PersonState, scale: Vector3, root:Object3D) {
  const action = state.action ?? (Math.abs(state.speed) > 2.6 ? 'run' : Math.abs(state.speed) > .08 ? 'walk' : 'idle')
  if (action === 'jump') {
    const layer=rig.jump??=new JumpLayer()
    return layer.air(rig,state,scale,root,clamp(state.phase??cycle(state.time*1.8),0,1))
  }
  for (const bone of rig.bones) bone.rotation.set(0, 0, 0)
  rig.pelvis.position.set(0, .93, 0)
  if (action === 'walk' || action === 'run' || action === 'idle') {
    if(rig.jump?.land(rig,state,action,root,scale))return
    rig.jump=undefined
    stride(rig,state,action,root,scale)
    return
  }
  rig.jump=undefined
  resetMotion(rig.motion)
  if (action === 'drive') return state.vehicle ? mounted(rig, state.vehicle, state.steer ?? 0) : seated(rig)
  const phase = clamp(state.phase ?? cycle(state.time * 1.8), 0, 1)
  if (action === 'vault') return vault(rig,phase)
  return defensive(rig, action, phase)
}

// Reuse the same joint layout at both detail levels. Only the immutable surface changes.
const cast = [
  // Coat, trim, trousers, complexion, hair, height scale, build, hairstyle.
  [0xd4be8f, 0x775e49, 0x3c433f, 0xb9764f, 0x201a21, .969, 1.09, 0],
  [0x944958, 0xf3c7ad, 0x302e48, 0xd69979, 0x312429, .927, .876, 1],
  [0x2b5678, 0xd9e0dc, 0x293449, 0xba845c, 0x748084, 1.012, 1.039, 2],
  [0x507a68, 0xe6dbbe, 0x1f3734, 0x995b42, 0x20171c, .948, .938, 3],
  [0xd1843a, 0x3d2f3c, 0x494356, 0xb17958, 0x211c1a, 1.04, 1.083, 4],
  [0xdee7e4, 0x244e59, 0x48586a, 0xcd906d, 0x302728, .94, .91, 5],
  [0x635e82, 0xd8ccd2, 0x4e4251, 0xe2ab88, 0x626068, .918, 1.025, 6],
  [0x334142, 0xd77558, 0x766c5b, 0x83543c, 0x1a1921, .997, 1.07, 7],
] as const

/** Same per-actor height and build for motion-only sampling and the visible body. */
export function residentSize(variant:number){
  const v=cast[Math.abs(Math.trunc(variant))%cast.length||0]
  return {height:v[5],width:v[6]}
}

function pedestrian(g: Surface, id: Rig['ids'], variant: number, detailed: boolean, hero: boolean) {
  const style = hero ? 0 : cast[variant][7]
  const n = detailed ? 12 : 6
  const longSleeves = hero || style === 1 || style === 2 || style === 4 || style === 6
  const shorts = style === 1 || style === 6
  if (detailed) {
    face(g, id, style)
  } else {
    g.bind(id.head)
    g.profile(skin, [[1.55, .045, .064, .022], [1.621, .082, .096, .01], [1.724, .083, .097]], 8)
    g.profile(hair, [[1.626, .078, .062, -.036], [1.698, .092, .107, .002], [1.754, .088, .099],
      [1.787, .044, .063, -.008]], 8)
    for (const s of sides) g.tube(hair, [s * .015, 1.657, .095], [s * .048, 1.66, .079], .006, .004, 4)
  }
  g.bind(id.head)
  if (style === 1 || style === 5) {
    g.profile(hair, [[1.464, .084, .055, -.046], [1.556, .102, .071, -.041],
      [1.69, .098, .085, -.026], [1.749, .08, .085, -.01]], n)
    if (detailed) {
      for (const s of sides) {
        g.profile(hair, [[1.467, .012, .015, .061, s * .087], [1.591, .023, .039, .029, s * .082],
          [1.708, .015, .042, .016, s * .078]], 8)
      }
    }
  }
  if (style === 3 || style === 6) {
    g.oval(hair, [0, 1.735, -.103], [.069, .065, .064], n, detailed ? 6 : 3)
    if (style === 3) g.tube(hair, [0, 1.709, -.124], [0, 1.484, -.145], .041, .027, n)
  }
  if (style === 4 || style === 7) {
    g.profile(jacket, [[1.682, .101, .123, .005], [1.758, .111, .128, .004],
      [1.803, .078, .091, -.003]], detailed ? 14 : 10)
    g.oval(dark, [0, 1.694, .09], [.099, .012, .078], n, 3)
  }
  if (detailed && (style === 2 || style === 5 || style === 6)) {
    for (const s of sides) {
      g.tube(black, [s * .008, 1.666, .104], [s * .063, 1.666, .092], .003)
      g.tube(black, [s * .063, 1.666, .092], [s * .083, 1.656, .011], .002)
      g.tube(black, [s * .008, 1.647, .104], [s * .063, 1.647, .092], .002)
      for (const x of [.008,.063]) g.tube(black, [s * x, 1.647, .106 - x * .22], [s * x, 1.666, .106 - x * .22], .002)
    }
    g.tube(black, [-.008, 1.661, .105], [.008, 1.661, .105], .0025)
  }
  g.bind(id.chest)
  g.profile(skin, [[1.421, .071, .072], [1.583, .055, .062, .008]], n)
  g.bind(id.pelvis, id.spine)
  g.profile(denim, [[.827, .144, .1, -.014], [.905, .177, .123], [.992, .16, .107, 0, 0, .32]], n)
  g.bind(id.spine, id.chest)
  g.profile(jacket, [[.957, .183, .129], [1.084, .176, .123], [1.16, .162, .115, 0, 0, .25],
    [1.338, .2, .132, .004, 0, .98], [1.44, .21, .111, -.005, 0, 1], [1.481, .081, .071, 0, 0, 1]], n)
  g.bind(id.chest)
  g.profile(dark, [[1.435, .137, .109], [1.48, .085, .079, .007]], n)
  if (detailed) {
    if (longSleeves) {
      g.tube(dark, [0, 1.449, .11], [0, 1.321, .14], .007)
      g.tube(dark, [0, 1.321, .14], [0, 1.208, .127], .007)
      g.bind(id.spine)
      g.tube(dark, [0, 1.213, .127], [0, .959, .136], .007)
    } else {
      for (const x of [-.079, .079]) {
        g.tube(dark, [x, 1.374, .124], [x, 1.291, .128], .007)
        g.tube(dark, [x, 1.291, .128], [x / 3, 1.31, .138], .006)
      }
    }
    g.bind(id.spine)
    g.profile(dark, [[.946, .18, .131], [.982, .186, .133]], n)
  }
  if (hero || style === 3 || style === 7) {
    g.bind(id.spine, id.chest)
    g.profile(black, [[1.066, .102, .044, -.124, .031], [1.116, .148, .069, -.13, .034, .1],
      [1.259, .129, .066, -.128, .025, .76]], n)
    g.profile(hero ? 0xd06731 : dark, [[1.1, .109, .047, -.157, .036], [1.222, .131, .051, -.163, .033, .69]], n)
    g.bind(id.chest)
    g.tube(black, [-.14, 1.454, .091], [-.057, 1.329, .132], .021, .021, 5)
    g.tube(black, [-.057, 1.329, .132], [.172, 1.071, .057], .021, .021, 5)
  }
  for (const s of sides) {
    const suffix = sideName(s), x = s * .097
    g.bind(id['thigh' + suffix], id['knee' + suffix])
    g.profile(denim, [[.456, .071, .076, .002, x, .84], [.539, .077, .086, .002, x, .13],
      [.77, .098, .11, -.011, x], [.935, .091, .102, -.01, x * .88]], n)
    g.bind(id['knee' + suffix])
    g.profile(shorts ? skin : denim, [[.105, .054, .058, 0, x], [.336, .07, .08, -.01, x], [.492, .072, .078, 0, x]], n)
    g.bind(id['foot' + suffix])
    g.profile(black, [[0, .058, .137, .047, x], [.056, .065, .14, .046, x], [.118, .054, .079, 0, x]], n)
    if (detailed) g.profile(sole, [[.004, .065, .141, .049, x], [.027, .066, .142, .049, x]], n)
    g.bind(id['shoulder' + suffix], id['elbow' + suffix])
    if (longSleeves) {
      g.profile(jacket, [[1.098, .053, .061, -.019, s * .239, .82],
        [1.255, .063, .069, -.011, s * .221, .07], [1.404, .075, .079, -.003, s * .198],
        [1.451, .057, .061, -.004, s * .18]], n)
    } else {
      g.profile(skin, [[1.098, .053, .061, -.019, s * .239, .82], [1.253, .058, .059, -.012, s * .224, .04]], n)
      g.profile(jacket, [[1.232, .069, .075, -.012, s * .227], [1.359, .08, .082, -.004, s * .206],
        [1.457, .061, .066, -.003, s * .182]], n)
    }
    if (detailed) {
      g.profile(dark, [[1.241, .071, .077, -.012, s * .227], [1.261, .073, .078, -.011, s * .224]], n)
    }
    g.bind(id['elbow' + suffix])
    g.profile(longSleeves ? jacket : skin, [[.878, .037, .041, .05, s * .249], [1.031, .054, .06, .006, s * .247],
      [1.146, .058, .065, -.025, s * .238]], n)
    g.bind(id['hand' + suffix])
    g.profile(skin, [[.746, .017, .034, .075, s * .243], [.816, .035, .046, .061, s * .254],
      [.89, .034, .041, .049, s * .249]], n)
    if (detailed) g.tube(skin, [s * .236, .844, .084], [s * .224, .794, .111], .017, .011)
  }
}

/** Designs already cut. People come and go at every corner, so a game on screen keeps them. */
const kept = new Set<string>()
function personSurface(rig: Rig, variant: number, hero: boolean, level: 'high' | 'low') {
  const design = hero ? 'courier' : 'pedestrian-' + variant, key = design + '-' + level
  const make = () => acquire(key, () => {
    const [coat, trim, pants, complexion, tint] = cast[variant]
    const g = new Surface()
    if (!hero) {
      g.remap = new Map([[jacket, coat], [dark, trim], [denim, pants], [skin, complexion], [hair, tint], [hairLight, tint]])
    }
    if (hero && level === 'high') {
      face(g, rig.ids)
      torso(g, rig.ids)
      for (const s of sides) limbDetails(g, rig.ids, s)
    } else if (!hero && level === 'high') {
      return nearResident(g, rig.ids, cast[variant])
    } else {
      pedestrian(g, rig.ids, variant, level === 'high', hero)
    }
    return g.geometry()
  }, () => new MeshStandardMaterial({ vertexColors: true, roughness: .79 }))
  if (typeof document !== 'undefined' && !kept.has(key)) { kept.add(key); make() }
  return make()
}

export function createPerson(options: PersonOptions = {}) {
  const root = new Group()
  const hero = !!options.hero
  const variant = hero ? 0 : Math.abs(Math.trunc(options.variant ?? 0)) % cast.length || 0
  let level = options.lod ?? 'high'
  root.name = hero ? 'courier' : 'pedestrian-' + variant
  const rig = makeRig()
  let resources = personSurface(rig, variant, hero, level)
  const body = new SkinnedMesh(resources.geometry, resources.material)
  body.castShadow = body.receiveShadow = true
  body.add(rig.pelvis)
  root.add(body)
  root.updateMatrixWorld(true)
  body.bind(new Skeleton(rig.bones))
  // Use the full clip envelope, independent of whichever pose was rendered first.
  body.boundingSphere = new Sphere(new Vector3(0, .95, .08), 1.24)
  if (!hero) body.scale.set(cast[variant][6], cast[variant][5], cast[variant][6])
  const outfit = hero ? undefined : stage.dress?.({root,body,joints:rig.joints,variant,figure:options.figure,seed:options.seed,dyed:options.dyed})
  let helmet: Mesh | undefined
  let gear: ReturnType<typeof acquire> | undefined
  let disposed = false
  return {
    root, motion:rig.motion, joints:rig.joints,
    pose(state: PersonState) {
      if (disposed) return
      posePerson(rig,state,body.scale,root)
      outfit?.pose(state)
      const riding = state.action === 'drive' && state.vehicle === 'bike'
      if (riding && !helmet) {
        const paint = outfit ? Math.abs(options.seed ?? 0) % 7 % 6 : 0
        gear = acquire('rider-helmet' + (paint || ''), () => riderHelmet(paint), () => new MeshStandardMaterial({ vertexColors:true, roughness:.32 }))
        helmet = new Mesh(gear.geometry,gear.material)
        helmet.name = 'helmet'
        // The recorded people have fuller heads than the drawn one it was made for.
        if (outfit) { helmet.scale.setScalar(1.13); helmet.position.z -= .012 }
        helmet.castShadow = true
        helmet.userData.solid = hero
      }
      // The mask arrives with the recorded bodies, maybe after the first rider.
      if (helmet && riding && stage.clear && !gear!.material.userData.clears) { gear!.material.userData.clears = true; stage.clear(gear!.material as MeshStandardMaterial) }
      if (helmet && riding && !helmet.parent) rig.head.add(helmet)
      if (helmet && !riding && helmet.parent) helmet.removeFromParent()
    },
    /** The current joints are an ordinary stride, including a turn or glance. */
    settle() { outfit?.settle() },
    /** Show a fight on the recorded figure. The joints keep the contact pose. */
    act(input:Parameters<NonNullable<Outfit['act']>>[0]) { outfit?.act?.(input) },
    setLod(next: 'high' | 'low') {
      if (disposed || next === level) return
      const previous = resources
      level = next
      resources = personSurface(rig, variant, hero, level)
      body.geometry = resources.geometry
      body.material = resources.material
      previous.release()
    },
    dispose() {
      if (disposed) return
      disposed = true
      root.removeFromParent()
      outfit?.dispose()
      body.skeleton.dispose()
      gear?.release()
      resources.release()
    }
  }
}


/** Same motions as the visible avatar, without allocating a mesh or a GPU skeleton. */
export function createMotionRig(frame?:Object3D) {
  const rig=makeRig(),root=new Group(),scale=new Vector3(1,1,1)
  root.add(rig.pelvis)
  return {
    root,joints:rig.joints,motion:rig.motion,
    get landing(){return rig.jump!==undefined},
    get leap(){return rig.jump},
    pose(state:PersonState) {
      posePerson(rig,state,scale,frame??root)
      root.updateMatrixWorld(true)
    },
    reset(){rig.jump=undefined;resetMotion(rig.motion)}
  }
}
