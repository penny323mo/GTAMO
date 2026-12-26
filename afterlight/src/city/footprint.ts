/**
 * Continuous world geometry from projected OSM contours. Maps supply outlines and
 * some heights. The architectural details and shop identities are original estimates.
 */
import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial,
  ShapeUtils, Vector2,
} from 'three';
import { Batch, ComponentPool, balcony, condenser, emitArcade, sample, type BuildingCollider, type BuildingPlacement, type Detail, type PackedPart } from './architecture.ts';
import { SignAtlas, SignFaces, type ShopAnchor } from './shop-signs.ts';
import { FacadeSheets } from './facade-surface.ts';

type Point = [number, number];
type Camera = { x: number; z: number; y?: number };
export interface MappedBuilding {
  id: number;
  points: readonly (readonly [number, number])[];
  height: number | null;
  base?: number;
  levels?: number | null;
  zh?: string;
  kind?: string;
  heightSource?: 'height' | 'levels' | 'unknown';
}
export interface MappedRoad {
  points: readonly (readonly [number, number])[];
  width?: number;
  kind?: string;
  layer?: number;
  bridge?: boolean;
  tunnel?: boolean;
}
/** A shell stores its absolute roof height. Collision segments store the vertical extent expected by Rapier. */
export interface MappedCollider extends BuildingCollider {
  id: number;
  /** Ground polygon for solids, rotated rectangle for colliders. */
  points: Point[];
  base: number;
  mappedBase: number;
  podiumId?: number;
  height: number;
  heightSource: 'height' | 'levels' | 'estimated';
}

function area2(points: Point[]) {
  let sum = 0;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, az] = points[j]!, [bx, bz] = points[i]!;
    sum += ax * bz - az * bx;
  }
  return sum;
}

function normalize(item: MappedBuilding): MappedCollider {
  const points: Point[] = [];
  for (const [x, z] of item.points) {
    if (!Number.isFinite(x + z)) throw RangeError('Invalid projected footprint coordinates');
    const last = points.at(-1);
    if (!last || x !== last[0] || z !== last[1]) points.push([x,z]);
  }
  if (points.length > 1 && points[0]![0] === points.at(-1)![0] && points[0]![1] === points.at(-1)![1]) points.pop();
  const area = area2(points);
  if (points.length < 3 || Math.abs(area) < 0.001) throw RangeError('A building requires a non-degenerate ring');
  // Winding is clockwise in XZ. The outer normal of any edge is then (-dz, dx).
  if (area > 0) points.reverse();
  const xs = points.map(v => v[0]), zs = points.map(v => v[1]);
  const left = Math.min(...xs), right = Math.max(...xs);
  const back = Math.min(...zs), front = Math.max(...zs);
  const base = item.base ?? 0;
  const levels = item.levels;
  const estimate = item.kind === 'roof' ? 4.2 : item.kind === 'house' ? 8.6 : 10.8 + Math.abs(item.id % 4) * 3.1;
  const height = item.height ?? (levels ? base + levels * 3.2 : base + estimate);
  const heightSource = item.height === null ? (levels ? 'levels' : 'estimated')
    : item.heightSource === 'levels' ? 'levels' : 'height';
  if (!Number.isSafeInteger(item.id) || !Number.isFinite(base + height) || height <= base || height - base > 600) {
    throw RangeError('Invalid building identity or vertical extent');
  }
  return {
    id:item.id, kind:'shell', x:(left + right)/2, z:(back + front)/2, width:right-left, depth:front-back,
    yaw:0, seed:item.id, base, mappedBase:base, height, heightSource, points,
  };
}

/** One indexed buffer for solid walls, soffits and triangulated roofs in a streaming block. */
class Envelope {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly indices: number[] = [];
  private readonly color = new Color();

