/** Original fictional shops. The only raster content is lettering on modeled sign cabinets. */
import {drain} from '../world/steps.ts';
import {weather} from '../render/weathering.ts'
import {
  BufferGeometry, CanvasTexture, Group, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace
} from 'three';

export type ShopName = { zh: string; pt: string;
  /** Lettering of a street shop: style, what it offers, its number, and how wide the board is for its height. */
  look?: number; services?: string[]; tel?: string; wide?: number };
export interface ShopAnchor extends ShopName {
  x: number;
  z: number;
  yaw: number;
  seed: number;
  /** What it sells and the clear places against its front, away from the door. */
  front?: {trade:string; shut:boolean; spots:{x:number;z:number}[]};
}
const shopNames: ShopName[] = [
  { zh: '潮聲茶行', pt: 'CHÁ DA MARÉ' },
  { zh: '夜帆旅店', pt: 'PENSÃO VELA' },
  { zh: '藍橋冰室', pt: 'CAFÉ PONTE AZUL' },
  { zh: '晴灣花店', pt: 'FLORES DA BAÍA' },
  { zh: '微光影室', pt: 'FOTO LUZ SUAVE' },
  { zh: '海月麵家', pt: 'MASSAS LUA DO MAR' },
  { zh: '雨巷書局', pt: 'LIVRARIA DA CHUVA' },
  { zh: '白沙餅店', pt: 'PADARIA AREIA BRANCA' },
  { zh: '星渡電器', pt: 'ELECTRO ESTRELA' },
  { zh: '燈河琴行', pt: 'MÚSICA DO RIO' },
  { zh: '曉嶼果欄', pt: 'FRUTA DA ILHA' },
  { zh: '赤灣車房', pt: 'OFICINA DA BAÍA' },
];
const colors = [
  ['#073830', '#7fffe6', '#fff2c4'], ['#4b1033', '#ff6883', '#ffefcb'],
  ['#092344', '#6fcfff', '#f7eed4'], ['#522110', '#ffae62', '#fff3c7'],
  ['#711b24', '#ffbf69', '#fff3d8'], ['#162c3a', '#83ffea', '#ffa285'],
] as const;

export function shopFor(p: {shop?: ShopName; seed: number}) {
  return p.shop ?? shopNames[Math.abs(p.seed) % shopNames.length]!;
}

function identity(p: {shop?: ShopName; seed: number}) {
  const shop = shopFor(p);
  return shop.look === undefined ? JSON.stringify([shop.zh, shop.pt]) : shop.zh + '/' + (shop.wide ?? 0).toFixed(1);
}

