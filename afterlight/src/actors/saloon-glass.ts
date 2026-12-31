import { fit, type CarStyle } from './car-styles.ts'
import { BufferGeometry, Color, Float32BufferAttribute, Uint16BufferAttribute } from 'three'
import { rubber, signs, stop, trim, type Assembly, slim } from './chassis.ts'
import { Surface, type Point } from './mesh.ts'

type Sample = (u: number, t: number) => Point
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const arc = (t: number) => 4 * t * (1 - t)
const curve = (n: number, sample: (u: number) => Point) => Array.from({ length: n + 1 }, (_, i) => sample(i / n))

/** Shared grid vertices give the single transparent draw continuous curved reflections. */
export class SaloonGlass extends Surface {
  private readonly panes: { joint: number, nx: number, ny: number, sample: Sample }[] = []

  constructor(style?: CarStyle) { super(); this.style = style }
  private readonly style?: CarStyle

  side(s: number, joint: number, z0: number, z1: number, top0: number, top1: number) {
    this.panes.push({ joint, nx: 6, ny: 4, sample: (u, t) => {
      const q = s < 0 ? u : 1 - u
      return fit(this.style, [s * (.837 - .157*t + arc(t)*(.01 + .007*arc(q))),
        .952 + .404*t, mix(mix(z0, z1, q), mix(top0, top1, q), t)])
    } })
  }

  screen(s: number, { body: g, lamps }: Assembly) {
    const rear = s < 0
    const point = (u: number, t: number, lift = 0): Point => {
      const crown = arc(u)
      const width = rear ? mix(.819,.672,t) : mix(.825,.675,t)
      const y = rear ? mix(.99,1.369,t) : mix(.944,1.367,t)
      const z = rear ? mix(1.148,.739,t) : mix(.971,.477,t)
      // The crown is added after the fit so a steeper tailgate keeps the same curve.
      const [px,py,pz] = fit(this.style, [s*(2*u-1)*width, y, s*z])
      return [px, py + .016*crown + .005*arc(t) + lift, pz + s*(crown*(.056 + .023*arc(t)) + .009*arc(t) + lift)]
    }
    this.panes.push({ joint: 0, nx: 12, ny: 6, sample: point })
    g.bind(0)
    for (const t of [0,1]) g.ribbon(rubber, curve(12, u => point(u,t)), [0,1,s], slim(.022,.6), .012)
    for (const u of [0,1]) g.ribbon(trim, curve(6, t => point(u,t)), [0,1,s], slim(.018,.6), .009)
    if (rear) {
      // Copper heating filaments are just above the curved pane, never on a flat proxy.
      for (let j = 0; j < 5; j++) {
        const wire = curve(12, u => point(.052+.896*u, .184+j*.135, .0016))
        g.ribbon(0x665449, wire, [0,1,-1], .0014, .0007)
      }
      const stopStrip = (lift: number) => curve(4, u => point(.359+.282*u, .857, lift))
      g.ribbon(rubber, stopStrip(.001), [0,1,-1], .028, .009)
      lamps.bind(0).ribbon(stop, stopStrip(.009), [0,1,-1], .012, .003)
    } else {
      for (const side of signs) {
        const edge = side < 0 ? .05 : .528
        g.ribbon(rubber, curve(5, u => point(edge+.368*u, .127-.061*u, .004)), [0,1,1], .008, .004)
        g.ribbon(trim, curve(3, u => point(edge+.076+.227*u, .111-.105*u, .009)), [0,1,1], .009, .004)
      }
    }
  }

  override geometry(skinned = true) {
    const pos: number[] = [], rgb: number[] = [], indices: number[] = [], bones: number[] = [], weights: number[] = []
    const tint = new Color(), upper = new Color(0x476777)
    for (const { joint, nx, ny, sample } of this.panes) {
      for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
        const u = i/nx, t = j/ny, k = pos.length / 3
        const fade = .42 + .58 * Math.min(1, i, j, nx-i, ny-j)
        tint.setHex(0x101f2b).lerp(upper, t*.68 + .16*arc(t)).multiplyScalar(fade*(.72+.28*arc(u)))
        pos.push(...sample(u,t))
        rgb.push(tint.r,tint.g,tint.b)
        bones.push(joint, joint, 0, 0)
        weights.push(1,0,0,0)
        if (i && j) indices.push(k-nx-2, k-nx-1, k, k-nx-2, k, k-1)
      }
    }
    const g = new BufferGeometry()
    g.setIndex(indices)
    g.setAttribute('position', new Float32BufferAttribute(pos,3))
    g.setAttribute('color', new Float32BufferAttribute(rgb,3))
    if (skinned) {
      g.setAttribute('skinIndex', new Uint16BufferAttribute(bones,4))
      g.setAttribute('skinWeight', new Float32BufferAttribute(weights,4))
    }
    g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
}