  private vertex(x: number, y: number, z: number, color: number) {
    this.color.setHex(color);
    this.positions.push(x, y, z);
    this.colors.push(this.color.r, this.color.g, this.color.b);
  }
  cap(ring: Point[], y: number, upward: boolean, color: number) {
    const first = this.positions.length / 3;
    const contour = ring.map(([x,z]) => new Vector2(x,z));
    for (const [x,z] of ring) this.vertex(x, y, z, color);
    for (const triangle of ShapeUtils.triangulateShape(contour, [])) {
      const a = triangle[0]!, b = triangle[1]!, c = triangle[2]!;
      const turn = area2([ring[a]!,ring[b]!,ring[c]!]);
      const reverse = (turn > 0) === upward;
      this.indices.push(first + a, first + (reverse ? c : b), first + (reverse ? b : c));
    }
  }
  wall(a: Point, b: Point, base: number, top: number, color: number) {
    const [ax, az] = a, [bx, bz] = b;
    const at = this.positions.length / 3;
    this.vertex(ax, base, az, color);
    this.vertex(bx, base, bz, color);
    this.vertex(bx, top, bz, color);
    this.vertex(ax, top, az, color);
    this.indices.push(at, at+1, at+2, at, at+2, at+3);
  }
  walls(ring: Point[], base: number, top: number, color: number) {
    for (let i = 0; i < ring.length; i++) {
      this.wall(ring[i]!, ring[(i+1)%ring.length]!, base, top, color);
    }
  }
  mesh() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setIndex(this.indices);
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    const material = new MeshStandardMaterial({vertexColors:true, roughness:0.87, metalness:0.025});
    const mesh = new Mesh(geometry, material);
    mesh.name = 'Mapped building envelopes';
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

type RoadEdge = { ax:number; az:number; dx:number; dz:number; length:number; half:number };
type Face = {
  x:number; z:number; width:number; c:number; s:number; yaw:number;
  y:number; top:number; seed:number; street:boolean; shop?:BuildingPlacement;
};
type Parcel = {
  source: MappedBuilding; solid: MappedCollider; roof: Point[]; faces: Face[];
  shops: BuildingPlacement[]; civic:boolean; color:number;
};

function insideOrNear([x,z]: Point, ring: Point[], epsilon = 0) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j]!, [bx, bz] = ring[i]!;
    if ((az>z)!==(bz>z) && x < (bx-ax)*(z-az)/(bz-az)+ax) inside = !inside;
    if (epsilon > 0) {
      const dx=bx-ax, dz=bz-az;
      const t = Math.min(1,Math.max(0, ((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz || 1)));
      if ((x-ax-dx*t)**2 + (z-az-dz*t)**2 <= epsilon*epsilon) return true;
    }
  }
  return inside;
}

function roadEdges(roads: readonly MappedRoad[]): RoadEdge[] {
  const edges: RoadEdge[] = [];
  for (const road of roads) {
    if (road.tunnel || road.bridge || (road.layer ?? 0) !== 0 ||
        ['construction','proposed','motorway','motorway_link'].includes(road.kind ?? '')) continue;
    for (let i = 1; i < road.points.length; i++) {
      const [ax, az] = road.points[i-1]!, [bx,bz] = road.points[i]!;
      const dx=bx-ax, dz=bz-az, length=Math.hypot(dx,dz);
      if (length < 0.02) continue;
      edges.push({ax,az,dx:dx/length,dz:dz/length,length,half:(road.width??6)/2});
    }
  }
  return edges;
}

function facesStreet(x:number, z:number, c:number, s:number, roads: RoadEdge[]) {
  for (const road of roads) {
    if (Math.abs(c*road.dx - s*road.dz) < 0.6) continue;
    const t = Math.min(road.length,Math.max(0,(x-road.ax)*road.dx+(z-road.az)*road.dz));
    const dx=road.ax + road.dx*t - x, dz=road.az + road.dz*t - z;
    const forward = dx*s + dz*c;
    if (forward < road.half + 0.72 || forward > road.half + 19) continue;
    if (Math.abs(dx*c-dz*s) <= forward * 0.63) return true;
  }
  return false;
}

