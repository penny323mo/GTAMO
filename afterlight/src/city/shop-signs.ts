/** Original fictional shops. The only raster content is lettering on modeled sign cabinets. */
import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace
} from 'three';

export type ShopName = { zh: string; pt: string };
export interface ShopAnchor extends ShopName {
  x: number;
  z: number;
  yaw: number;
  seed: number;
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
  return JSON.stringify([shop.zh, shop.pt]);
}

const tileW = 512, tileH = 224;
const font = '"PingFang TC", "Noto Sans TC", "Heiti TC", sans-serif';
function paint(ctx: CanvasRenderingContext2D, shop: ShopName, index: number, columns: number) {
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

  constructor(items: readonly {shop?: ShopName; seed: number}[]) {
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
    this.columns = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(names.length / 2))));
    this.rows = Math.ceil(names.length / this.columns);
    if (names.length === 0 || typeof document === 'undefined') return;
    if (this.stock && stockAtlas) {
      stockReferences++;
      this.image = stockAtlas;
      return;
    }
    if (this.rows * tileH > 4096) throw new RangeError('Partition shops into smaller streaming blocks.');
    const canvas = document.createElement('canvas');
    canvas.width = this.columns * tileW;
    canvas.height = this.rows * tileH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('A 2D context is required for local shop lettering.');
    names.forEach((name, index) => paint(ctx, name, index, this.columns));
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

export class SignFaces {
  private readonly positions: number[] = [];
  private readonly uv: number[] = [];
  private readonly indices: number[] = [];
  private readonly atlas: SignAtlas;
  constructor(atlas: SignAtlas) { this.atlas = atlas; }

  face(p: {shop?: ShopName; seed: number; x: number; z: number; yaw: number},
       x: number, y: number, z: number, width: number, height: number, direction: 0 | 1 | -1) {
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
    const mesh = new Mesh(geometry, material);
    mesh.name = 'Bilingual shop fascia and blade signs';
    return mesh;
  }
}