const tileW = 512, tileH = 224;
const font = '"PingFang TC", "Noto Sans TC", "Heiti TC", sans-serif';
type Board = { ground: string; band: string; face: string; pt: string; small: string; edge?: string; glow?: boolean };
export const boards: Board[] = [
  { ground:'#ffffff', band:'#1f7a45', face:'#d3221c', pt:'#1f7a45', small:'#ffffff' },
  { ground:'#22101f', band:'#22101f', face:'#ff5fa8', pt:'#7fe9ff', small:'#ffd36a', edge:'#ff4f9d', glow:true },
  { ground:'#f6f2e4', band:'#24508f', face:'#24508f', pt:'#c4362c', small:'#ffffff' },
  { ground:'#17130f', band:'#17130f', face:'#e8bd5b', pt:'#d9cba6', small:'#d9cba6', edge:'#a8823a' },
  { ground:'#b8231d', band:'#8f1712', face:'#ffffff', pt:'#ffe27a', small:'#ffe27a' },
  { ground:'#f2c21b', band:'#c4241c', face:'#c4241c', pt:'#2a2118', small:'#ffffff' },
  { ground:'#0d5ea6', band:'#083b6c', face:'#ffffff', pt:'#bfe3ff', small:'#dff1ff' },
  { ground:'#6b4527', band:'#4c2f19', face:'#f6e7c4', pt:'#e9c98d', small:'#e9d9b4', edge:'#3a2312' },
  { ground:'#156b52', band:'#0d4836', face:'#f8edc9', pt:'#f8edc9', small:'#f3d37b' },
  { ground:'#e9e4da', band:'#e9e4da', face:'#2b2b2b', pt:'#8a4a34', small:'#6b665c' },
  { ground:'#101c33', band:'#101c33', face:'#6fe6ff', pt:'#ff9a4d', small:'#c9f5ff', edge:'#39c7e8', glow:true },
  { ground:'#e86f2a', band:'#9b3d10', face:'#fff8e8', pt:'#fff0cf', small:'#ffe7b8' },
  { ground:'#f7d7dc', band:'#b8436a', face:'#b8436a', pt:'#6d2a45', small:'#ffffff' },
  { ground:'#5a1a4a', band:'#3f1033', face:'#ffe9a6', pt:'#ffd0f0', small:'#ffe9a6' },
];
/** A painted, printed or neon board at its true proportions, so wide shops do not get stretched type. */
function paintBoard(ctx: CanvasRenderingContext2D, shop: ShopName, index: number, columns: number) {
  const b = boards[shop.look! % boards.length]!, wide = (shop.wide ?? 4.7) * 100, glyphs = Array.from(shop.zh);
  const put = (s: string, x: number, y: number, px: number, fill: string, max?: number, family = font) => {
    ctx.font = 'bold ' + px + 'px ' + family; ctx.fillStyle = fill; ctx.fillText(s, x, y, max);
  };
  ctx.save();
  ctx.translate((index % columns) * tileW, Math.floor(index / columns) * tileH);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = b.ground; ctx.fillRect(0, 0, tileW, tileH);
  ctx.save();
  ctx.scale(tileW / wide, tileH / 200);
  ctx.fillStyle = b.band; ctx.fillRect(0, 74, wide, 26);
  if (b.glow) { ctx.shadowColor = b.face; ctx.shadowBlur = 9; }
  if (b.edge) { ctx.strokeStyle = b.edge; ctx.lineWidth = 2.4; ctx.strokeRect(5, 5, wide - 10, 90); if (b.glow) { ctx.strokeStyle = b.pt; ctx.strokeRect(10, 10, wide - 20, 62); } }
  // A roundel with the first character, then the name, then the Portuguese line.
  const px = glyphs.length > 5 ? 46 : 56, gap = px * 1.08, span = gap * glyphs.length, badge = wide > span + 170;
  const cx = wide / 2 + (badge ? 34 : 0);
  if (badge) {
    ctx.beginPath(); ctx.arc(cx - span / 2 - 40, 38, 29, 0, Math.PI * 2);
    if (b.glow) { ctx.strokeStyle = b.pt; ctx.lineWidth = 3; ctx.stroke(); } else { ctx.fillStyle = b.face; ctx.fill(); }
    put(glyphs[0]!, cx - span / 2 - 40, 40, 38, b.glow ? b.pt : b.ground);
  }
  glyphs.forEach((g, i) => put(g, cx + gap * (i + 0.5 - glyphs.length / 2), 40, px, b.face, gap));
  const words = shop.services ?? [], tel = shop.tel ?? '';
  const roomy = wide > 520;
  const line = b.glow ? 83 : 87;
  put(shop.pt, roomy ? wide * 0.27 : wide / 2, line, 16, b.small, wide * (roomy ? 0.44 : 0.92), 'Arial, sans-serif');
  if (roomy) put(words.join(' · ') + '   ' + tel, wide * 0.74, line, 17, b.small, wide * 0.46);
  ctx.restore();
  // Blade sign, read downwards.
  ctx.translate(0, tileH); ctx.rotate(-Math.PI / 2);
  if (b.glow) { ctx.shadowColor = b.face; ctx.shadowBlur = 7; }
  ctx.fillStyle = b.band; ctx.fillRect(0, tileW - 74, 112, 74);
  if (b.edge) { ctx.strokeStyle = b.edge; ctx.lineWidth = 4; ctx.strokeRect(6, 7, 100, tileW - 14); }
  const room = tileW - 96, dy = room / glyphs.length;
  glyphs.forEach((g, i) => put(g, 56, 16 + dy * (i + 0.5), Math.min(86, dy * 0.98), b.face, 96));
  put(words[0] ?? '', 56, tileW - 48, 30, b.small, 96); put(tel, 56, tileW - 18, 17, b.small, 98, 'Arial, sans-serif');
  ctx.restore();
}
function paint(ctx: CanvasRenderingContext2D, shop: ShopName, index: number, columns: number) {
  if (shop.look !== undefined) { paintBoard(ctx, shop, index, columns); return; }
  const palette = Array.from(shop.zh).reduce((n,ch)=>n+ch.charCodeAt(0),0) % colors.length;
  const [ink, edge, face] = colors[palette]!;
  ctx.save();
  ctx.translate((index % columns) * tileW, Math.floor(index / columns) * tileH);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, tileW, tileH);
  ctx.lineWidth = 3;
  ctx.strokeStyle = edge;
  ctx.fillStyle = face;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = edge;
  ctx.shadowBlur = 5;
  ctx.strokeRect(7, 7, 498, 98);
  const glyphs = Array.from(shop.zh);
  ctx.font = 'bold 53px ' + font;
  const dx = Math.min(81, 440 / Math.max(1, glyphs.length));
  glyphs.forEach((glyph, i) => ctx.fillText(glyph, 256 + dx * (i + 0.5 - glyphs.length / 2), 41, dx * 0.94));
  ctx.font = 'bold 21px Arial, sans-serif';
  ctx.fillStyle = edge;
  ctx.fillText(shop.pt.toUpperCase(), 256, 84, 444);
  for (const x of [27, 485]) {
    ctx.beginPath();
    ctx.arc(x, 55, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }
  // The second strip is rotated so both faces can read downwards along the street.
  ctx.translate(0, tileH);
  ctx.rotate(-Math.PI / 2);
  ctx.strokeRect(6, 8, 100, 496);
  ctx.font = 'bold 84px ' + font;
  ctx.fillStyle = face;
  const dy = 447 / Math.max(1, glyphs.length);
  glyphs.forEach((glyph, i) => ctx.fillText(glyph, 56, 32 + dy * (i + 0.5), Math.min(88, dy)));
  ctx.restore();
}

