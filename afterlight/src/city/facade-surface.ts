/** Original tile, glass and interior materials. No street imagery is embedded. */
import {weather} from '../render/weathering.ts'
import {
  BufferGeometry, Color, DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter,
  Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace
} from 'three';

const size = 512;
const unit = 64;
const repeats = size / unit;
function texture(data: Uint8ClampedArray, name: string, srgb: boolean) {
  const map = new DataTexture(new Uint8Array(data.buffer), size, size);
  map.name = name;
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.anisotropy = 4;
  map.generateMipmaps = true;
  if (srgb) map.colorSpace = SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

function buildMaps() {
  const base = new Uint8ClampedArray(size*size*4);
  const lamps = new Uint8ClampedArray(size*size*4);
  const finish = new Uint8ClampedArray(size*size*4);
  let noise = 192179930;
  const next = () => {
    noise ^= noise << 13; noise ^= noise >>> 17; noise ^= noise << 5;
    return noise >>> 0;
  };
  // Eight-by-eight pattern. Use the same dimensions for modeled sill, jamb and transom geometry.
  for(let oy=0;oy<size;oy+=unit) for(let ox=0;ox<size;ox+=unit) {
    const office = ox >= 4*unit && ox < 6*unit;
    const civic = ox >= 6*unit;
    const left = office ? 2 : civic ? 3 : 9;
    const bottom = office ? 6 : civic ? 17 : 13;
    const top = office ? 58 : civic ? 43 : 52;
    const choice = next();
    const occupied = civic ? choice % 21 : choice % 13;
    const tint = (choice >>> 3) % 29;
    const blinds = (choice >>> 9) % 27;
    const curtain = (choice >>> 14) % 11;
    const bright = ((choice >>> 6) % 72) + 154;
    const cast = occupied < 4 ? [1,0.71,0.42] : occupied < 6 ? [0.62,0.87,1] : [0.065,0.095,0.132];
    for(let y=0;y<unit;y++) for(let x=0;x<unit;x++) {
      const i = ((oy+y)*size + ox+x)*4;
      const grain = (next() % 13) - 6;
      const edge = Math.min(x-left,63-left-x,y-bottom,top-y);
      const seam = !office && (x%8 === 0 || y%8 === 0) ? 12 : 0;
      const soot = y >= 59 ? 15 : y < 5 ? 8 : 0;
      const shade = (edge < 0 && edge >= -3 ? 19 : 0) + soot + seam;
      let red=248 + grain - shade, green=248 + grain - shade, blue=242 + grain - shade;
      let relief=164 + grain - seam, rough=219, metal=4, emission=0;
      if (edge >= 0) {
        const frame = edge <= 1 || (civic ? x%15===1 || x%15===2 || y===35 :
          office ? x===31 || x===32 || y===17 : x===30 || x===31 || x===32 || y===40 || y===41);
        if (frame) {
          const value = (edge === 1 || y === 40 || x === 30) ? 148 : 64;
          red=value-9; green=value; blue=value+3;
          relief=193; rough=127; metal=139;
        } else {
          const recess = Math.min(1,edge/5.4);
          const reflection = Math.max(0, y-17) * 1.18;
          const drape = !office && !civic && (x < 10+curtain || x > 54-curtain/2);
          const pulled = blinds > 9 && y > top - (blinds-8);
          const stripe = pulled ? (y%3 ? 26 : 8) : drape ? (x%3 ? 14 : 6) : 0;
          const pane = (37 + tint + reflection + stripe + grain*0.28) * recess;
          red=pane*(office?0.79:0.84); green=pane*(civic?1.49:1.22); blue=pane*(office?1.79:1.38);
          relief=58; rough=pulled ? 114 : office ? 45 : 61; metal=office ? 107 : 64;
          const transmission = pulled ? (y%3 ? 0.55 : 0.34) : drape ? (x%3 ? 0.5 : 0.3) : 1;
          emission=bright * transmission * (0.64 + 0.36*y/52) * recess;
        }
      } else if (y === 0 || y === 1) {
        red=184; green=187; blue=184; relief=209; rough=182;
      } else if (y === 11 && x >= 7 && x <= 56) {
        red=181; green=187; blue=175; relief=172;
      }
      base[i]=red; base[i+1]=green; base[i+2]=blue; base[i+3]=255;
      lamps[i]=emission*cast[0]!; lamps[i+1]=emission*cast[1]!; lamps[i+2]=emission*cast[2]!; lamps[i+3]=255;
      // R = height, G = perceptual roughness, B = metallic coverage.
      finish[i]=relief; finish[i+1]=rough; finish[i+2]=metal; finish[i+3]=255;
    }
  }
  return {
    map: texture(base, 'Ceramic tile, glazing and painted metal', true),
    emissiveMap: texture(lamps, 'Deterministic apartment interiors', true),
    finish: texture(finish, 'Wall height, roughness and metalness', false),
  };
}

let shared: ReturnType<typeof buildMaps> | undefined;
let references = 0;
function acquireMaterial() {
  const maps = shared ??= buildMaps();
  references++;
  const material = new MeshStandardMaterial({
    map:maps.map, emissiveMap:maps.emissiveMap, bumpMap:maps.finish, bumpScale:0.036,
    roughnessMap:maps.finish, metalnessMap:maps.finish, roughness:1, metalness:0.43,
    emissive:0xffffff, emissiveIntensity:0.028, vertexColors:true,
  });
  weather(material,.55);
  function release() {
    material.removeEventListener('dispose',release);
    if (--references === 0) {
      maps.map.dispose();
      maps.emissiveMap.dispose();
      maps.finish.dispose();
      shared = undefined;
    }
  }
  material.addEventListener('dispose', release);
  return material;
}

export interface Elevation {
  x:number; z:number; c:number; s:number; width:number; top:number; seed:number; joined?:boolean;
}
export class FacadeSheets {
  get count(){return this.indices.length}
  get arrays(){return {position:this.positions,uv:this.uv,color:this.colors,index:this.indices}}
  private readonly positions: number[] = [];
  private readonly uv: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly color = new Color();

  panel(f: Elevation, bottom: number, columns: number, rows: number, tint: number,
        style: 'civic'|'office'|'residential') {
    const color = this.color.setHex(tint);
    const start = style === 'office' ? 4 : style === 'civic' ? 6 : 0;
    const choices = style === 'residential' ? 4 : 2;
    for(let col=0; col<columns; col++) {
      const first = this.positions.length / 3;
      const u0 = start + (((f.seed >>> 4) + col) % choices);
      const v0 = ((f.seed >>> 9) + col*3) % repeats;
      for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]] as const) {
        const offset = ((col+u)/columns-0.5) * f.width;
        this.positions.push(f.x+f.c*offset, v ? f.top : bottom, f.z-f.s*offset);
        this.colors.push(color.r,color.g,color.b);
        this.uv.push((u0 + u)/repeats,(v0 + v*rows)/repeats);
      }
      this.indices.push(first,first+1,first+2,first,first+2,first+3);
    }
  }

  mesh() {
    if (!this.indices.length) return;
    const geometry = new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(this.positions,3));
    geometry.setAttribute('uv',new Float32BufferAttribute(this.uv,2));
    geometry.setAttribute('color',new Float32BufferAttribute(this.colors,3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry,acquireMaterial());
    mesh.name = 'Projected masonry and glazed elevations';
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}