function covers(outer: MappedCollider, inner: MappedCollider) {
  const epsilon = 0.36;
  if (Math.abs(inner.x-outer.x) + inner.width/2 > outer.width/2 + epsilon ||
      Math.abs(inner.z-outer.z) + inner.depth/2 > outer.depth/2 + epsilon) return false;
  return inner.points.every((p,i) => {
    const next = inner.points[(i+1)%inner.points.length]!;
    return insideOrNear(p, outer.points, epsilon) &&
      insideOrNear([(p[0]+next[0])/2, (p[1]+next[1])/2], outer.points, epsilon);
  });
}

function findPodiums(solids: MappedCollider[]) {
  // A lower outline can represent the podium beneath several separately mapped towers.
  // Keep the supplied base alongside this inferred rendering and collision elevation.
  for (const tower of solids) {
    if (tower.mappedBase > 0 || tower.height < 16) continue;
    for (const lower of solids) {
      if (tower === lower || lower.height < 4 || lower.height > 23 || lower.height + 5 >= tower.height ||
          lower.height <= tower.base || lower.mappedBase > 0 || !covers(lower,tower)) continue;
      tower.base = lower.height;
      tower.podiumId = lower.id;
    }
  }
}

function boxRing(beam: BuildingCollider): Point[] {
  const {x,z,width,depth,yaw} = beam;
  const c=Math.cos(yaw), s=Math.sin(yaw);
  return [[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j]) => {
    const u=i!*width/2, v=j!*depth/2;
    return [x+c*u+s*v, z-s*u+c*v];
  });
}

function collisionWalls(out: MappedCollider[], solid: MappedCollider, ring: Point[], base: number, top: number) {
  for (let i=0;i<ring.length;i++) {
    const [ax,az] = ring[i]!, [bx,bz] = ring[(i+1)%ring.length]!;
    const dx=bx-ax, dz=bz-az, length=Math.hypot(dx,dz);
    if (length < 0.002) continue;
    // Keep the 14 cm wall just inside the mapped edge, with a small overlap at corners.
    const yaw=Math.atan2(-dz,dx);
    const segment = {...solid, x:(ax+bx)/2 - Math.sin(yaw)*0.06,
      z:(az+bz)/2 - Math.cos(yaw)*0.06, width:length+0.065, depth:0.14, yaw, base, height:top-base};
    segment.points = boxRing(segment);
    out.push(segment);
  }
}

function at(face: Face, u: number, v: number): Point {
  return [face.x + u * face.c + v * face.s, face.z - u * face.s + v * face.c];
}
const arcadeDepth = 2.75;
const shopHeight = 4.25;
const canTrade = new Set(['yes', 'commercial', 'residential', 'apartments', 'retail', 'office', 'hotel', 'building']);
const civicUse = /文化|博物|教科文|陳列|學校|醫院|醫療|警察|政府|消防|學院|教堂|紀念館/;

