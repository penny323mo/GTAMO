/** Original procedural facades. Parcel dimensions are design inputs, not certified survey data. */
import {weather} from '../render/weathering.ts'
import {billGeometry,billMaterial} from './wall-bills.ts'
import {captureInstances} from '../render/view-batches.ts';
import {
  BoxGeometry, Color, CylinderGeometry, StaticDrawUsage, ExtrudeGeometry, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, OctahedronGeometry, Path, Shape,
} from 'three';
import { SignAtlas, SignFaces, shopFor, type ShopAnchor, type ShopName } from './shop-signs.ts';

export type BuildingStyle = 'arcade' | 'tenement' | 'modern' | 'pastel';
export interface BuildingSpec {
  width: number;
  depth: number;
  height: number;
  seed: number;
  style?: BuildingStyle;
  shop?: ShopName;
}
export interface BuildingPlacement extends BuildingSpec { x: number; z: number; yaw: number }
export interface BuildingCollider {
  kind: 'shell' | 'column';
  x: number;
  z: number;
  width: number;
  depth: number;
  yaw: number;
  seed: number;
}

export type Detail = 0 | 1 | 2;
type Viewpoint = { x: number; y?: number; z: number };

type Surface = 'masonry' | 'iron' | 'glass' | 'arch' | 'farArch' | 'fan' | 'warm' | 'cool' | 'reveal' | 'leaf' | 'drum' | 'pane' | 'bill';
const finishes: Record<Surface, [roughness: number, metalness: number]> = {
  bill: [0.93, 0], pane: [0.06, 0.1], drum: [0.49,0.32], reveal: [0.71, 0.06], leaf: [0.9, 0.01],
  warm: [0.26, 0.1], cool: [0.23, 0.13],
  masonry: [0.89, 0.025], iron: [0.41, 0.47], glass: [0.20, 0.16], arch: [0.84, 0.025], farArch: [0.84, 0.025], fan: [0.6, 0.28],
};

function partGeometry(surface: Surface) {
  if (surface === 'bill') return billGeometry();
  if (surface === 'drum') return new CylinderGeometry(0.5,0.5,1,12);
  if (surface === 'leaf') return new OctahedronGeometry(0.5,0);
  if (surface === 'reveal') {
    const contour = new Shape();
    contour.moveTo(-0.5,-0.5);
    contour.lineTo(-0.5,0.5);
    contour.lineTo(0.5,0.5);
    contour.lineTo(0.5,-0.5);
    contour.closePath();
    const cutout = new Path();
    cutout.moveTo(-0.445,-0.424);
    cutout.lineTo(0.445,-0.424);
    cutout.lineTo(0.445,0.424);
    cutout.lineTo(-0.445,0.424);
    cutout.closePath();
    contour.holes.push(cutout);
    return new ExtrudeGeometry(contour,{depth:1,bevelEnabled:false}).translate(0,0,-0.5);
  }
  if (surface === 'arch' || surface === 'farArch') {
    const outline = new Shape();
    outline.moveTo(-0.5, 0.5);
    outline.lineTo(0.5, 0.5);
    outline.lineTo(0.5, -0.5);
    outline.lineTo(0.434, -0.5);
    outline.absellipse(0, -0.5, 0.434, 0.75, 0, Math.PI, false, 0);
    outline.lineTo(-0.5, -0.5);
    outline.closePath();
    return new ExtrudeGeometry(outline, {depth:1, curveSegments:surface === 'arch' ? 8 : 4, bevelEnabled:false}).translate(0, 0, -0.5);
  }
  if (surface === 'fan') return new CylinderGeometry(0.5, 0.5, 1, 12).rotateX(Math.PI / 2);
  return new BoxGeometry();
}

