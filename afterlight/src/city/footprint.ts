/**
 * Continuous world geometry from projected OSM contours. Maps supply outlines and
 * some heights. The architectural details and shop identities are original estimates.
 */
import {isStation} from '../world/stations.ts'
import {fuelStations,stationBoards} from './fuel-stations.ts'
import {farPlant,roofPaint,roofscape,raiseHead,towerHead} from './roofscape.ts';
import {weather} from '../render/weathering.ts'
import {isInfill} from '../world/infill.ts';
import {
  BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshStandardMaterial,
  ShapeUtils, Vector2,
} from 'three';
import {publicKind, KindSheets,kindOf,kindRelief,kinds,oldKind} from './facade-kinds.ts';
import {emitArcadeRow,emitCrown,pavingMesh,setBack,type SetBack} from './arcade-row.ts';
import {drain} from '../world/steps.ts';
import {handBuilt} from '../world/resort-lots.ts';
import {OldTown,barra,calcada,carmo,landmarks,pots,senado,senadoSquare} from './old-landmarks.ts';
import {barraHill} from './barra-hill.ts';
import {ponteHorta} from './ponte-horta.ts';
import {largoDoLilau} from './lilau.ts';
import {largoDeSantoAgostinho} from './santo-agostinho.ts';
import {largoDaSe,largoDeSaoDomingos} from './church-squares.ts';
import {largoDeSaoLourenco} from './sao-lourenco.ts';
import {largoDeSantoAntonio} from './santo-antonio.ts';
import {edge,within} from '../world/sports.ts'
import {canopies} from './canopies.ts'
import {isCanopy,postId} from '../world/open-roofs.ts'
import {redMarket} from './red-market.ts';
import {borderGate} from './border-gate.ts';
import {babylonFront,boulevardSails,dutchRow,harbourFronts,romanArena,venetianTower} from './fishermans-wharf.ts';
import {monteFort} from './monte-fort.ts';
import {kunIam, linFung} from './temples.ts';
import {mongHa} from './mong-ha.ts';
import {largoDeSaoPaulo} from './sao-paulo.ts';
import {pracaDeCamoes} from './camoes.ts';
import {tradingLanes} from '../world/fronting.ts';
import {arcaded} from '../world/arcades.ts';
import {layArcades} from '../world/arcade-floor.ts';
import {porches} from './porches.ts';
import {groundOf,groundRelief,groundTone,servicePaints,serviceRelief,serviceTone,stackOf} from './service-walls.ts';
import {emitFront,emitReturn,signSize} from './shop-fronts.ts';
import {StockFaces} from './shop-stock.ts';
import {shopAt,type Shop} from './trades.ts';
import { Batch, ComponentPool, balcony, bladeSign, condenser, emitArcade, sample, type BuildingCollider, type BuildingPlacement, type Detail, type PackedPart } from './architecture.ts';
import { SignAtlas, SignFaces, type ShopAnchor, NearSigns } from './shop-signs.ts';
import { addBowl, lakeShell } from '../roma/lake-pavilions.ts';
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
  zh?: string;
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

function turn(a: Point,b: Point,p: Point) {
  return (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0]);
}
function crossesItself(points: Point[]) {
  for (let i=0;i<points.length;i++) {
    const a=points[i]!, b=points[(i+1)%points.length]!;
    for (let j=i+2;j<points.length;j++) {
      if(i===0 && j===points.length-1)continue;
      const c=points[j]!, d=points[(j+1)%points.length]!;
      if(turn(a,b,c)*turn(a,b,d)<-1e-8 && turn(c,d,a)*turn(c,d,b)<-1e-8)return true;
    }
  }
  return false;
}