function layout(source: MappedBuilding, solid: MappedCollider, all: MappedCollider[], roads: RoadEdge[]): Parcel {
  const roof = solid.points;
  const ring: Point[] = [], faces:Face[] = [], shops:BuildingPlacement[] = [];
  const civic = !canTrade.has(source.kind ?? 'yes') || civicUse.test(source.zh ?? '');
  const allow = !civic && solid.base === 0 && solid.height >= 8.2;
  const neighbors = all.filter(other => other.id !== solid.id &&
    Math.abs(other.x-solid.x) < (solid.width+other.width)/2 + 5 &&
    Math.abs(other.z-solid.z) < (solid.depth+other.depth)/2 + 5);
  const color = (civic ? [0xebd5ac,0xd3d8ce,0xe5c7a6] : solid.height > 67 ? [0x8d9fa5,0xb5bfc0,0x7b929f] :
    [0xbac7bf,0xdabd9f,0xd4cdbd,0xc7bab6,0xe0c79d,0xb1c3cb])[Math.abs(solid.id) % (civic || solid.height > 67 ? 3 : 6)]!;
  for(let i=0;i<roof.length;i++){
    const a = roof[i]!, b = roof[(i+1) % roof.length]!;
    ring.push(a);
    const dx = b[0]-a[0], dz = b[1]-a[1], length = Math.hypot(dx,dz);
    if (length < 0.0001) continue;
    const c=dx/length, s=-dz/length, yaw=Math.atan2(s,c);
    // Subdivide long parcels into separately readable storefronts while keeping the parent ring intact.
    const pieces = Math.max(1, Math.round(length / 12.5));
    const width = length / pieces;
    for (let part = 0; part < pieces; part++) {
      const along=(part + 0.5)*width;
      const x=a[0]+c*along,z=a[1]-s*along;
      const street = facesStreet(x,z,c,s,roads);
      const seed = sample(solid.id, i, part);
      const face: Face = {x,z,width,c,s,yaw,y:solid.base,top:solid.height,seed,street};
      faces.push(face);
      const exposed = at(face,0,0.25);
      for (const neighbor of neighbors) {
        if (neighbor.base <= face.y + 0.5 && neighbor.height > face.y &&
            insideOrNear(exposed, neighbor.points)) face.y = Math.min(solid.height,neighbor.height);
      }
      if (!allow || !street || face.y > 0 || width < 6.2) continue;
      // Inset both ends near corners to keep perpendicular recesses from intersecting.
      const l = -width/2 + (part === 0 ? Math.min(width*0.22, 2.92) : 0.12);
      const r = width/2 - (part === pieces-1 ? Math.min(width*0.22, 2.92) : 0.12);
      if (r-l < 4) continue;
      const back = [l,(l+r)/2,r].map(u=>at(face,u,-arcadeDepth));
      if (back.some(q=>!insideOrNear(q,roof))) continue;
      const outer = [l+0.25,(l+r)*0.5,r-0.25].map(u=>at(face,u,1.05));
      if (neighbors.some(n=>n.base<2.1 && outer.some(q=>insideOrNear(q,n.points)))) continue;
      const [ox,oz] = at(face,(l+r)/2,-4);
      const style = (['tenement','arcade','modern','tenement','pastel'] as const)[seed%5]!;
      face.shop = {x:ox,z:oz,yaw,depth:8,width:r-l,height:solid.height,seed,style};
      shops.push(face.shop);
      ring.push(at(face,l,0), back[0]!, back[2]!, at(face,r,0));
    }
  }
  solid.points = ring;
  return {source,solid,roof,faces,shops,civic,color};
}

function floorGrid(parcel: Parcel, face: Face) {
  const {source,solid,shops} = parcel;
  const bottom = shops.length ? shopHeight : solid.base;
  const height = solid.height - bottom;
  const raw = source.levels ? (solid.height-solid.mappedBase) / source.levels : 0;
  const average = raw > 2.45 && raw < 5.2 ? raw : parcel.civic ? 3.85 : 3.25;
  const rows = Math.max(1, Math.round(height / average));
  const columns = Math.max(1, Math.round(face.width / (source.kind === 'office' ? 2.75 : 3.38)));
  return {bottom, rows, columns, step:height/rows, span:face.width/columns};
}

function elevations(parcel: Parcel, envelope: Envelope, sheets: FacadeSheets) {
  for (const face of parcel.faces) {
    const {bottom, rows, columns} = floorGrid(parcel,face);
    if (face.width < 1.68 || face.top-bottom < 2.12 || face.y >= face.top - 0.25) {
      envelope.wall(at(face,-face.width/2,0),at(face,face.width/2,0),bottom,face.top,parcel.color);
    } else {
      sheets.panel(face,bottom,columns,rows,parcel.color);
    }
  }
}