/** Compact typed ranges are cached per spatial cell. Visible ranges share GPU buffers by finish. */
export interface PackedPart {
  surface: Surface;
  matrices: Float32Array;
  colors: Float32Array;
}
function partMesh(surface: Surface, count: number) {
  const [roughness,metalness] = finishes[surface];
  const material = surface === 'bill' ? billMaterial() : new MeshStandardMaterial({roughness,metalness});
  if (surface !== 'bill' && surface !== 'pane' && surface !== 'warm' && surface !== 'cool') weather(material,.8);
  if (surface === 'warm' || surface === 'cool') {
    material.emissive.setHex(surface === 'warm' ? 0xffb46b : 0x9bd6ef);
    material.emissiveIntensity = 0;
  }
  // Shop glass: seen through, with the sky and lamps still glancing off it.
  if (surface === 'pane') { material.transparent = true; material.opacity = 0.1; material.depthWrite = false; }
  // Three writes an identity into every slot of a new mesh; all of them are filled right after.
  const mesh = new InstancedMesh(partGeometry(surface),material,0);
  mesh.instanceMatrix = new InstancedBufferAttribute(new Float32Array(count*16),16);
  mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(count*3),3);
  mesh.count = count;
  mesh.name = surface;
  mesh.castShadow = surface === 'masonry' || surface === 'arch' || surface === 'farArch';
  mesh.receiveShadow = surface !== 'pane';
  return mesh;
}

export class ComponentPool extends Group {
  private readonly meshes = new Map<Surface,ReturnType<typeof partMesh>>();

  replace(ranges: readonly PackedPart[][]) {
    const totals = new Map<Surface, number>();
    for (const row of ranges) for (const part of row) {
      totals.set(part.surface,(totals.get(part.surface) ?? 0) + part.matrices.length/16);
    }
    for (const mesh of this.meshes.values()) {
      mesh.count = 0;
      mesh.visible = false;
    }
    for (const [surface, count] of totals) {
      let mesh = this.meshes.get(surface);
      if (!mesh || mesh.instanceMatrix.count < count) {
        if (mesh) {
          this.remove(mesh);
          mesh.dispose();
          mesh.geometry.dispose();
          mesh.material.dispose();
        }
        mesh = partMesh(surface,2 ** Math.ceil(Math.log2(Math.max(8,count))));
        mesh.instanceMatrix.setUsage(StaticDrawUsage);
        mesh.instanceColor!.setUsage(StaticDrawUsage);
        mesh.count = 0;
        this.meshes.set(surface,mesh);
        this.add(mesh);
      }
      mesh.visible = true;
      mesh.boundingSphere = null;
    }
    for (const row of ranges) for (const part of row) {
      const mesh = this.meshes.get(part.surface)!;
      mesh.instanceMatrix.array.set(part.matrices,mesh.count*16);
      mesh.instanceColor!.array.set(part.colors,mesh.count*3);
      mesh.count += part.matrices.length/16;
    }
    for (const mesh of this.meshes.values()) {
      if(!mesh.visible)continue;
      for(const attribute of [mesh.instanceMatrix,mesh.instanceColor!]){
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0,mesh.count*attribute.itemSize);
        attribute.needsUpdate=true;
      }
      captureInstances(mesh);
    }
  }

  setNight(night: number) {
    const warm = this.meshes.get('warm'), cool = this.meshes.get('cool');
    if(warm) warm.material.emissiveIntensity = night * 0.83;
    if(cool) cool.material.emissiveIntensity = night * 0.48;
  }
  release() {
    this.meshes.clear();
    this.clear();
  }
}

/** Instance matrices include parcel orientation. One submission per surface and cell. */
export class Batch {
  private x = 0;
  private z = 0;
  private c = 1;
  private s = 0;
  private readonly parts = new Map<Surface, {matrices: number[]; colors: number[]}>();

  place(p: Pick<BuildingPlacement, 'x' | 'z' | 'yaw'>) {
    this.x = p.x;
    this.z = p.z;
    this.c = Math.cos(p.yaw);
    this.s = Math.sin(p.yaw);
  }
  point(x: number, z: number) {
    return { x: this.x + x * this.c + z * this.s, z: this.z - x * this.s + z * this.c };
  }
  box(x: number, y: number, z: number, w: number, h: number, d: number,
      color: number, surface: Surface = 'masonry', roll = 0, pitch = 0) {
    const { c, s } = this;
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    let data = this.parts.get(surface);
    if (!data) this.parts.set(surface, data = {matrices: [], colors: []});
    data.matrices.push(
      c*cr*w, sr*w, -s*cr*w, 0,
      (-c*sr*cp+s*sp)*h, cr*cp*h, (s*sr*cp+c*sp)*h, 0,
      (c*sr*sp+s*cp)*d, -cr*sp*d, (-s*sr*sp+c*cp)*d, 0,
      this.x + c*x + s*z, y, this.z - s*x + c*z, 1,
    );
    data.colors.push(color);
  }

