import { BufferGeometry, Color, Float32BufferAttribute, Uint16BufferAttribute, Vector3 } from 'three'

export type Point = readonly [x: number, y: number, z: number]
export type Ring = readonly [height: number, halfWidth: number, halfDepth: number, z?: number, x?: number, blend?: number]

/** Author visible surfaces in bind-space metres and merge them into one indexed draw. */
export class Surface {
  remap?: ReadonlyMap<number, number>
  private readonly vertices: number[] = []
  private readonly triangles: number[] = []
  private readonly colours: number[] = []
  private readonly joints: number[] = []
  private readonly weights: number[] = []
  private readonly paint = new Color()
  /** Vertices of parts fixed to the outside of a panel. A dent carries them with it. */
  mounted?: [from: number, to: number]
  /** Stiff parts among them, which shift and never bend: vertices and centre. */
  readonly stiff: [from: number, to: number, x: number, y: number, z: number][] = []
  get count() { return this.vertices.length / 3 }
  private joint = 0
  private neighbour = 0

  bind(joint: number, neighbour = joint) {
    this.joint = joint
    this.neighbour = neighbour
    return this
  }

  private point([x, y, z]: Point, blend = 0) {
    const i = this.vertices.length / 3
    this.vertices.push(x, y, z)
    this.colours.push(this.paint.r, this.paint.g, this.paint.b)
    this.joints.push(this.joint, this.neighbour, 0, 0)
    this.weights.push(1 - blend, blend, 0, 0)
    return i
  }

  /** Rings follow the right-handed XZ perimeter from +Z towards +X. Separate caps keep hard seams. */
  sweep(colour: number, rings: Point[][], blends: number[] = [], capped: boolean | 'first' | 'last' = true) {
    this.paint.setHex(this.remap?.get(colour) ?? colour)
    const width = rings[0].length
    const base = this.vertices.length / 3
    for (let row = 0; row < rings.length; row++) {
      for (const vertex of rings[row]) this.point(vertex, blends[row])
      if (!row) continue
      for (let i = 0; i < width; i++) {
        const a = base + (row - 1) * width + i
        const b = base + (row - 1) * width + (i + 1) % width
        this.triangles.push(a, b, a + width, b, b + width, a + width)
      }
    }
    if (capped) {
      for (const row of [0, rings.length - 1]) {
        if (capped === (row ? 'first' : 'last')) continue
        const ring = rings[row]
        const start = this.vertices.length / 3
        for (const vertex of ring) this.point(vertex, blends[row])
        for (let i = 1; i < width - 1; i++) {
          if (row) this.triangles.push(start, start + i, start + i + 1)
          else this.triangles.push(start, start + i + 1, start + i)
        }
      }
    }
    return this
  }

  profile(colour: number, rings: Ring[], segments = 12) {
    const rows = rings.map(([y, rx, rz, z = 0, x = 0]) =>
      Array.from({ length: segments }, (_, i): Point => {
        const a = i * Math.PI * 2 / segments
        return [x + rx * Math.sin(a), y, z + rz * Math.cos(a)]
      }))
    return this.sweep(colour, rows, rings.map(r => r[5] ?? 0))
  }

  oval(colour: number, [x, y, z]: Point, [rx, ry, rz]: Point, n = 10, rows = 6) {
    const rings: Ring[] = []
    for (let i = 0; i <= rows; i++) {
      const a = (i / rows - .5) * (Math.PI - .16)
      rings.push([y + ry * Math.sin(a), rx * Math.cos(a), rz * Math.cos(a), z, x])
    }
    return this.profile(colour, rings, n)
  }

  tube(colour: number, from: Point, to: Point, r: number, end = r, n = 8) {
    const a = new Vector3(...from)
    const b = new Vector3(...to)
    const axis = b.clone().sub(a).normalize()
    const x = (Math.abs(axis.x) > .97 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0)).cross(axis).normalize()
    const z = x.clone().cross(axis)
    const rows = [a, b].map((p, j) => Array.from({ length: n }, (_, i): Point => {
      const angle = i * Math.PI * 2 / n
      const radius = j ? end : r
      return p.clone().addScaledVector(x, radius * Math.sin(angle)).addScaledVector(z, radius * Math.cos(angle)).toArray()
    }))
    return this.sweep(colour, rows)
  }

  ribbon(colour: number, path: Point[], normal: Point, halfWidth: number, depth: number, blends: number[] = []) {
    const points = path.map(p => new Vector3(...p))
    const hint = new Vector3(...normal)
    const rows = points.map((p, i) => {
      const axis = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize()
      const across = axis.clone().cross(hint).normalize()
      const face = across.clone().cross(axis)
      return [[-1,1],[1,1],[1,-1],[-1,-1]].map(([u,v]): Point =>
        p.clone().addScaledVector(across, u * halfWidth).addScaledVector(face, v * depth).toArray())
    })
    return this.sweep(colour, rows, blends)
  }

  /** Winding follows the visible normal. Use only for detailed surfaces on a volumetric base. */
  quad(colour: number, a: Point, b: Point, c: Point, d: Point) {
    this.paint.setHex(this.remap?.get(colour) ?? colour)
    const i = this.point(a)
    this.point(b)
    this.point(c)
    this.point(d)
    this.triangles.push(i, i + 1, i + 2, i, i + 2, i + 3)
    return this
  }

  geometry(skinned = true) {
    const geometry = new BufferGeometry()
    geometry.setIndex(this.triangles)
    geometry.setAttribute('position', new Float32BufferAttribute(this.vertices, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colours, 3))
    if (skinned) {
      geometry.setAttribute('skinIndex', new Uint16BufferAttribute(this.joints, 4))
      geometry.setAttribute('skinWeight', new Float32BufferAttribute(this.weights, 4))
    }
    if (this.mounted) geometry.userData.mounted = this.mounted
    if (this.stiff.length) geometry.userData.stiff = this.stiff
    geometry.computeVertexNormals()
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    return geometry
  }
}