export function normalize(item: MappedBuilding): MappedCollider {
  if (item.points.length>4096) throw RangeError('Split oversized building rings before rendering');
  const points: Point[] = [];
  for (const [x, z] of item.points) {
    if (!Number.isFinite(x+z) || Math.abs(x)>1_000_000 || Math.abs(z)>1_000_000) throw RangeError('Invalid projected footprint coordinates');
    const last = points.at(-1);
    if (!last || x !== last[0] || z !== last[1]) points.push([x,z]);
  }
  if (points.length > 1 && points[0]![0] === points.at(-1)![0] && points[0]![1] === points.at(-1)![1]) points.pop();
  const area = area2(points);
  if (points.length < 3 || Math.abs(area) < 0.001 || crossesItself(points)) throw RangeError('A building requires a non-degenerate ring');
  // Winding is clockwise in XZ. The outer normal of any edge is then (-dz, dx).
  if (area > 0) points.reverse();
  const xs = points.map(v => v[0]), zs = points.map(v => v[1]);
  const left = Math.min(...xs), right = Math.max(...xs);
  const back = Math.min(...zs), front = Math.max(...zs);
  if (right-left > 5000 || front-back > 5000) throw RangeError('Split oversized district footprints before rendering');
  const base = item.base ?? 0;
  const levels = item.levels;
  if (levels != null && !Number.isFinite(levels)) throw RangeError('Invalid storey count');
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
export class Envelope {
  get count(){return this.indices.length}
  get arrays(){return {position:this.positions,uv:[] as number[],color:this.colors,index:this.indices}}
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
  /** A leaning sheet, one height for every corner, facing up. */
  slope(ring: Point[], heights: number[], color: number) {
    const first = this.positions.length/3;
    ring.forEach(([x,z],i) => this.vertex(x, heights[i]!, z, color));
    this.indices.push(first,first+1,first+2,first,first+2,first+3);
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
  /** A flat strip along a line, facing up. */
  ribbon(line: Point[], height: number[], width: number, color: number) {
    for (let i = 1; i < line.length; i++) {
      const [ax,az] = line[i-1]!, [bx,bz] = line[i]!, l = Math.hypot(bx-ax,bz-az);
      if (l < 0.01) continue;
      const nx = -(bz-az)/l*width/2, nz = (bx-ax)/l*width/2, first = this.positions.length/3;
      this.vertex(ax-nx,height[i-1]!,az-nz,color); this.vertex(ax+nx,height[i-1]!,az+nz,color);
      this.vertex(bx+nx,height[i]!,bz+nz,color); this.vertex(bx-nx,height[i]!,bz-nz,color);
      this.indices.push(first,first+1,first+2,first,first+2,first+3);
    }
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
    const material = weather(new MeshStandardMaterial({vertexColors:true, roughness:0.87, metalness:0.025}),1,1,true);
    const mesh = new Mesh(geometry, material);
    mesh.name = 'Mapped building envelopes';
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

type RoadEdge = { ax:number; az:number; dx:number; dz:number; length:number; half:number; arcade:boolean; busy:boolean };
type Face = {
  x:number; z:number; width:number; c:number; s:number; yaw:number;
  y:number; top:number; seed:number; street:boolean; /** No street, but open ground before it. */ open?:boolean; shop?:BuildingPlacement;
  /** A house on pillars has one set of walls over the pavement and another behind it. */
  level?:'over'|'behind'; row?:boolean;
  /** The same wall carries on past the right-hand end. */
  joined?:boolean;
};
type Parcel = {
  /** Drawn as itself by old-landmarks.ts. */
  own?: boolean;
  /** One of the painted wall finishes, or none for the plain ones. */
  kind?: number;
  source: MappedBuilding; solid: MappedCollider; roof: Point[]; faces: Face[];
  shops: BuildingPlacement[]; civic:boolean; color:number;
  /** A higher part of the same block standing on this roof. */
  over:(x:number,z:number)=>boolean;
  deck:number; support:ReturnType<typeof roofSupport>; head?:ReturnType<typeof towerHead>;
  /** The street level is built apart from the floors above it. */
  lower:boolean; arcade?:SetBack;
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
      edges.push({ax,az,dx:dx/length,dz:dz/length,length,half:road.kind==='pedestrian'?Math.max(.6,(road.width??4)/2-1.6):(road.width??6)/2,arcade:arcaded.has(road.zh??''),busy:/^(primary|secondary|tertiary)/.test(road.kind??'')||tradingLanes.has(road.zh??'')});
    }
  }
  return edges;
}

function facesStreet(x:number, z:number, c:number, s:number, roads: RoadEdge[], busy = false) {
  for (const road of roads) {
    if (busy && !road.busy) continue;
    if (Math.abs(c*road.dx - s*road.dz) < 0.6) continue;
    const t = Math.min(road.length,Math.max(0,(x-road.ax)*road.dx+(z-road.az)*road.dz));
    const dx=road.ax + road.dx*t - x, dz=road.az + road.dz*t - z;
    const forward = dx*s + dz*c;
    if (forward < road.half + 0.72 || forward > road.half + 19) continue;
    if (Math.abs(dx*c-dz*s) <= forward * 0.63) return true;
  }
  return false;
}

function frontsArcade(x:number, z:number, c:number, s:number, roads: RoadEdge[]) {
  for (const road of roads) {
    if (!road.arcade || Math.abs(c*road.dx - s*road.dz) < 0.8) continue;
    const t = Math.min(road.length,Math.max(0,(x-road.ax)*road.dx+(z-road.az)*road.dz));
    const dx=road.ax + road.dx*t - x, dz=road.az + road.dz*t - z, forward = dx*s + dz*c;
    if (forward > road.half - 0.6 && forward < road.half + 4.5 && Math.abs(dx*c-dz*s) < 2) return true;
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

/** Solids by the squares they reach into, so that nobody asks the whole town. */
class Nearby {
  private readonly cells = new Map<number,MappedCollider[]>();
  constructor(solids: readonly MappedCollider[]) {
    for (const s of solids) for (let i=Math.floor((s.x-s.width/2)/40);i<=Math.floor((s.x+s.width/2)/40);i++)
      for (let j=Math.floor((s.z-s.depth/2)/40);j<=Math.floor((s.z+s.depth/2)/40);j++) {
        const k=i*65536+j, list=this.cells.get(k);
        if (list) list.push(s); else this.cells.set(k,[s]);
      }
  }
  /** In the order they were given, each once. */
  round(s: MappedCollider, room: number) {
    const found = new Set<MappedCollider>();
    for (let i=Math.floor((s.x-s.width/2-room)/40);i<=Math.floor((s.x+s.width/2+room)/40);i++)
      for (let j=Math.floor((s.z-s.depth/2-room)/40);j<=Math.floor((s.z+s.depth/2+room)/40);j++)
        for (const o of this.cells.get(i*65536+j) ?? []) found.add(o);
    return [...found];
  }
}
/** Streets close enough to matter to a building. */
const beside = (s: MappedCollider, roads: RoadEdge[]) => roads.filter(e => {
  const x=s.width/2+28+e.half, z=s.depth/2+28+e.half, bx=e.ax+e.dx*e.length, bz=e.az+e.dz*e.length;
  return Math.max(e.ax,bx)>s.x-x && Math.min(e.ax,bx)<s.x+x && Math.max(e.az,bz)>s.z-z && Math.min(e.az,bz)<s.z+z;
});

export function findPodiums(solids: MappedCollider[]) {
  const lows = new Nearby(solids.filter(s => s.height >= 4 && s.height <= 23 && s.mappedBase <= 0));
  // A lower outline can represent the podium beneath several separately mapped towers.
  // Keep the supplied base alongside this inferred rendering and collision elevation.
  for (const tower of solids) {
    if (tower.mappedBase > 0 || tower.height < 16) continue;
    for (const lower of lows.round(tower,1)) {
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
const canTrade = new Set(['yes', 'commercial', 'residential', 'apartments', 'retail', 'office', 'hotel', 'building', 'industrial', 'warehouse']);
const civicUse = /牌坊|文化|博物|教科文|陳列|學校|醫院|醫療|警察|政府|消防|學院|教堂|紀念館/;

type Notch = [Point, Point, Point, Point];

/** Clip a segment against a rectangle in the local coordinates of an elevation. */
function cutsRect(f: Face, a: Point, b: Point, l: number, r: number, back: number, front: number) {
  const au=(a[0]-f.x)*f.c-(a[1]-f.z)*f.s, av=(a[0]-f.x)*f.s+(a[1]-f.z)*f.c;
  const bu=(b[0]-f.x)*f.c-(b[1]-f.z)*f.s, bv=(b[0]-f.x)*f.s+(b[1]-f.z)*f.c;
  if (Math.min(au,bu)>r || Math.max(au,bu)<l || Math.min(av,bv)>front || Math.max(av,bv)<back) return false;
  let enter=0, exit=1;
  if (Math.abs(bu-au)>1e-9) {
    const u0=(l-au)/(bu-au), u1=(r-au)/(bu-au);
    enter=Math.max(enter,Math.min(u0,u1));
    exit=Math.min(exit,Math.max(u0,u1));
  }
  if (Math.abs(bv-av)>1e-9) {
    const v0=(back-av)/(bv-av), v1=(front-av)/(bv-av);
    enter=Math.max(enter,Math.min(v0,v1));
    exit=Math.min(exit,Math.max(v0,v1));
  }
  return enter<=exit;
}

function usableCut(f: Face, l: number, r: number, ring: Point[], edge: number,
                   previous: Notch[], neighbors: MappedCollider[], least = 4): Notch | undefined {
  if (r-l<least) return;
  const middle = at(f,(l+r)/2,-arcadeDepth/2);
  if (!insideOrNear(middle,ring)) return;
  for (let i=0; i<ring.length; i++) {
    if (i!==edge && cutsRect(f,ring[i]!,ring[(i+1)%ring.length]!,l-0.08,r+0.08,-arcadeDepth-0.15,0.025)) return;
  }
  for (const cut of previous) {
    if (insideOrNear(middle,cut)) return;
    // At a turn leave at least a full column depth and 2 cm for its finish.
    // Aligned shops instead share a straight party wall.
    const dx=cut[3][0]-cut[0][0], dz=cut[3][1]-cut[0][1];
    const aligned=Math.abs(dx*f.c-dz*f.s) > Math.hypot(dx,dz)*0.99;
    const gap=aligned ? 0.08 : 0.54;
    for (let i=0;i<cut.length;i++) {
      if (cutsRect(f,cut[i]!,cut[(i+1)%cut.length]!,l-gap,r+gap,-arcadeDepth-gap,0.025)) return;
    }
  }
  for (const neighbor of neighbors) {
    if (neighbor.base>=2.1) continue;
    const points = neighbor.points;
    if (insideOrNear(middle,points)) return;
    for(let i=0;i<points.length;i++) {
      if (cutsRect(f,points[i]!,points[(i+1)%points.length]!,l-0.07,r+0.07,-arcadeDepth-0.1,1.1)) return;
    }
  }
  return [at(f,l,0),at(f,l,-arcadeDepth),at(f,r,-arcadeDepth),at(f,r,0)];
}

function fitRecess(f: Face, l: number, r: number, ring: Point[], edge: number,
                   previous: Notch[], neighbors: MappedCollider[], least = 4) {
  // Preserve a useful bay at oblique corners by adjusting only the obstructed end.
  for(const [leftTrim,rightTrim] of [[0,0],[0.48,0],[0,0.48],[1.08,0],[0,1.08],[0.72,0.72],[1.8,0],[0,1.8]] as const) {
    const cut=usableCut(f,l+leftTrim,r-rightTrim,ring,edge,previous,neighbors,least);
    if(cut)return {cut,l:l+leftTrim,r:r-rightTrim};
  }
}

/** Fit the equipment group wholly inside an inscribed disc, even on a concave roof. */
function roofSupport(roof: Point[], solid: MappedCollider) {
  if (solid.height < 30 || solid.height-solid.base < 8 || solid.width < 6 || solid.depth < 6) return;
  let radius2=0, x=0, z=0, yaw=0, longest=0;
  for (let i=0;i<roof.length;i++) {
    const [ax,az]=roof[i]!, [bx,bz]=roof[(i+1)%roof.length]!;
    const len=(bx-ax)**2+(bz-az)**2;
    if(len>longest) { longest=len; yaw=Math.atan2(az-bz,bx-ax); }
  }
  for (let j=-4;j<=4;j++) for(let i=-4;i<=4;i++) {
    const px=solid.x + i * solid.width/9, pz=solid.z + j * solid.depth/9;
    if(!insideOrNear([px,pz],roof))continue;
    let nearest=Infinity;
    for(let k=0;k<roof.length;k++) {
      const [ax,az]=roof[k]!, [bx,bz]=roof[(k+1)%roof.length]!;
      const dx=bx-ax,dz=bz-az;
      const t=Math.min(1,Math.max(0,((px-ax)*dx+(pz-az)*dz)/(dx*dx+dz*dz||1)));
      nearest=Math.min(nearest,(px-ax-dx*t)**2+(pz-az-dz*t)**2);
    }
    if (nearest>radius2 || (nearest===radius2 && Math.hypot(px-solid.x,pz-solid.z)<Math.hypot(x-solid.x,z-solid.z))) {
      x=px; z=pz; radius2=nearest;
    }
  }
  if (radius2<10.24) return;
  return {x,z,yaw,scale:Math.min(1.42,Math.sqrt(radius2)/6.3)};
}

function roofPlant(parcel: Parcel, b: Batch) {
  if (!parcel.support) return;
  const {roof,support,solid,deck} = parcel;
  const s=support.scale;
  const top=solid.height;
  for(let i=0;i<roof.length;i++) {
    const [ax,az]=roof[i]!, [bx,bz]=roof[(i+1)%roof.length]!;
    const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
    if(len<0.08)continue;
    b.place({x:(ax+bx)/2,z:(az+bz)/2,yaw:Math.atan2(-dz,dx)});
    b.box(0,deck+0.372,-0.102,len+0.02,0.744,0.21,0xb0ac9f,'iron');
  }
  b.place(support);
  b.box(-1.43*s,deck+0.91,0.31*s,4.26*s,1.82,4.87*s,0xc2b5a0);
  b.box(-1.43*s,top-0.05,0.31*s,4.53*s,0.1,5.1*s,0xaaa698,'iron');
  b.box(-1.43*s,deck+0.87,2.77*s,2.2*s,1.01,0.16*s,0x46545a,'iron');
  for (let j=0;j<4;j++) b.box(-1.43*s,deck+0.5+j*0.215,2.882*s,2.24*s,0.064,0.085*s,0x899899,'iron');
  const shell = [0x8babb0,0xaabdb5,0x84a1b7][Math.abs(solid.id)%3]!;
  for (const side of [-1,1]) {
    b.box(2.32*s,deck+0.12,1.48*s*side,2.34*s,0.24,2.4*s,0x6f7377,'iron');
    b.box(2.32*s,deck+0.897,1.48*s*side,2.05*s,1.314,2.05*s,shell,'drum');
    b.box(2.32*s,deck+1.58,1.48*s*side,2.11*s,0.058,2.11*s,0xb8c0be,'drum');
    b.box(2.32*s,deck+1.648,1.48*s*side,0.58*s,0.09,0.58*s,0x5c777d,'drum');
  }
  for (let j=-1;j<=1;j++) {
    b.box(j*1.95*s,deck+0.29,-3.69*s,1.69*s,0.58,1.57*s,0xd1cec1,'iron');
    b.box(j*1.95*s,deck+0.6,-3.69*s,1.14*s,0.056,1.14*s,0x4e646a,'drum');
  }
}

/** The roof and what stands on it, alike near by and far off. */
function crown(p: Parcel, out: Envelope, far: boolean) {
  const id=p.solid.id;
  out.cap(p.roof, p.deck, true, p.support ? 0x72777b : roofPaint(id));
  if (p.support) { if (far) farPlant(out,p.roof,p.deck,p.solid.height,id,p.support); }
  else roofscape(out,p.roof,p.deck,id,p.deck-p.solid.base,!p.civic,p.color,p.over,far);
  if (p.head) raiseHead(out,p.head,p.deck,p.color);
}

/** Drawn by resorts.ts and venues.ts; here only their walls stand in the way. */
const isResort = (id: number) => handBuilt.has(id);

export function facadeStyle(source:MappedBuilding,solid:MappedCollider){
  const own = landmarks.get(solid.id);
  if (own && own.kind === undefined) return {civic:true,color:own.wall};
  const civic = !canTrade.has(source.kind ?? 'yes') || civicUse.test(source.zh ?? '');
  const color = (civic ? [0xebd5ac,0xd3d8ce,0xe5c7a6] : solid.height > 67 ? [0x8d9fa5,0xb5bfc0,0x7b929f] :
    [0xbac7bf,0xdabd9f,0xd4cdbd,0xc7bab6,0xe0c79d,0xb1c3cb])[Math.abs(solid.id) % (civic || solid.height > 67 ? 3 : 6)]!;
  return {civic,color};
}

/** Down by the inner harbour the houses on pillars are mostly grey tenements of
 * the sixties with a cage on every window; San Ma Lo itself is older and painted. */
const worn = (s: MappedCollider) => s.x < -1235 && s.z > -1420;

/** Nothing of its own height within a wide street's breadth: a square, a park
 * or the sea. People live behind such a wall, so it has windows like a front. */
export function looksOut(face: Pick<Face,'x'|'z'|'c'|'s'|'width'|'y'>, height: number, around: readonly Pick<MappedCollider,'id'|'height'|'points'>[], own: number) {
  const tall = around.filter(o => o.id !== own && o.height > face.y+1 && o.height > height*.45);
  let clear = 0;
  for (const u of [-.3,0,.3]) {
    let free = true;
    for (let v=1.5;v<=26&&free;v+=3.5) {
      const p: Point = [face.x+face.c*u*face.width+face.s*v,face.z-face.s*u*face.width+face.c*v];
      free = !tall.some(o => insideOrNear(p,o.points));
    }
    if (free) clear++;
  }
  return clear > 1;
}

function layout(source: MappedBuilding, solid: MappedCollider, around: Nearby, streets: RoadEdge[], trade = true, varied = false): Parcel {
  const all = around.round(solid,5), roads = beside(solid,streets);
  const roof = solid.points;
  let wide: MappedCollider[] | undefined;
  const own=varied?landmarks.get(solid.id):undefined;
  const head=!own&&solid.height-solid.base>60?towerHead(roof,solid.id):undefined;
  const support=head?undefined:roofSupport(roof,solid);
  const deck=own?.eave??solid.height-(head?head.total:support?1.92:0);
  const ring: Point[] = [], faces:Face[] = [], shops:BuildingPlacement[] = [], cuts:Notch[] = [];
  const {civic,color} = facadeStyle(source,solid);
  const allow = trade && !civic && solid.base === 0 && solid.height >= 8.2;
  const neighbors = all.filter(other => other.id !== solid.id &&
    Math.abs(other.x-solid.x) < (solid.width+other.width)/2 + 5 &&
    Math.abs(other.z-solid.z) < (solid.depth+other.depth)/2 + 5);
  const fronts = varied && allow && roads.some(r=>r.arcade) ? roof.flatMap((a,i) => {
    const b = roof[(i+1)%roof.length]!, dx=b[0]-a[0], dz=b[1]-a[1], l=Math.hypot(dx,dz);
    return l > 2.2 && frontsArcade((a[0]+b[0])/2,(a[1]+b[1])/2,dx/l,-dz/l,roads) ? [i] : [];
  }) : [];
  const arcade = fronts.length ? setBack(roof,fronts) : undefined;
  const party = (face: Face, u: number) => {
    const [x,z] = at(face,u,-1.2);
    return neighbors.some(o => o.base < 2.1 && insideOrNear([x,z],o.points));
  };
  const lay = (walls: Point[], level?: Face['level']) => { for(let i=0;i<walls.length;i++){
    const a = walls[i]!, b = walls[(i+1) % walls.length]!;
    if (level !== 'over') ring.push(a);
    const dx = b[0]-a[0], dz = b[1]-a[1], length = Math.hypot(dx,dz);
    if (length < 0.0001) continue;
    const c=dx/length, s=-dz/length, yaw=Math.atan2(s,c);
    // Subdivide long parcels into separately readable storefronts while keeping the parent ring intact.
    const pieces = Math.max(1, Math.round(length / 12.5));
    const width = length / pieces;
    for (let part = 0; part < pieces; part++) {
      const along=(part + 0.5)*width;
      const x=a[0]+c*along,z=a[1]-s*along;
      // Our own rows keep shop after shop along their pavement, however far the kerb.
      const row = !!arcade && arcade.paving.some(p => c*p.u-s*p.v > 0.998 &&
        Math.abs(-x*p.v+z*p.u-(level === 'over' ? p.at : p.back)) < 0.05);
      const street = isInfill(solid.id) ? c > 0.9 : row || facesStreet(x,z,c,s,roads);
      const seed = sample(solid.id, i, part);
      const face: Face = {x,z,width,c,s,yaw,y:solid.base,top:deck,seed,street,level,row,joined:part<pieces-1};
      faces.push(face);
      const exposed = at(face,0,0.25);
      for (const neighbor of neighbors) {
        if (neighbor.base <= face.y + 0.5 && neighbor.height > face.y &&
            insideOrNear(exposed, neighbor.points)) face.y = Math.min(solid.height,neighbor.height);
      }
      if (varied && !street && level !== 'behind' && width > 3 && solid.height > 7) face.open = looksOut(face,solid.height,wide ??= around.round(solid,28),solid.id);
      if (!allow || level === 'over' || !street || face.y > 0 || width < (varied ? 3.3 : 6.2)) continue;
      // In the back streets most narrow houses keep a door, not a shop.
      if (width < 6.2 && !row && seed%3 && !facesStreet(x,z,c,s,roads,true)) continue;
      // Inset both ends near corners to keep perpendicular recesses from intersecting.
      const inset = Math.min(width*0.22,2.92), snug = (u: number) => row || varied && party(face,u) ? 0.14 : inset;
      const left = -width/2 + (part === 0 ? snug(-width/2-0.3) : 0.12);
      const right = width/2 - (part === pieces-1 ? snug(width/2+0.3) : 0.12);
      const fit = fitRecess(face,left,right,walls,i,cuts,neighbors,varied ? 2.2 : 4);
      if (!fit) continue;
      const {l,r,cut} = fit;
      cuts.push(cut);
      const [ox,oz] = at(face,(l+r)/2,-4);
      const style = (['tenement','arcade','modern','tenement','pastel'] as const)[seed%5]!;
      const size = signSize(r-l);
      face.shop = {x:ox,z:oz,yaw,depth:8,width:r-l,height:solid.height,seed,style};
      if (varied) {
        const shop = shopAt(ox,oz);
        // Already under cover.
        if (row && shop.front === 'arcade') shop.front = 'glazed';
        face.shop.shop = Object.assign(shop,{wide:size.w/size.h});
      }
      shops.push(face.shop);
      ring.push(...cut);
    }
  }};
  if (arcade) { lay(roof,'over'); lay(arcade.ring,'behind'); } else lay(roof);
  solid.points = ring;
  const kind = own?.kind ?? (varied && civic && !own && solid.height > 5 ? publicKind(solid.id) : varied && !civic && solid.height > 7 ? arcade && solid.height < 31 && !(worn(solid) && Math.abs(solid.id)%5 > 0) ? oldKind(solid.id) :
    arcade && worn(solid) ? [2,10,1,14,0][Math.abs(solid.id>>2)%5]! : kindOf(solid.id,solid.height,source.kind==='office') : undefined);
  const higher=neighbors.filter(o=>o.height>deck+.6&&o.base<deck+3);
  return {over:(x,z)=>higher.some(o=>insideOrNear([x,z],o.points,1.5)),own:own && own.kind===undefined,source,solid,roof,faces,shops,civic,color,deck,support,...(head?{head}:{}),kind,lower:shops.length>0||!!arcade,arcade};
}

function floorGrid(parcel: Parcel, face: Face) {
  const {source,solid} = parcel, old = (parcel.kind ?? 0) >= 16;
  const bottom = parcel.lower ? shopHeight : solid.base;
  const height = face.top - bottom;
  const raw = source.levels ? (solid.height-solid.mappedBase) / source.levels : 0;
  const average = raw > 2.45 && raw < 5.2 ? raw : old ? 3.75 : parcel.civic ? 3.85 : 3.25;
  const rows = Math.max(1, Math.round(height / average));
  const columns = Math.max(1, Math.round(face.width / (old ? 2.25 : source.kind === 'office' ? 2.75 : 3.38)));
  return {bottom, rows, columns, step:height/rows, span:face.width/columns};
}

/** A long low block reads as a row of separate houses, each with its own
 * finish. Plots are measured along the wall, so its pieces agree. */
function houses(parcel: Parcel, face: Face) {
  const grid = floorGrid(parcel,face), {columns,span} = grid, id = parcel.solid.id, plot = 19;
  const list: {face: Face; kind: number; grid: typeof grid; index: number}[] = [];
  if (parcel.solid.height >= 43 || parcel.arcade) return [{face,kind:parcel.kind!,grid,index:0}];
  const office = parcel.source.kind === 'office', along = (u: number) => (face.x+face.c*u)*face.c-(face.z-face.s*u)*face.s;
  const of = (column: number) => Math.floor(along((column+0.5-columns/2)*span)/plot);
  for (let from=0;from<columns;) {
    const index = of(from);
    let to = from+1;
    while (to < columns && of(to) === index) to++;
    const [x,z] = at(face,((from+to)/2-columns/2)*span,0);
    list.push({face:{...face,x,z,width:(to-from)*span,seed:Math.abs(id*37+index*7919),joined:!!face.joined&&to===columns},
      kind:kindOf(id,parcel.solid.height,office,index),grid:{...grid,columns:to-from},index});
    from = to;
  }
  return list;
}

function elevations(parcel: Parcel, envelope: Envelope, sheets: FacadeSheets, painted: KindSheets, plain: KindSheets) {
  for (const face of parcel.faces) {
    const {bottom, rows, columns} = floorGrid(parcel,face);
    // A side without shops still has a ground floor, not one dark wall.
    if (parcel.lower && face.level !== 'over' && !face.shop && face.y < 0.1 && face.width > 2.4) {
      const [x,z] = at(face,0,0.03);
      const ground={...face,x,z,top:shopHeight-0.12}, low=Math.max(0,parcel.solid.base), count=Math.max(1,Math.round(face.width/3.6));
      // The far-off sheet blurs beside somebody on the pavement.
      plain.panel(ground,low,count,1,c=>groundOf(face.seed,c),Math.abs(parcel.solid.id),groundTone(parcel.kind));
    }
    if (face.level === 'behind') continue;
    if (face.width < 1.68 || face.top-bottom < 2.12 || face.y >= face.top - 0.25) {
      envelope.wall(at(face,-face.width/2,0),at(face,face.width/2,0),bottom,face.top,parcel.color);
    } else if (parcel.kind !== undefined) {
      for (const h of houses(parcel,face)) {
        const tone=face.street||face.open?undefined:serviceTone(h.kind), shade=Math.abs(parcel.solid.id+h.index*5);
        if (tone===undefined) painted.panel(h.face,bottom,h.grid.columns,rows,h.kind,shade);
        else plain.panel(h.face,bottom,h.grid.columns,rows,c=>stackOf(h.face.seed,c,h.grid.columns),shade,tone);
      }
    } else {
      sheets.panel(face,bottom,columns,rows,parcel.color,
        parcel.civic ? 'civic' : parcel.source.kind==='office' ? 'office' : 'residential');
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
  if (parcel.own || detail === 2 || f.width < 1.68 || f.top-f.y < 2.12) return;
  if (parcel.lower && f.level !== 'over' && !f.shop && f.y < 0.1 && f.width > 2.4)
    groundRelief(f,Math.max(0,parcel.solid.base),shopHeight-0.12,Math.max(1,Math.round(f.width/3.6)),b,detail);
  const {solid,source,civic,color} = parcel;
  if (f.level === 'behind') return;
  if (parcel.kind !== undefined) {
    for (const h of houses(parcel,f)) {
      if (!f.street && serviceTone(h.kind)!==undefined) serviceRelief(kinds[h.kind]!,h.face,h.grid,b,detail,condenser);
      else kindRelief(kinds[h.kind]!,h.face,h.grid,b,detail,{condenser,balcony,sample});
    }
    b.place(f);
    if (solid.base === 0 && !parcel.lower) porches(f,floorGrid(parcel,f).columns,b,detail);
    return;
  }
  const {bottom,rows,columns,span,step} = floorGrid(parcel,f);
  const tall = solid.height > 32;
  const office = source.kind === 'office';
  const w=f.width, h=f.top-bottom;
  const rail = civic ? 0x3c6669 : office ? 0x455968 : [0x536668,0x446459,0x62615e][Math.abs(solid.id)%3]!;
  const trim = civic ? 0xf3dfbe : office ? 0xd3dddb : [0xece3cf,0xe5e0cf,0xe4d5c4][Math.abs(solid.id)%3]!;
  const accent = [0x49847c,0xa25e47,0x546c87,0x987044,0x537b85][Math.abs(solid.id)%5]!;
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
      if(civic) b.box(0,y+step*0.169,0.054,w,0.218,0.147,accent,'iron');
    }
    for(let col=0;col<columns;col++) {
      const x=(col+0.5-columns/2)*span;
      const n=sample(f.seed,row,col);
      const deck = !civic && !office && (n%9===0 || (row===0 && f.street && col===0));
      if(prominent) {
        const center = civic ? 0.4766 : office ? 0.5078 : 0.5156;
        const height = civic ? 0.509 : office ? 0.95 : 0.728;
        b.box(x,y+step*center,0.09,span*(civic||office?0.993:0.79),step*height,0.207,trim,'reveal');
        b.box(x,y+step*(civic?0.22:office?0.046:0.189),0.159,span*(civic||office?0.998:0.818),0.114,0.462,trim);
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
  if (f.shop && !kit(f.shop) && f.shop.seed%3===0 && f.shop.style !== 'pastel') outdoorAwning(b,f.shop);
}

/** Both ends of a shop's wall that the recess leaves standing. */
function returns(face: Face, b: Batch, detail: Detail, stock?: StockFaces) {
  const shop = face.shop!, u = (shop.x-face.x)*face.c-(shop.z-face.z)*face.s;
  emitReturn(face,-face.width/2,u-shop.width/2,b,detail,stock);
  emitReturn({...face,seed:face.seed>>>3},u+shop.width/2,face.width/2,b,detail,stock);
}
type Shopfront = BuildingPlacement & {shop: Shop};
const kit = (p: BuildingPlacement): p is Shopfront => p.shop?.look !== undefined;
const pillared = (f: Face) => f.level === 'over' && !!f.row && f.y < 0.1;
/** Plaster and mouldings of a house, as its painted walls have them. */
function tones(p: Parcel): [number,number] {
  const k = (p.kind ?? -1) - 16;
  return k < 0 ? [0xb9b2a4,0xcfc9bb] : ([[0xebe7da,0xf3f0e6],[0xead9ae,0xfbf3dc],[0xa8d3c2,0xf2f5ec],[0xe0a896,0xf8ecdf],[0xe7bb58,0xfdf3d6],[0xcfcabd,0xd9d6cb]] as const)[k]!.slice() as [number,number];
}
/** A hanging sign belongs on the street side of the pillars. */
const hung = (f: Face): Shopfront => {
  const p = f.shop as Shopfront;
  return f.row ? {...p,x:p.x+f.s*3,z:p.z+f.c*3} : p;
};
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

  prepare(signs: SignFaces, stock: StockFaces, colliders: MappedCollider[], shops: ShopAnchor[]) {
    const low = new Batch();
    for (const {parcel,face} of this.panels) {
      const columns: BuildingCollider[] = [];
      if (pillared(face)) emitArcadeRow(face,low,2,...tones(parcel),columns);
      if (face.shop && kit(face.shop)) {
        emitFront(face.shop,low,2,signs,stock,columns,shops);
        bladeSign(hung(face),low,2,signs);
        returns(face,low,2,stock);
      } else if (face.shop) emitArcade(face.shop,low,2,signs,columns,shops);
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
        if (pillared(face)) {
          emitArcadeRow(face,batch,desired,...tones(parcel));
          if ((parcel.kind ?? 0) >= 16) emitCrown(face,batch,desired,...tones(parcel));
        }
        if (face.shop && kit(face.shop)) {
          emitFront(face.shop,batch,desired);
          bladeSign(hung(face),batch,desired);
          returns(face,batch,desired);
        } else if (face.shop) emitArcade(face.shop,batch,desired,undefined);
      }
      this.ranges[desired] = batch.pack();
    }
    return true;
  }

  active() { return this.ranges[this.current!]!; }
}

/**
 * A multipart skyline can straddle the edge of a worker query. Build its
 * wall profiles once with the complete support plane. Only permanent upper
 * parcels are carried, never the simulation's road graph or shop fronts.
 */
export function residentWalls(site: readonly MappedBuilding[], keep: ReadonlySet<number>) {
  const parcels = site.map(normalize);
  findPodiums(parcels);
  return parcels.filter(p => keep.has(p.id)).map(solid => {
    const walls: MappedCollider[] = [];
    collisionWalls(walls,solid,solid.points,solid.base,solid.height);
    return {solid,walls};
  });
}

/** Spots along plain back walls with nothing to block: no door, no shutter. */
export const serviceBays = (...a: Parameters<typeof serviceBaySteps>) => drain(serviceBaySteps(...a));
type Bay = {x:number;z:number;yaw:number;seed:number};
export function* serviceBaySteps(buildings: readonly MappedBuilding[], roads: readonly MappedRoad[], within?: {x0:number;x1:number;z0:number;z1:number}): Generator<void,Bay[]> {
  const solids = buildings.map(normalize);
  findPodiums(solids);
  const original = new Nearby(solids.map(s => ({...s}))), streets = roadEdges(roads), list: Bay[] = [];
  yield;
  for (const [i,solid] of solids.entries()) {
    if (solid.base > 0 || solid.height < 8.2) continue;
    if (within && (solid.x+solid.width/2 < within.x0 || solid.x-solid.width/2 > within.x1 || solid.z+solid.depth/2 < within.z0 || solid.z-solid.depth/2 > within.z1)) continue;
    yield;
    const parcel = layout(buildings[i]!,solid,original,streets,true,true);
    if (parcel.kind === undefined || !parcel.shops.length || serviceTone(parcel.kind) === undefined) continue;
    for (const f of parcel.faces) {
      if (f.street || f.shop || f.y >= 0.1 || f.width <= 2.4) continue;
      const count = Math.max(1,Math.round(f.width/3.6));
      for (let c=0;c<count;c++) {
        const seed = sample(f.seed,c,11), front = groundOf(f.seed,c);
        if ((front !== 2 && front !== 6) || seed % 5 === 0) continue;
        const [x,z] = at(f,((c+0.5)/count-0.5)*f.width,0);
        list.push({x,z,yaw:f.yaw,seed});
      }
    }
  }
  return list;
}

const nearRing=(x:number,z:number,ring:readonly [number,number][])=>within(x,z,ring)||edge(x,z,ring)<.6;
type Luminaire = {material: MeshStandardMaterial; power: number; base?: number};
class FootprintBlock extends Group {
  readonly colliders: MappedCollider[] = [];
  readonly solids: MappedCollider[] = [];
  readonly shops: ShopAnchor[] = [];
  private atlas?: SignAtlas;
  private readonly lights: Luminaire[] = [];
  private readonly pool = new ComponentPool();
  private permanent: PackedPart[] = [];
  private readonly cells: DetailCell[] = [];
  private unpave?: () => void;
  private readonly ours: (() => void)[] = [];
  private night?: (k: number) => void;
  private fresh = false;
  private stocked = false;
  private nearSigns?: NearSigns;
  private lastX = Infinity;
  private lastY = Infinity;
  private lastZ = Infinity;

  constructor(buildings: readonly MappedBuilding[], roads: readonly MappedRoad[], camera?: Camera, customFronts?: ReadonlySet<number>, varied = false, staged = false) {
    super();
    this.work = this.build(buildings,roads,camera,customFronts,varied);
    if (!staged) drain(this.work);
  }
  /** The block goes up in small steps, so that driving into one never stops the picture. */
  readonly work: Generator<void,void>;
  private *build(buildings: readonly MappedBuilding[], roads: readonly MappedRoad[], camera: Camera | undefined, customFronts: ReadonlySet<number> | undefined, varied: boolean): Generator<void,void> {
    for (const b of buildings) this.solids.push(normalize(b));
    yield;
    findPodiums(this.solids);
    yield;
    // An open roof on posts hides nobody's wall.
    const open = new Set(varied ? buildings.filter(isCanopy).map(b => b.id) : []);
    const original = new Nearby(this.solids.filter(s => !open.has(s.id)).map(s => ({...s})));
    const streets = roadEdges(roads), parcels: Parcel[] = [];
    for (const [i,solid] of this.solids.entries()) {
      if (open.has(solid.id)) continue;
      parcels.push(layout(buildings[i]!,solid,original,streets,
        !(customFronts?.has(solid.id) && lakeShell(buildings[i]!) === 'bowl') && !(varied && isResort(solid.id)), varied));
      yield;
    }
    this.atlas = new SignAtlas(parcels.flatMap(p => p.shops), varied ? 0.375 : 1, true);
    yield* this.atlas.work;
    if (!this.solids.length) return;
    const envelope = new Envelope();
    const sheets = new FacadeSheets(), painted = new KindSheets(), plain = new KindSheets(servicePaints,'Side and back walls');
    const cells = new Map<string,DetailCell>();
    const roofs = new Batch();
    const signs = new SignFaces(this.atlas), stock = new StockFaces(), old = new OldTown();
    for (const parcel of parcels) {
      yield;
      const {solid,roof,shops} = parcel;
      // Keep this podium in the support pass and collision map. The resident
      // frontage supplies its own roof and walls, but no interactive shops.
      if (varied && isResort(solid.id)) { collisionWalls(this.colliders, solid, roof, solid.base, solid.height); continue; }
      if (!shops.length && customFronts?.has(solid.id)) {
        if (lakeShell(parcel.source) === 'bowl') addBowl(envelope,roof);
        collisionWalls(this.colliders, solid, roof, solid.base, solid.height);
        continue;
      }
      for (const face of parcel.faces) {
        const ix=Math.floor(face.x/cellMetres), iz=Math.floor(face.z/cellMetres);
        const key=ix+'/'+iz;
        let cell=cells.get(key);
        if (!cell) cells.set(key,cell=new DetailCell(ix,iz));
        cell.panels.push({parcel,face});
      }
      if (parcel.lower) {
        collisionWalls(this.colliders, solid, solid.points, solid.base, shopHeight);
        collisionWalls(this.colliders, solid, roof, shopHeight, solid.height);
        envelope.walls(solid.points, solid.base, shopHeight, 0x594e47);

        envelope.cap(roof,shopHeight,false,0xb8a78e);
      } else {
        collisionWalls(this.colliders, solid, roof, solid.base, solid.height);

      }
      if (varied && landmarks.has(solid.id)) old.add(solid.id,roof,solid.height,i => {
        // What a taller neighbour leaves of this wall.
        const a=roof[i]!, b=roof[(i+1)%roof.length]!, x=(a[0]+b[0])/2, z=(a[1]+b[1])/2;
        let y=Infinity;
        for (const f of parcel.faces) if (f.level !== 'behind') {
          const u=(f.x-x)*f.c-(f.z-z)*f.s, v=(f.x-x)*f.s+(f.z-z)*f.c, l=Math.hypot(b[0]-a[0],b[1]-a[1]);
          if (Math.abs(v) < 0.02 && Math.abs(u) < l/2+0.02 && f.c*(b[0]-a[0])-f.s*(b[1]-a[1]) > l*0.999) y=Math.min(y,f.y);
        }
        return y === Infinity ? 0 : y;
      }, i => {
        const a=roof[i]!, b=roof[(i+1)%roof.length]!, l=Math.hypot(b[0]-a[0],b[1]-a[1]);
        return facesStreet((a[0]+b[0])/2,(a[1]+b[1])/2,(b[0]-a[0])/l,-(b[1]-a[1])/l,streets);
      });
      if (!parcel.own) {
        elevations(parcel,envelope,sheets,painted,plain);
        roofPlant(parcel,roofs);
        crown(parcel,envelope,false);
      }
      envelope.cap(solid.points, solid.base, false, 0x847567);
    }
    if (open.size) {
      yield;
      const shelters = buildings.flatMap((b,i) => open.has(b.id) && b.id !== 1194065806 ? [{...b,top:this.solids[i]!.height,ring:this.solids[i]!.points}] : []);
      const roofs = canopies(shelters.filter(b => !isStation(b.id)),roads);
      yield;
      if (shelters.some(b => isStation(b.id))) yield* stationBoards();
      const fuel = fuelStations(shelters.filter(b => isStation(b.id)),roads);
      this.add(roofs.group,fuel.group);
      yield;
      for (const b of [...roofs.solids,...fuel.solids]) { const s = {...b,kind:'column' as const,seed:0,id:postId,mappedBase:b.base ?? 0,heightSource:'estimated' as const}; this.colliders.push({...s,points:boxRing(s)}); }
    }
    if (!old.empty) {
      yield;
      const town = old.group();
      this.add(town.group); this.ours.push(town.dispose); this.night = town.night;
      yield;
    }
    if (varied && this.solids.some(s => s.id === senado.key)) {
      const square = senadoSquare();
      this.add(square.group); this.ours.push(square.dispose,layArcades([senado.ring],true));
      for (const s of square.solids) this.colliders.push({...s,kind:'column',seed:0,id:senado.key,points:boxRing({...s,kind:'column',seed:0}),base:0,mappedBase:0,height:0.95,heightSource:'estimated'});
      yield;
    }
    if (varied && this.solids.some(s => s.id === carmo.key)) {
      const ground = calcada(carmo.ring,.42,.907,true);
      this.add(ground.floor,pots(carmo.pots)); this.ours.push(ground.drop,layArcades([carmo.ring],true));
      for (const [x,z] of carmo.pots) { const b = {x,z,width:1,depth:1,yaw:0,kind:'column' as const,seed:0}; this.colliders.push({...b,id:carmo.key,points:boxRing(b),base:0,mappedBase:0,height:.7,heightSource:'estimated'}); }
      yield;
    }
    for (const [id,lay] of [[192573688,largoDeSaoDomingos],[330368426,largoDaSe],[279952093,largoDeSaoLourenco],[319660137,largoDeSantoAntonio],[543839830,pracaDeCamoes],[192183185,largoDeSaoPaulo],[46510080,monteFort],[241618691,linFung],[1111251972,kunIam],[347579898,mongHa],[306158878,redMarket],[173864406,borderGate],[192180012,romanArena],[192179932,dutchRow],[192179965,babylonFront],[192180007,venetianTower],[327578499,harbourFronts],[1194065806,()=>boulevardSails((x,z)=>!this.solids.some(s=>s.id!==1194065806&&!open.has(s.id)&&nearRing(x,z,s.points as [number,number][])))]] as const) if (varied && this.solids.some(s => s.id === id)) {
      const square = lay(), own = {kind:'column' as const,seed:0,id:id+1e9,mappedBase:0,heightSource:'estimated' as const};
      this.add(square.group); this.ours.push(square.dispose);
      for (const b of square.solids) this.colliders.push({...own,...b,points:boxRing({...own,...b})});
      yield;
    }
    if (varied && this.solids.some(s => s.id === 389129453)) {
      const square = largoDeSantoAgostinho(), own = {kind:'column' as const,seed:0,id:823303474,mappedBase:0,heightSource:'estimated' as const};
      this.add(square.group); this.ours.push(square.dispose);
      for (const b of square.solids) this.colliders.push({...own,...b,points:boxRing({...own,...b})});
      yield;
    }
    if (varied && this.solids.some(s => s.id === 761767148)) {
      const square = largoDoLilau(), own = {kind:'column' as const,seed:0,id:231345560,mappedBase:0,heightSource:'estimated' as const};
      this.add(square.group); this.ours.push(square.dispose);
      for (const b of square.solids) this.colliders.push({...own,...b,points:boxRing({...own,...b})});
      yield;
    }
    if (varied && this.solids.some(s => s.id === 866696085)) {
      const square = ponteHorta(), own = {kind:'column' as const,seed:0,id:168020944,mappedBase:0,heightSource:'estimated' as const};
      this.add(square.group); this.ours.push(square.dispose);
      for (const b of square.solids) this.colliders.push({...own,...b,points:boxRing({...own,...b})});
      yield;
    }
    if (varied && this.solids.some(s => s.id === 192187333)) {
      const hill = barraHill(), ground = calcada(barra,.96,-.28,true);
      this.add(hill.group,ground.floor); this.ours.push(hill.dispose,ground.drop,layArcades([barra],true));
      const own = {kind:'column' as const,seed:0,id:192187333,mappedBase:0,heightSource:'estimated' as const};
      for (const b of hill.blocks) this.colliders.push({...own,...b,points:boxRing({...own,...b})});
      for (const r of hill.rocks) { const b = {...own,x:r.x,z:r.z,width:r.w*.8,depth:r.w*.8,yaw:0}; this.colliders.push({...b,points:boxRing(b),base:r.y-.4,height:r.h*.9+.4}); }
      const night = this.night; this.night = k => { night?.(k); hill.night(k); };
      yield;
    }
    const paving = parcels.flatMap(p => p.arcade?.paving ?? []);
    if (paving.length) {
      this.unpave = layArcades(paving.map(p => p.points));
      const floor = pavingMesh(paving,ring => ShapeUtils.triangulateShape(ring.map(([x,z]) => new Vector2(x,z)),[]));
      if (floor) this.add(floor);
    }
    yield;
    this.permanent = roofs.pack();
    this.add(envelope.mesh());
    yield;
    const facade = sheets.mesh();
    if (facade) {
      this.add(facade);
      this.lights.push({material:facade.material,base:0.028,power:1.17});
    }
    for (const cell of cells.values()) {
      cell.prepare(signs,stock,this.colliders,this.shops);
      this.cells.push(cell);
      yield;
    }
    const eye = camera ?? {x:this.solids[0]!.x,z:this.solids[0]!.z};
    for (const cell of this.cells) { cell.select(eye); yield; }
    this.fresh = true;
    const back = plain.mesh();
    if (back) {
      this.add(back);
      this.lights.push({material:back.material,base:0.02,power:1.1});
    }
    yield;
    const walls = painted.mesh();
    if (walls) {
      this.add(walls);
      this.lights.push({material:walls.material,base:0.02,power:1.1});
    }
    yield;
    const goods = yield* stock.making();
    if (goods) {
      this.stocked = true;
      this.add(goods);
      this.lights.push({material:goods.material,power:1.05,base:0.2});
    }
    yield;
    this.add(this.pool);
    const labels = signs.mesh();
    if (labels) {
      this.add(labels);
      this.lights.push({material:labels.material, power:1.72,base:0.28});
      if (varied) this.add(this.nearSigns = new NearSigns(signs.boards));
    }
    yield;
    this.update(eye,0);
  }

  update(camera: Camera, night01 = 0) {
    const y = camera.y ?? 0;
    if (Math.abs(camera.x-this.lastX) + Math.abs(y-this.lastY) + Math.abs(camera.z-this.lastZ) > 1.35) {
      this.lastX=camera.x;
      this.lastY=y;
      this.lastZ=camera.z;
      let dirty = this.fresh;
      this.fresh = false;
      for (const cell of this.cells) if (cell.select(camera)) dirty=true;
      if (dirty) this.pool.replace([this.permanent,...this.cells.map(cell=>cell.active())]);
    }
    const night = Number.isFinite(night01) ? Math.min(1,Math.max(0,night01)) : 0;
    this.pool.setNight(night);
    this.night?.(night);
    this.nearSigns?.update(camera, night);
    for (const lamp of this.lights) lamp.material.emissiveIntensity = (lamp.base ?? 0) + lamp.power * night;
  }

  dispose() {
    this.unpave?.();
    for (const done of this.ours.splice(0)) done();
    this.unpave = undefined;
    this.nearSigns?.release();
    this.nearSigns = undefined;
    this.traverse(object => {
      if (!(object instanceof Mesh)) return;
      object.geometry.dispose();
      object.material.dispose();
      if (object instanceof InstancedMesh) object.dispose();
    });
    if (this.stocked) {this.stocked = false;StockFaces.release();}
    this.pool.release();
    this.permanent.length=0;
    this.cells.length = 0;
    this.atlas?.dispose();
    this.lights.length = 0;
    this.clear();
  }
}

/** The same walls as the finished block, without shops, sills and balconies: a
 * building keeps its face while somebody drives up to it. `each` hears of every one in turn. */
export function plainWalls(buildings: readonly MappedBuilding[], roads: readonly MappedRoad[], take: (b: MappedBuilding, s: MappedCollider) => boolean,
  out: {envelope: Envelope; sheets: FacadeSheets; painted: KindSheets; plain: KindSheets}, each: (id: number) => void) {
  const sound: MappedBuilding[] = [], solids: MappedCollider[] = [];
  for (const b of buildings) try { const s = normalize(b); sound.push(b); solids.push(s); } catch { /* An outline that cannot be drawn near by either. */ }
  findPodiums(solids);
  const streets = roadEdges(roads), original = new Nearby(solids.map(s => ({...s})));
  solids.forEach((solid, i) => {
    const source = sound[i]!;
    if (isCanopy(source) || !take(source, solid) || solid.height - solid.base < .5) return;
    const parcel = layout(source, solid, original, streets, true, true);
    elevations(parcel, out.envelope, out.sheets, out.painted, out.plain);
    for (const f of parcel.faces) if (f.shop) {
      // A lit window under a darker board stands for the shop.
      out.envelope.wall(at(f,-f.width/2,0), at(f,f.width/2,0), 0, 3.1, 0x8f8a80);
      out.envelope.wall(at(f,-f.width/2,0), at(f,f.width/2,0), 3.1, shopHeight, [0x9b4a40,0x3f6a5e,0xc9bda4,0x3c5f7c,0xb9853f][f.seed%5]!);
    }
    if (parcel.arcade) { out.envelope.walls(parcel.arcade.ring, 0, shopHeight, 0x594e47); out.envelope.cap(parcel.roof, shopHeight, false, 0xb8a78e); }
    if (parcel.own) out.envelope.cap(parcel.roof, parcel.deck, true, 0x898c8d); else crown(parcel,out.envelope,true);
    if (solid.mappedBase > 0) out.envelope.cap(parcel.roof, solid.base, false, 0x5d6265);
    each(solid.id);
  });
}

export function createFootprintBlock(buildings: readonly MappedBuilding[], roads: readonly MappedRoad[], camera?: Camera, customFronts?: ReadonlySet<number>, varied = false, staged = false) {
  return new FootprintBlock(buildings, roads, camera, customFronts, varied, staged);
}