  pack(): PackedPart[] {
    const result: PackedPart[] = [];
    const color = new Color();
    for (const [surface, part] of this.parts) {
      const colors = new Float32Array(part.colors.length * 3);
      for (let i=0; i<part.colors.length; i++) color.setHex(part.colors[i]!).toArray(colors,3*i);
      result.push({surface, matrices:new Float32Array(part.matrices), colors});
    }
    return result;
  }

  emit(group: Group, lights: {material: MeshStandardMaterial; power: number}[]) {
    const color = new Color();
    for (const [surface, {matrices, colors}] of this.parts) {
      const mesh = partMesh(surface,colors.length);
      if (surface === 'warm' || surface === 'cool') {
        lights.push({material:mesh.material, power:surface === 'warm' ? 0.83 : 0.48});
      }
      mesh.instanceMatrix.array.set(matrices);
      colors.forEach((value, i) => mesh.setColorAt(i, color.setHex(value)));
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
  }
}

type Palette = { wall: number; trim: number; rail: number; accent: number; glass: number };
const finishesByStyle: Record<BuildingStyle, Palette[]> = {
  arcade: [
    {wall:0xd49b55, trim:0xffe9c5, rail:0x36574d, accent:0xa7482d, glass:0x496169},
    {wall:0xb86757, trim:0xffebd8, rail:0x3c4a48, accent:0x17655f, glass:0x414e53},
    {wall:0xd5b99e, trim:0xfeeed1, rail:0x3e645f, accent:0x8a322b, glass:0x435b64},
  ],
  pastel: [
    {wall:0x96c5b1, trim:0xfff0ce, rail:0x246259, accent:0x285f5d, glass:0x3e6972},
    {wall:0xffcc82, trim:0xffefd2, rail:0x476d64, accent:0x2e6260, glass:0x537383},
    {wall:0xea9e91, trim:0xffefd7, rail:0x38645d, accent:0x2e5c65, glass:0x485359},
  ],
  tenement: [
    {wall:0xbabcad, trim:0xe2ddc5, rail:0x67726e, accent:0xb3693f, glass:0x48676c},
    {wall:0xceb9a4, trim:0xeae7d9, rail:0x4b5760, accent:0x843e35, glass:0x608086},
    {wall:0xa2afa8, trim:0xd0dad5, rail:0x596768, accent:0x496681, glass:0x52707c},
  ],
  modern: [
    {wall:0x71878f, trim:0xd2dadd, rail:0x425662, accent:0xb28c65, glass:0x386574},
    {wall:0x879da5, trim:0xe0eceb, rail:0x2e444d, accent:0x99634f, glass:0x385362},
  ],
};

function treatment(p: BuildingSpec) {
  const style = p.style ?? (p.height > 43 ? 'modern' : p.height > 24 ? 'tenement' :
    (['arcade', 'tenement', 'pastel', 'arcade'] as const)[p.seed & 3]!);
  const options = finishesByStyle[style];
  return { style, palette: options[Math.abs(p.seed) % options.length]! };
}

export function sample(seed: number, row: number, col: number) {
  let n = seed ^ Math.imul(row + 7, 0x45d9f3b) ^ Math.imul(col + 17, 0x119de1f3);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}

function glazing(value: number): Surface {
  return value % 13 < 4 ? 'warm' : value % 13 < 6 ? 'cool' : 'glass';
}

export function condenser(b: Batch, x: number, y: number, z: number) {
  b.box(x, y, z + 0.23, 0.79, 0.49, 0.42, 0xd1cfc4);
  b.box(x - 0.11, y, z + 0.45, 0.4, 0.4, 0.025, 0x434d50, 'fan');
  b.box(x - 0.11, y, z + 0.47, 0.105, 0.105, 0.025, 0xa8b2ae, 'fan');
  for (let j = 0; j < 3; j++) {
    b.box(x - 0.11, y, z + 0.478, 0.38, 0.016, 0.018, 0xb7beb4, 'iron', j * Math.PI / 3);
    b.box(x + 0.24, y + (j - 1) * 0.062, z + 0.445, 0.19, 0.022, 0.014, 0x798483, 'iron');
  }
  b.box(x, y - 0.27, z + 0.2, 0.91, 0.056, 0.48, 0x5c6b6c, 'iron');
}

export function balcony(b: Batch, x: number, y: number, z: number, span: number, p: Palette, detail: Detail) {
  const half = span / 2 - 0.08;
  b.box(x, y + 0.03, z + 0.34, span, 0.165, 0.92, p.trim);
  b.box(x, y + 1.02, z + 0.74, span - 0.08, 0.058, 0.062, p.rail, 'iron');
  if (detail !== 0) return;
  b.box(x, y + 0.26, z + 0.74, span - 0.09, 0.094, 0.055, p.rail, 'iron');
  b.box(x, y + 0.155, z + 0.63, span - 0.17, 0.19, 0.106, p.wall);
  b.box(x, y + 0.84, z + 0.74, span - 0.09, 0.034, 0.039, p.rail, 'iron');
  for (const side of [-1, 1]) {
    b.box(x + side * half, y + 1.02, z + 0.38, 0.05, 0.058, 0.72, p.rail, 'iron');
    b.box(x + side * half, y + 0.56, z + 0.39, 0.045, 0.91, 0.045, p.rail, 'iron');
  }
  const pickets = Math.max(4, Math.floor(span / 0.26));
  for (let i = 0; i <= pickets; i++) {
    b.box(x - half + i * 2 * half / pickets, y + 0.56, z + 0.74, 0.037, 0.915, 0.038, p.rail, 'iron');
  }
}

function upperFloors(p: BuildingPlacement, b: Batch, detail: Detail, lower: number, bays: number) {
  const {width:w, height:h, depth:d, seed} = p;
  const { style, palette: paint } = treatment(p);
  const { trim, wall, rail, accent, glass } = paint;
  const modern = style === 'modern';
  const classic = style === 'pastel' || style === 'arcade';
  const front = d / 2;
  const gutter = modern ? 0.12 : 0.29;
  const span = (w - 2 * gutter) / bays;
  const rows = Math.max(1, Math.round((h - lower - 0.54) / (classic ? 3.48 : 3.1)));
  const step = (h - lower - 0.42) / rows;
  // The core is set behind the window reveal. Solid strips form a 22 cm outer wall around openings.
  b.box(0, (h + lower) / 2, -0.115, w, h - lower, d - 0.23, wall);
  b.box(0, h - 0.21, front - 0.04, w + 0.16, 0.42, 0.47, trim);
  if (detail === 2) {
    for (let i = 0; i < rows; i++) {
      b.box(0, lower + step * (i + 0.54), front - 0.19, w - 0.62, step * 0.52, 0.14, glass, sample(seed, i, 42) % 3 ? 'glass' : 'warm');
    }
    return;
  }
  const windowWidth = span * (modern ? 0.91 : classic ? 0.51 : 0.74);
  const pier = span - windowWidth;
  const windowHeight = Math.min(2.54, step * (modern ? 0.78 : 0.62));
  const sill = (step - windowHeight) * (modern ? 0.43 : 0.56);
  for (let i = 0; i <= bays; i++) {
    const x = (i - bays / 2) * span;
    const outer = i === 0 || i === bays;
    const offset = outer ? Math.sign(x) * (gutter / 2 - pier / 4) : 0;
    b.box(x + offset, (h + lower - 0.42) / 2, front - 0.116,
      outer ? gutter + pier / 2 : pier, h - lower - 0.42, 0.23, wall);
    if (modern || classic) {
      b.box(x, (h + lower - 0.16) / 2, front + 0.044,
        modern ? 0.13 : 0.22, h - lower - 0.16, modern ? 0.33 : 0.122, trim);
      if (classic && detail === 0) {
        for (const side of [-1, 1]) {
          b.box(x + side * 0.176, (h + lower - 0.25) / 2, front + 0.065, 0.082, h - lower - 0.25, 0.176, trim);
        }
      }
    } else if (detail === 0) {
      b.box(x, (h + lower - 0.24) / 2, front + 0.061, 0.081, h - lower - 0.24, 0.09, 0x737a76, 'iron');
    }
  }
  if (detail === 0) {
    b.box(0, h - 0.079, front + 0.082, w + 0.24, 0.158, 0.53, trim);
    b.box(0, h - 0.37, front + 0.102, w + 0.12, 0.11, 0.24, rail);
  }
  for (let row = 0; row < rows; row++) {
    const y = lower + row * step;
    const wy = y + sill + windowHeight / 2;
    b.box(0, y + 0.025, front + 0.012, w + 0.04, classic ? 0.16 : 0.11, 0.36, trim);
    for (let col = 0; col < bays; col++) {
      const x = (col + 0.5 - bays / 2) * span;
      const variation = sample(seed, row, col);
      const top = step - sill - windowHeight;
      b.box(x, y + sill / 2, front - 0.115, windowWidth, sill, 0.23, wall);
      b.box(x, y + step - top / 2, front - 0.115, windowWidth, top, 0.23, wall);
      const tint = (variation % 7 === 0) ? 0x344853 : (variation % 5 === 0) ? 0x799394 : glass;
      b.box(x, wy, front - 0.192, windowWidth, windowHeight, 0.048, tint, glazing(variation));
      b.box(x, wy, front - 0.105, 0.075, windowHeight, 0.13, rail, 'iron');
      const hasDeck = !modern && (style === 'pastel' ? row % 2 === 0 :
        style === 'arcade' ? (row + col) % 3 === 0 : (variation % 4) !== 1);
      if (hasDeck) balcony(b, x, y + 0.1, front, span * (classic ? 0.76 : 0.94), paint, detail);
      if (detail !== 0) continue;
      const frame = classic ? trim : rail;
      b.box(x, wy + windowHeight * 0.22, front - 0.077, windowWidth, 0.052, 0.12, rail, 'iron');
      b.box(x, y + sill - 0.046, front + 0.013, windowWidth + 0.29, 0.099, 0.28, trim);
      for (const side of [-1, 1]) {
        b.box(x + side * (windowWidth / 2 + 0.014), wy, front - 0.008,
          0.09, windowHeight + 0.14, 0.143, frame);
        if (classic && (style === 'pastel' || variation % 3 === 2)) {
          const panel = Math.min(0.4, pier * 0.36);
          const sx = x + side * (windowWidth / 2 + 0.084 + panel / 2);
          b.box(sx, wy, front + 0.03, panel, windowHeight, 0.088, accent);
          for (let n = -2; n <= 2; n++) {
            b.box(sx, wy + n * windowHeight * 0.149, front + 0.087, panel * 0.88, 0.032, 0.047, rail, 'iron');
          }
        }
      }
      if (classic) {
        // Projecting stone jambs frame the shutter hinges, with a deeper lower plinth.
        for (const side of [-1, 1]) {
          b.box(x + side * (windowWidth / 2 + 0.024), y + sill / 2, front + 0.069,
            0.184, sill, 0.232, trim);
        }
        b.box(x, y + sill + windowHeight + 0.067, front, windowWidth + 0.41, 0.174, 0.32, trim);
        b.box(x, y + sill + windowHeight + 0.181, front + 0.072, 0.28, 0.21, 0.19, trim);
      } else if (!modern && variation % 3 !== 0) {
        condenser(b, x + span * 0.29, y + step - 0.39, front + 0.03);
      }
    }
    // Windows on the service faces provide depth when the street bends around a corner.
    const sideBays = Math.max(1, Math.round((d - 1) / 3.82));
    const sideSpan = (d - 0.7) / sideBays;
    for (const sign of [-1, 1]) {
      const sx = sign * (w / 2 + 0.019);
      for (let i = 0; i < sideBays; i++) {
        const sz = (i + 0.5 - sideBays / 2) * sideSpan - 0.1;
        b.box(sx, wy, sz, 0.05, windowHeight * 0.86, sideSpan * 0.58, glass, glazing(sample(seed + sign, row, i + 8)));
        if (detail === 0) b.box(sx + sign * 0.055, y + sill + 0.07, sz, 0.18, 0.11, sideSpan * 0.67, trim);
      }
    }
    for (let col = 0; col < bays; col++) {
      b.box((col + 0.5 - bays / 2) * span, wy, -front - 0.018,
        windowWidth * 0.89, windowHeight * 0.83, 0.06, glass, glazing(sample(seed + 5, row, col)));
    }
  }
}

function shopFront(p: BuildingPlacement, b: Batch, signs: SignFaces | undefined, detail: Detail,
                   lower: number, arcade: number, bays: number, shops?: ShopAnchor[]) {
  const {width:w, depth:d, yaw, seed} = p;
  const {style, palette} = treatment(p);
  const {rail, trim, accent} = palette;
  const front = d / 2, inner = front - arcade;
  const light = seed % 3 === 0 ? 'cool' : 'warm';
  const bay = (w - 0.44) / bays;
  const door = Math.floor(bays / 2);
  const doorX = (door + 0.5 - bays / 2) * bay;
  shops?.push({ ...shopFor(p), ...b.point(doorX, inner + Math.min(0.9, arcade * 0.38)), yaw, seed });
  const openHeight = Math.min(lower - 0.68, 2.69);

  // Shop windows, recessed doorway, transoms and a service counter behind each display.
  for (let i = 0; i < bays; i++) {
    const x = (i + 0.5 - bays / 2) * bay;
    const width = bay - 0.22;
    b.box(x, openHeight / 2, inner + 0.033, width, openHeight, 0.057,
      i === door ? 0x445660 : 0x8c7357, i === door ? 'glass' : light);
    if (detail === 2) continue;
    b.box(x, openHeight - 0.23, inner + 0.079, width, 0.066, 0.08, rail, 'iron');
    for (const dir of [-1, 1]) {
      b.box(x + dir * width / 2, openHeight / 2, inner + 0.06, 0.098, openHeight, 0.14, rail, 'iron');
    }
    if (detail !== 0) continue;
    if (i === door) {
      for (const dir of [-1, 1]) {
        b.box(x + dir * 0.73, 1.18, inner + 0.082, 0.068, 2.39, 0.11, trim, 'iron');
        b.box(x + dir * 0.138, 1.13, inner + 0.125, 0.039, 0.52, 0.044, 0xdcb773, 'iron');
      }
      b.box(x, 1.22, inner + 0.092, 0.062, 2.44, 0.112, trim, 'iron');
      b.box(x, 0.12, inner + 0.089, width, 0.236, 0.14, accent, 'iron');
      b.box(x, 2.28, inner + 0.104, width, 0.084, 0.084, 0xffdea6, light);
    } else {
      b.box(x, 0.39, inner + 0.066, width, 0.78, 0.15, accent);
      b.box(x, 0.82, inner + 0.14, width, 0.11, 0.32, trim);
      b.box(x, 1.39, inner + 0.112, width, 0.043, 0.141, rail, 'iron');
      for (let n = 0; n < 6; n++) {
        const variation = sample(seed, i, n);
        const size = 0.13 + (variation % 9) * 0.028;
        const color = [0x9c493c, 0xe4bd72, 0xa9875c, 0x38584f, 0xd6cdb5][variation % 5]!;
        b.box(x + (n - 2.5) * width / 7, 0.89 + size / 2, inner + 0.123,
          Math.min(0.31, width / 8), size, 0.13, color);
      }
      b.box(x, 1.56, inner + 0.087, 0.058, 1.45, 0.09, rail, 'iron');
    }
    b.box(x, lower - 0.116, front - arcade * 0.51, Math.min(1.28, width * 0.68), 0.098, 0.26, 0xffdda3, light);
  }
  if (detail !== 2) b.box(0, openHeight + 0.146, inner + 0.057, w, 0.31, 0.14, accent);

  const arched = style === 'pastel';
  const fasciaY = arched ? lower - 0.03 : lower - 0.47;
  const fasciaZ = arched ? front + 0.325 : front + 0.19;
  const fasciaW = Math.min(w - 0.76, arched ? 3.76 : 5.02);
  const fasciaH = Math.min(arched ? 0.68 : 0.92, fasciaW / 4.65);
  b.box(0, fasciaY, fasciaZ, fasciaW + 0.104, fasciaH + 0.08, 0.23, rail, 'iron');
  signs?.face(p, 0, fasciaY, fasciaZ + 0.123, fasciaW, fasciaH, 0);
  if (!arched && detail !== 2) {
    const length = (w - fasciaW - 0.4) / 2;
    for (const side of [-1, 1]) {
      b.box(side * (fasciaW / 2 + length / 2 + 0.066), fasciaY + 0.024, front + 0.16,
        length, 0.57, 0.078, accent, 'iron');
      b.box(side * (fasciaW / 2 + length / 2 + 0.066), fasciaY, front + 0.224,
        length, 0.069, 0.074, 0xffcf88, light);
    }
  }
  bladeSign(p, b, detail, signs, accent, rail, lower, light);
}

/** Double-sided cabinet over the pavement. */
export function bladeSign(p: BuildingPlacement, b: Batch, detail: Detail, signs?: SignFaces,
    accent = 0x2c3336, rail = 0x3f474a, lower = 4.25, light: 'warm' | 'cool' = 'warm') {
  b.place(p);
  const w = p.width, front = p.depth / 2, style = p.style;
  if (p.height < 7.8 || p.shop?.look !== undefined && p.seed % 5 === 0) return;
  // Cantilevered, double-sided sign cabinets are encountered side-on by passers-by.
  const sx = (p.seed % 2 ? -1 : 1) * (w / 2 - 0.48);
  const sy = lower + 1.49;
  const sz = front + 1.11;
  const bladeH = style === 'modern' ? 3.6 : 3.23;
  for (const j of [-1, 1] as const) {
    if (detail === 0) b.box(sx, sy + j * (bladeH / 2 - 0.31), front + 0.445, 0.094, 0.12, 1.06, rail, 'iron');
    if (detail === 0) b.box(sx, sy + j * (bladeH / 2 - 0.31), front + 0.12, 0.35, 0.32, 0.24, rail, 'iron');
    signs?.face(p, sx + j * 0.127, sy, sz, 0.889, bladeH - 0.084, j);
  }
  b.box(sx, sy, sz, 0.242, bladeH, 0.958, accent, 'iron');
  if (detail !== 2) b.box(sx, sy, sz + 0.488, 0.09, bladeH - 0.13, 0.045, 0xffad71, light);
}

function buildParcel(p: BuildingPlacement, batch: Batch, detail: Detail, signs: SignFaces,
                     colliders?: BuildingCollider[], shops?: ShopAnchor[]) {
  batch.place(p);
  const {width: w, height: h, depth: d, seed} = p;
  const arcade = Math.min(d * 0.42, 2.75);
  const lower = Math.min(h * 0.53, 4.25);
  const solidDepth = d - arcade;
  batch.box(0, lower / 2, -arcade / 2, w, lower, solidDepth, 0x59453a);
  const bays = Math.max(1, Math.round((w - 0.44) / 3.8));
  upperFloors(p, batch, detail, lower, bays);
  colliders?.push({kind: 'shell', ...batch.point(0, -arcade / 2), width: w, depth: solidDepth, yaw: p.yaw, seed});
  if (detail !== 2) emitArcade(p, batch, detail, signs, colliders, shops);
}

/** Shared ground-floor geometry. Mapped blocks provide their own polygonal envelope. */
export function emitArcade(p: BuildingPlacement, batch: Batch, detail: Detail, signs: SignFaces | undefined,
                           colliders?: BuildingCollider[], shops?: ShopAnchor[]) {
  batch.place(p);
  const {width: w, height: h, depth: d, seed} = p;
  const front = d / 2;
  const arcade = Math.min(d * 0.42, 2.75);
  const lower = Math.min(h * 0.53, 4.25);
  const bays = Math.max(1, Math.round((w - 0.44) / 3.8));
  const { style, palette } = treatment(p);
  const arched = style === 'pastel';
  const rise = Math.min(1.62, lower - 2.48);
  shopFront(p, batch, signs, detail, lower, arcade, bays, shops);
  if (!arched) batch.box(0, lower - 0.29, front - 0.18, w, 0.58, 0.59, palette.trim);
  for (let i = 0; i <= bays; i++) {
    const x = (w - 0.44) * (i / bays - 0.5);
    const z = front - 0.29;
    batch.box(x, lower / 2, z, 0.44, lower, 0.52, palette.trim);
    if (arched && i < bays) {
      const span = (w - 0.44) / bays;
      batch.box(x + span / 2, lower - rise / 2, front - 0.25, span, rise, 0.65, palette.trim, detail === 2 ? 'farArch' : 'arch');
      if (detail === 0) batch.box(x + span / 2, lower - 0.19, front + 0.09, 0.26, 0.52, 0.21, palette.wall);
    }
    if (detail === 0) {
      batch.box(x, 0.21, z, 0.51, 0.42, 0.59, 0x897563);
      batch.box(x, lower - (arched ? rise : 0.56), z, 0.62, 0.23, 0.7, palette.trim);
    }
    colliders?.push({kind: 'column', ...batch.point(x, z), width: 0.44, depth: 0.52, yaw: p.yaw, seed});
  }
}

class Cell {
  readonly levels: Group[] = [];
  readonly items: BuildingPlacement[] = [];
  private left = Infinity;
  private right = -Infinity;
  private back = Infinity;
  private front = -Infinity;
  private top = 0;
  private level: Detail = 0;
  private readonly lights: {material: MeshStandardMaterial; power: number; base?: number}[] = [];
  private night = 0;