// Adjacent streaming cells overlap for one frame. Keep their lettering and GPU upload stable.
let stockAtlas: CanvasTexture | undefined;
let stockReferences = 0;

export class SignAtlas {
  private image?: CanvasTexture;
  private readonly stock: boolean;
  get texture() { return this.image; }
  private readonly slots = new Map<string, number>();
  private readonly columns: number;
  private readonly rows: number;

  /** Size is the share of full resolution: a district's worth of boards is kept small. */
  constructor(items: readonly {shop?: ShopName; seed: number}[], size = 1, staged = false) {
    this.work = this.letter(items.length > 0, size);
    this.stock = items.length > 0 && items.every(p=>p.shop === undefined);
    const names: ShopName[] = [];
    const catalog = this.stock ? shopNames.map((shop,seed)=>({shop,seed})) : items;
    for (const p of catalog) {
      const key = identity(p);
      if (!this.slots.has(key)) {
        this.slots.set(key, names.length);
        names.push(shopFor(p));
      }
    }
    this.columns = Math.min(size < 1 ? 16 : 4, Math.max(1, Math.ceil(Math.sqrt(names.length / 2))));
    this.rows = Math.ceil(names.length / this.columns);
    this.names = names;
    if (!staged) drain(this.work);
  }
  /** Paints the boards a handful at a time. */
  readonly work: Generator<void,void>;
  private names: ShopName[] = [];
  private *letter(any: boolean, size: number): Generator<void,void> {
    const names = this.names;
    if (!any || names.length === 0 || typeof document === 'undefined') return;
    if (this.stock && stockAtlas) {
      stockReferences++;
      this.image = stockAtlas;
      return;
    }
    // A crowded old quarter gets smaller lettering; the boards close by are drawn in full anyway.
    if (size < 1) size = Math.min(size, 4096 / (this.rows * tileH));
    if (this.rows * tileH * size > 4096.5) throw new RangeError('Partition shops into smaller streaming blocks.');
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(this.columns * tileW * size);
    canvas.height = Math.round(this.rows * tileH * size);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('A 2D context is required for local shop lettering.');
    ctx.scale(size, size);
    for (const [index,name] of names.entries()) {
      paint(ctx, name, index, this.columns);
      if (index % 2 === 1) yield;
    }
    const texture = this.image = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    texture.name = 'Original shop lettering';
    if (this.stock) {
      stockReferences++;
      stockAtlas = texture;
    }
  }

  dispose() {
    this.slots.clear();
    if (!this.image) return;
    if (!this.stock || --stockReferences === 0) {
      this.image.dispose();
      if (this.stock) stockAtlas = undefined;
    }
    this.image = undefined;
  }