function outdoorAwning(b: Batch, shop: BuildingPlacement) {
  const x = 0, z = shop.depth / 2;
  const width = Math.min(shop.width - 0.28, 7.8);
  const colored = [0x1f7066,0x9b423a,0xb56932,0x365977][(shop.seed>>>8)%4]!;
  const strips = Math.max(5,Math.round(width/0.47));
  b.place(shop);
  for (let i=0;i<strips;i++) {
    const cx = x + (i+0.5-strips/2)*width/strips;
    const tint = (i%3) ? colored : 0xe8d5ac;
    b.box(cx,3.215,z+0.58,width/strips+0.004,0.053,1.33,tint,'masonry',0,0.244);
    b.box(cx,2.962,z+1.218,width/strips+0.004,0.206,0.057,tint);
  }
  for (const end of [-1,1]) {
    b.box(end*(width/2-0.12),3.074,z+0.59,0.047,0.057,1.28,0x364446,'iron',0,0.18);
  }
}

function facadeDetails(parcel: Parcel, f: Face, b: Batch, detail: Detail) {
  if (detail === 2 || f.width < 1.68 || f.top-f.y < 2.12) return;
  const {solid,source,civic,color} = parcel;
  const {bottom,rows,columns,span,step} = floorGrid(parcel,f);
  const tall = solid.height > 32;
  const office = source.kind === 'office';
  const w=f.width, h=f.top-bottom;
  const rail = civic ? 0x3c6669 : office ? 0x455968 : [0x536668,0x446459,0x62615e][solid.id%3]!;
  const trim = civic ? 0xf3dfbe : office ? 0xd3dddb : [0xece3cf,0xe5e0cf,0xe4d5c4][solid.id%3]!;
  const accent = [0x49847c,0xa25e47,0x546c87,0x987044,0x537b85][solid.id%5]!;
  b.place(f);
  // Continuous vertical ribs contrast with residential sills or civic sun shades.
  b.box(-w/2+0.078,bottom+h/2,0.046,0.17,h,0.211,trim);
  b.box(0,f.top-0.14,0.074,w+0.018,0.28,0.35,trim);
  if (detail === 1) {
    if (f.street) {
      b.box(0,bottom+0.13,0.101,w,0.26,0.42,accent);
      for(let y=bottom+step;y<f.top-0.32;y+=step*(tall?3:1)) {
        b.box(0,y,0.07,w,0.135,0.31,trim);
      }
    }
    return;
  }
  for(let col=0;col<=columns;col++) {
    const x=(col-columns/2)*span;
    if (civic || office || col%2===0) {
      b.box(x,bottom+h/2,0.114,office?0.15:0.21,h,civic?0.46:0.3,office?rail:trim);
      if (civic) b.box(x+0.138,bottom+h/2,0.139,0.078,h,0.39,accent);
    } else {
      b.box(x,bottom+h/2,0.126,0.091,h,0.098,rail,'iron');
    }
  }
  for(let row=0;row<rows;row++) {
    const y = bottom + step*row;
    const prominent = y < 16.6;
    if (y + step < f.y) continue;
    b.box(0,y+0.085,0.074,w,0.17,0.34,trim);
    if (!prominent && !office && row%3 !== 0) continue;
    if (civic || office) {
      b.box(0,y+step*0.869,0.256,w,0.145,0.615,trim);
      b.box(0,y+step*0.87,0.571,w,0.091,0.045,accent,'iron');
    }
    for(let col=0;col<columns;col++) {
      const x=(col+0.5-columns/2)*span;
      const n=sample(f.seed,row,col);
      const deck = !civic && !office && (n%9===0 || (row===0 && f.street && col===0));
      if(prominent) {
        b.box(x,y+step*0.5156,0.09,span*0.79,step*0.728,0.207,trim,'reveal');
        b.box(x,y+step*0.189,0.159,span*0.818,0.114,0.462,trim);
      }
      if (deck) {
        const width = Math.min(3.36,span*0.92);
        balcony(b,x,y+0.11,0,width,{trim,wall:color,accent,rail,glass:0x50606a},prominent?0:1);
        if (prominent && n%4!==1) {
          b.box(x+0.22,y+0.584,0.601,width*0.47,0.306,0.236,0xa8603b);
          for(let j=-2;j<=2;j++) {
            b.box(x+0.22+j*width*0.084,y+0.802+(n%5)*0.028,0.582,
              0.414,0.41+(j%2)*0.12,0.31,j%2?0x437456:0x668156,'leaf',j*0.31);
          }
        }
      } else if (!office && !civic && prominent && n%7 === 2) {
        condenser(b,x-span*0.272,y+step-0.33,0.04);
      }
    }
  }
  if (solid.base === 0 && !f.shop) {
    // Stone plinths and a separate grille/gate vocabulary for non-commercial entrances.
    b.box(0,0.264,0.128,w,0.528,0.309,0x84776c);
    if (f.street && civic && w>4.6) {
      const entrance = (f.seed%4)===0;
      b.box(0,3.01,0.54,w-0.11,0.245,1.19,trim);
      b.box(0,2.92,1.117,w-0.13,0.136,0.085,accent,'iron');
      b.box(0,2.818,0.791,w*0.75,0.043,0.12,0xede0c0,'warm');
      if(entrance) {
        b.box(0,1.41,0.161,3.6,2.82,0.21,0x344f56,'glass');
        for (const side of [-1,1]) {
          b.box(side*1.87,1.41,0.265,0.21,2.83,0.44,trim);
          b.box(side*0.14,1.275,0.306,0.066,0.62,0.069,0xdeb775,'iron');
        }
        b.box(0,1.41,0.287,0.074,2.82,0.04,trim,'iron');
      } else {
        b.box(0,1.74,0.327,w*0.96,0.091,0.067,rail,'iron');
        b.box(0,0.7,0.327,w*0.96,0.091,0.067,rail,'iron');
        const bars = Math.ceil(w/0.27);
        for(let j=0;j<bars;j++) {
          b.box((j+0.5-bars/2)*w*0.96/bars,1.174,0.325,0.044,1.38,0.054,rail,'iron');
        }
      }
    }
  }
  if (f.shop && f.shop.seed%3===0 && f.shop.style !== 'pastel') outdoorAwning(b,f.shop);
}