  add(item: BuildingPlacement) {
    const { x, z, width, depth, height, yaw } = item;
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
    const dx = (width * c + depth * s) / 2;
    const dz = (width * s + depth * c) / 2;
    this.left = Math.min(this.left, x - dx);
    this.right = Math.max(this.right, x + dx);
    this.back = Math.min(this.back, z - dz);
    this.front = Math.max(this.front, z + dz);
    this.top = Math.max(this.top, height);
    this.items.push(item);
  }

  build(parent: Group, colliders: BuildingCollider[], shops: ShopAnchor[], atlas: SignAtlas) {
    for (const detail of [0, 1, 2] as const) {
      const group = new Group();
      const batch = new Batch();
      const signs = new SignFaces(atlas);
      for (const item of this.items) buildParcel(item, batch, detail, signs,
        detail === 0 ? colliders : undefined, detail === 0 ? shops : undefined);
      const faces = signs.mesh();
      if (faces) {
        group.add(faces);
        this.lights.push({material: faces.material, power: 1.72, base: 0.28});
      }
      batch.emit(group, this.lights);
      group.visible = detail === 0;
      this.levels.push(group);
      parent.add(group);
    }
  }

  update(camera: Viewpoint | number, night: number) {
    if (night !== this.night) {
      this.night = night;
      for (const light of this.lights) light.material.emissiveIntensity = (light.base ?? 0) + light.power * night;
    }
    const d = typeof camera === 'number' ? camera : Math.hypot(
      Math.max(this.left - camera.x, 0, camera.x - this.right),
      Math.max(0, (camera.y ?? 0) - this.top),
      Math.max(this.back - camera.z, 0, camera.z - this.front),
    );
    // A short overlap prevents chattering when the camera follows a player at the boundary.
    const near = this.level === 0 ? 47 : 41;
    const far = this.level === 2 ? 118 : 128;
    const next: Detail = d < near ? 0 : d < far ? 1 : 2;
    if (this.level === next) return;
    this.levels[this.level]!.visible = false;
    this.levels[next]!.visible = true;
    this.level = next;
  }
}

function validateParcel(p: BuildingPlacement) {
  const {x,z,width,depth,height,yaw,seed,style,shop} = p;
  if (![x,z,width,depth,height,yaw].every(Number.isFinite) || !Number.isSafeInteger(seed) ||
      width < 2.4 || depth < 3 || height < 5.25 || width > 300 || depth > 300 || height > 600 ||
      Math.abs(x) > 1_000_000 || Math.abs(z) > 1_000_000) throw RangeError('Invalid procedural parcel dimensions or placement');
  if (style !== undefined && !Object.hasOwn(finishesByStyle,style)) throw RangeError('Unknown façade style');
  if (shop && (typeof shop.zh !== 'string' || typeof shop.pt !== 'string' ||
      !shop.zh.trim() || !shop.pt.trim() || shop.zh.length>16 || shop.pt.length>64)) {
    throw RangeError('Invalid bilingual shop name');
  }
}

class StreetBlock extends Group {
  readonly colliders: BuildingCollider[] = [];
  readonly shops: ShopAnchor[] = [];
  private readonly atlas: SignAtlas;
  private readonly cells = new Map<string, Cell>();

  constructor(items: readonly BuildingPlacement[]) {
    super();
    items.forEach(validateParcel);
    this.atlas = new SignAtlas(items);
    for (const item of items) {
      const key = Math.floor(item.x / 64) + '/' + Math.floor(item.z / 64);
      let cell = this.cells.get(key);
      if (!cell) this.cells.set(key, cell = new Cell());
      cell.add(item);
    }
    for (const cell of this.cells.values()) cell.build(this, this.colliders, this.shops, this.atlas);
  }

  update(camera: Viewpoint | number, night01 = 0) {
    const night = Number.isFinite(night01) ? Math.min(1, Math.max(0, night01)) : 0;
    for (const cell of this.cells.values()) cell.update(camera, night);
  }

  dispose() {
    this.traverse(object => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      object.material.dispose();
      if (object instanceof InstancedMesh) object.dispose();
    });
    this.atlas.dispose();
    this.cells.clear();
    this.clear();
  }
}

export function createBuilding(spec: BuildingSpec) {
  return new StreetBlock([{ ...spec, x: 0, z: 0, yaw: 0 }]);
}
export function createStreetBlock(items: readonly BuildingPlacement[]) { return new StreetBlock(items); }