  tile(p: {shop?: ShopName; seed: number}, u: number, v: number, vertical: boolean) {
    const index = this.slots.get(identity(p))!;
    const left = index % this.columns;
    const top = Math.floor(index / this.columns);
    // CanvasTexture has flipY enabled. Inset UVs keep neighboring signs out of the border.
    const tx = (vertical ? 1 - v : u) * (tileW - 6) + 3;
    const ty = (vertical ? tileH / 2 : 0) + (vertical ? 1 - u : 1 - v) * (tileH / 2 - 6) + 3;
    return [(left + tx / tileW) / this.columns, 1 - (top + ty / tileH) / this.rows];
  }
}

type Placed = {shop?: ShopName; seed: number; x: number; z: number; yaw: number};
export class SignFaces {
  private readonly positions: number[] = [];
  private readonly uv: number[] = [];
  private readonly indices: number[] = [];
  private readonly atlas: SignAtlas;
  constructor(atlas: SignAtlas) { this.atlas = atlas; }
  /** Every board laid so far, for a sharper copy close to the viewer. */
  readonly boards = new Map<Placed, [number, number, number, number, number, 0 | 1 | -1][]>();

  face(p: Placed,
       x: number, y: number, z: number, width: number, height: number, direction: 0 | 1 | -1) {
    if (p.shop?.look !== undefined) {
      let list = this.boards.get(p);
      if (!list) this.boards.set(p, list = []);
      list.push([x, y, z, width, height, direction]);
    }
    if (!this.atlas.texture) return;
    const first = this.positions.length / 3;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    for (const [u, v] of [[0,0], [1,0], [1,1], [0,1]] as const) {
      const lx = x + (direction ? 0 : (u - 0.5) * width);
      const lz = z - direction * (u - 0.5) * width;
      this.positions.push(p.x + lx*c + lz*s, y + (v - 0.5)*height, p.z - lx*s + lz*c);
      this.uv.push(...this.atlas.tile(p, u, v, direction !== 0));
    }
    this.indices.push(first, first+1, first+2, first, first+2, first+3);
  }

  mesh() {
    if (!this.indices.length || !this.atlas.texture) return;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    const texture = this.atlas.texture;
    const material = new MeshStandardMaterial({map: texture, emissiveMap: texture,
      emissive: 0xffffff, emissiveIntensity: 0.28, roughness:0.49, metalness:0.045});
    weather(material,.4,0);
    const mesh = new Mesh(geometry, material);
    mesh.name = 'Bilingual shop fascia and blade signs';
    return mesh;
  }
}

/** Full-size lettering for the few shops close enough to be read. One board
 * at most is painted in a frame, just in front of its small copy. */
export class NearSigns extends Group {
  private readonly all: SignFaces['boards'];
  private readonly shown = new Map<Placed, {mesh: Mesh<BufferGeometry, MeshStandardMaterial>; atlas: SignAtlas}>();
  private night = 0;
  private readonly most = 12;
  constructor(all: SignFaces['boards']) { super(); this.all = all; this.name = 'Lettering close by'; }
  update(camera: {x: number; z: number}, night: number) {
    if (night !== this.night) {
      this.night = night;
      for (const {mesh} of this.shown.values()) mesh.material.emissiveIntensity = 0.28 + 1.72 * night;
    }
    const near: [number, Placed][] = [];
    for (const p of this.all.keys()) {
      const d = Math.hypot(p.x - camera.x, p.z - camera.z);
      if (d < 46) near.push([this.shown.has(p) ? d - 5 : d, p]);
    }
    near.sort((a, b) => a[0] - b[0]);
    near.length = Math.min(near.length, this.most);
    const keep = new Set(near.map(n => n[1]));
    for (const p of this.shown.keys()) if (!keep.has(p)) this.drop(p);
    const next = near.find(n => !this.shown.has(n[1]))?.[1];
    if (!next) return;
    const atlas = new SignAtlas([next]), faces = new SignFaces(atlas);
    for (const [x, y, z, w, h, side] of this.all.get(next)!) faces.face(next, x + side * 0.012, y, side ? z : z + 0.012, w, h, side);
    const mesh = faces.mesh();
    if (!mesh) { atlas.dispose(); return; }
    mesh.material.emissiveIntensity = 0.28 + 1.72 * this.night;
    this.shown.set(next, {mesh, atlas});
    this.add(mesh);
  }
  private drop(p: Placed) {
    const {mesh, atlas} = this.shown.get(p)!;
    this.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); atlas.dispose(); this.shown.delete(p);
  }
  release() { for (const p of [...this.shown.keys()]) this.drop(p); }
}
