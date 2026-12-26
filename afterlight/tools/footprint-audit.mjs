import { readFile } from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createFootprintBlock} from '../src/city/footprint.ts';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const root=resolve(process.argv[2]||'.');
const {CityIndex}=await import(pathToFileURL(resolve(root,'src/world/index.ts')));
const raw=await readFile(resolve(root,'public/macao.json.gz'));
const city=JSON.parse(gunzipSync(raw));
const index=new CityIndex(city);
const ringArea=points=>points.reduce((sum,[ax,az],i)=>{const [bx,bz]=points[(i+1)%points.length];return sum+ax*bz-az*bx},0)/2;
function turn(a,b,p){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);}
function crossing(points) {
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    for(let j=i+2;j<points.length;j++){
      if(i===0&&j===points.length-1)continue;
      const c=points[j],d=points[(j+1)%points.length];
      if(turn(a,b,c)*turn(a,b,d)<-1e-8&&turn(c,d,a)*turn(c,d,b)<-1e-8)return true;
    }
  }
  return false;
}
function inside(x,z,loop) {
  let result=false;
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const [ax,az]=loop[i], [bx,bz]=loop[j];
    if((az>z)!==(bz>z) && x<(bx-ax)*(z-az)/(bz-az)+ax)result=!result;
  }
  return result;
}
function hits(p,b){
  if(b.base>1.8 || b.base+b.height<0.1) return false;
  const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
  const du=Math.max(0,Math.abs(dx*c-dz*s)-b.width/2);
  const dv=Math.max(0,Math.abs(dx*s+dz*c)-b.depth/2);
  return du*du+dv*dv<0.32*0.32;
}
const centers=new Map([['origin',[0,0]]]);
if(process.argv[3]==='full') for(const item of city.buildings){
  const x=Math.round(item.points[0][0]/420)*420,z=Math.round(item.points[0][1]/420)*420;
  centers.set(x+'/'+z,[x,z]);
}
const ids=new Set(),invalid=new Set(),sourceCrossing=new Set(),newCrossing=new Set(),blocked=new Set(),insideWall=new Set();
let counts=0,peakBuild=0,peakTriangles=0,peakMeshes=0,peakBuildings=0,peakObstacles=0,peakCenter,arcades=0,sampled=0;
const elapsed=[];
for(const [key,[x,z]] of centers) {
  const district=index.select(x,z,220);
  if(!district.buildings.length)continue;
  const start=performance.now();
  const b=createFootprintBlock(district.buildings,district.roads,{x,z});
  const dt=performance.now()-start;
  peakBuild=Math.max(peakBuild,dt);
  elapsed.push(dt);
  peakBuildings=Math.max(peakBuildings,b.solids.length);
  peakObstacles=Math.max(peakObstacles,b.colliders.length);
  const inputs=new Map(district.buildings.map(q=>[q.id,q]));
  for(const p of b.solids) {
    ids.add(p.id);counts++;
    const shape=inputs.get(p.id).points;
    if(crossing(shape))sourceCrossing.add(p.id);
    if(!sourceCrossing.has(p.id)&&crossing(p.points))newCrossing.add(p.id);
    if(ringArea(p.points)>=-0.001||p.height<=p.base||!Number.isFinite(p.base+p.height)||
       Math.abs(ringArea(p.points))>Math.abs(ringArea(shape))+0.002)invalid.add(p.id);
  }
  for(const p of b.shops) {
    arcades++;
    const issue=b.colliders.find(o=>hits(p,o));
    if(issue)blocked.add([p.seed,issue.id,issue.kind].join('/'));
    const shell=b.solids.find(o=>o.base<1.8 && Math.abs(p.x-o.x)<o.width/2 && Math.abs(p.z-o.z)<o.depth/2&&inside(p.x,p.z,o.points));
    if(shell)insideWall.add([p.seed,shell.id].join('/'));
  }
  let tris=0,meshes=0;
  b.traverseVisible(o=>{
    if(!o.isMesh)return;
    meshes++;
    tris+=(o.count||1)*(o.geometry.index?.count||o.geometry.attributes.position.count)/3;
    if(o.isInstancedMesh) {
      for(let i=0;i<o.count*16;i++)if(!Number.isFinite(o.instanceMatrix.array[i]))throw Error('Non-finite transform');
    }
  });
  if(tris>peakTriangles){peakTriangles=tris;peakCenter=key;}
  peakMeshes=Math.max(peakMeshes,meshes);
  b.dispose();sampled++;
}
elapsed.sort((a,b)=>a-b);
const overview = s=>({count:s.size,examples:[...s].slice(0,12)});
const result={asOf:city.meta.asOf,sha256:createHash('sha256').update(raw).digest('hex'),
  attribution:city.meta.attribution,licence:city.meta.licence,sampled,counts,unique:ids.size,total:city.buildings.length,
  arcades,peakBuildings,peakObstacles,peakTriangles,peakMeshes,peakCenter,peakBuild,
  medianMs:elapsed[Math.floor(elapsed.length/2)],p95Ms:elapsed[Math.floor(elapsed.length*.95)],
  sourceCrossing:overview(sourceCrossing),newCrossing:overview(newCrossing),invalid:overview(invalid),
  blocked:overview(blocked),insideWall:overview(insideWall)};
console.log(JSON.stringify(result,null,2));
if(invalid.size || newCrossing.size || blocked.size || insideWall.size || (process.argv[3]==='full'&&ids.size!==city.buildings.length))process.exitCode=1;