type Panel = {parcel: Parcel; face: Face};
const cellMetres = 24;
class DetailCell {
  readonly panels: Panel[] = [];
  readonly x: number;
  readonly z: number;
  private readonly ranges: Partial<Record<Detail,PackedPart[]>> = {};
  private current?: Detail;

  constructor(ix:number, iz:number) {
    this.x = (ix+0.5)*cellMetres;
    this.z = (iz+0.5)*cellMetres;
  }

  prepare(signs: SignFaces, colliders: MappedCollider[], shops: ShopAnchor[]) {
    const low = new Batch();
    for (const {parcel,face} of this.panels) {
      if (!face.shop) continue;
      const columns: BuildingCollider[] = [];
      emitArcade(face.shop,low,2,signs,columns,shops);
      for(const column of columns) {
        colliders.push({...column,id:parcel.solid.id,points:boxRing(column),base:0,mappedBase:0,
          height:shopHeight,heightSource:'estimated'});
      }
    }
    this.ranges[2] = low.pack();
  }

  select(camera: Camera) {
    const d = Math.hypot(camera.x-this.x, camera.z-this.z, Math.max(0,(camera.y ?? 0)-8));
    const desired: Detail = d < (this.current === 0 ? 39 : 34) ? 0 :
      d < (this.current === 1 ? 85 : 78) ? 1 : 2;
    if (this.current === desired) return false;
    this.current = desired;
    if (!this.ranges[desired]) {
      const batch = new Batch();
      for (const {face,parcel} of this.panels) {
        facadeDetails(parcel, face, batch, desired);
        if (face.shop) emitArcade(face.shop,batch,desired,undefined);
      }
      this.ranges[desired] = batch.pack();
    }
    return true;
  }

  active() { return this.ranges[this.current!]!; }
}

type Luminaire = {material: MeshStandardMaterial; power: number; base?: number};
class FootprintBlock extends Group {
  readonly colliders: MappedCollider[];
  readonly solids: MappedCollider[];
  readonly shops: ShopAnchor[] = [];
  private readonly atlas: SignAtlas;
  private readonly lights: Luminaire[] = [];
  private readonly pool = new ComponentPool();
  private readonly cells: DetailCell[] = [];
  private lastX = Infinity;
  private lastY = Infinity;
  private lastZ = Infinity;

  constructor(buildings: readonly MappedBuilding[], roads: readonly MappedRoad[], camera?: Camera) {
    super();
    this.solids = buildings.map(normalize);
    findPodiums(this.solids);
    this.colliders = [];
    const original = this.solids.map(s => ({...s}));
    const streets = roadEdges(roads);
    const parcels = this.solids.map((solid,i) => layout(buildings[i]!,solid,original,streets));
    this.atlas = new SignAtlas(parcels.flatMap(p => p.shops));
    if (!this.solids.length) return;
    const envelope = new Envelope();
    const sheets = new FacadeSheets();
    const cells = new Map<string,DetailCell>();
    const signs = new SignFaces(this.atlas);
    for (const parcel of parcels) {
      const {solid,roof,shops} = parcel;
      for (const face of parcel.faces) {
        const ix=Math.floor(face.x/cellMetres), iz=Math.floor(face.z/cellMetres);
        const key=ix+'/'+iz;
        let cell=cells.get(key);
        if (!cell) cells.set(key,cell=new DetailCell(ix,iz));
        cell.panels.push({parcel,face});
      }
      if (shops.length) {
        collisionWalls(this.colliders, solid, solid.points, solid.base, shopHeight);
        collisionWalls(this.colliders, solid, roof, shopHeight, solid.height);
        envelope.walls(solid.points, solid.base, shopHeight, 0x594e47);

        envelope.cap(roof,shopHeight,false,0xb8a78e);
      } else {
        collisionWalls(this.colliders, solid, roof, solid.base, solid.height);

      }
      elevations(parcel,envelope,sheets);
      envelope.cap(roof, solid.height, true, 0x938f88);
      envelope.cap(solid.points, solid.base, false, 0x847567);
    }
    this.add(envelope.mesh());
    const facade = sheets.mesh();
    if (facade) {
      this.add(facade);
      this.lights.push({material:facade.material,base:0.028,power:1.17});
    }
    for (const cell of cells.values()) {
      cell.prepare(signs,this.colliders,this.shops);
      this.cells.push(cell);
    }
    this.add(this.pool);
    const labels = signs.mesh();
    if (labels) {
      this.add(labels);
      this.lights.push({material:labels.material, power:1.72,base:0.28});
    }
    this.update(camera ?? {x:this.solids[0]!.x,z:this.solids[0]!.z},0);
  }

  update(camera: Camera, night01 = 0) {
    const y = camera.y ?? 0;
    if (Math.abs(camera.x-this.lastX) + Math.abs(y-this.lastY) + Math.abs(camera.z-this.lastZ) > 1.35) {
      this.lastX=camera.x;
      this.lastY=y;
      this.lastZ=camera.z;
      let dirty = false;
      for (const cell of this.cells) if (cell.select(camera)) dirty=true;
      if (dirty) this.pool.replace(this.cells.map(cell=>cell.active()));
    }
    const night = Number.isFinite(night01) ? Math.min(1,Math.max(0,night01)) : 0;
    this.pool.setNight(night);
    for (const lamp of this.lights) lamp.material.emissiveIntensity = (lamp.base ?? 0) + lamp.power * night;
  }

  dispose() {
    this.traverse(object => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      object.material.dispose();
      if (object instanceof InstancedMesh) object.dispose();
    });
    this.pool.release();
    this.cells.length = 0;
    this.atlas.texture?.dispose();
    this.lights.length = 0;
    this.clear();
  }
}

export function createFootprintBlock(buildings: readonly MappedBuilding[], roads: readonly MappedRoad[], camera?: Camera) {
  return new FootprintBlock(buildings, roads, camera);
}
