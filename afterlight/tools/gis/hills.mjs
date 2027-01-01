// The hills of Macau as ground to walk on, from the licensed GLO-30 surface model.
// node tools/gis/hills.mjs <N22E113.tif> <public/macao.json.gz> <out.bin>
// Streets, houses and water are mapped flat, so a hill only rises where there is
// room between them: as high as the survey, never steeper than one in `slope`.
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync,inflateSync} from 'node:zlib'
import {jointed,trenches} from '../../src/world/cuts.ts'
import {refineMarineRoads} from '../../src/world/marine-roads.ts'
import {hillHeight,raiseHills,readHills} from '../../src/world/hills.ts'
import {gradedRoads} from '../../src/world/street.ts'
import {guiaDeck,toe} from '../../src/roma/guia-profile.ts'
import {trails} from '../../src/roma/guia-survey.ts'
const [tif,map,out]=process.argv.slice(2),b=readFileSync(tif)
if(createHash('sha256').update(b).digest('hex')!=='074e13244e6da6745bcf76150fdc6e06f774140a7aac796785922fce962eacbb')throw Error('Check the source version before refreshing')
const size=3600,tile=1024,tag={};{let o=b.readUInt32LE(4);const n=b.readUInt16LE(o);for(let i=0;i<n;i++){const q=o+2+i*12;tag[b.readUInt16LE(q)]=[b.readUInt32LE(q+4),b.readUInt32LE(q+8)]}}
const tiles=new Map(),load=k=>{
  let t=tiles.get(k);if(t)return t
  const raw=inflateSync(b.subarray(b.readUInt32LE(tag[324][1]+k*4),b.readUInt32LE(tag[324][1]+k*4)+b.readUInt32LE(tag[325][1]+k*4)))
  t=new Float32Array(tile*tile);const row=tile*4,view=Buffer.alloc(4)
  for(let y=0;y<tile;y++){const s=y*row;for(let i=1;i<row;i++)raw[s+i]=(raw[s+i]+raw[s+i-1])&255;for(let x=0;x<tile;x++){for(let c=0;c<4;c++)view[c]=raw[s+c*tile+x];t[y*tile+x]=view.readFloatBE(0)}}
  tiles.set(k,t);return t}
const px=(c,r)=>load(Math.floor(r/tile)*4+Math.floor(c/tile))[r%tile*tile+c%tile]
const R=6378137,C=.9267075486066869,K=.3757833409763995,lat0=22.1893276,lon0=113.5525348,deg=180/Math.PI
// Canopy and single roofs off: a low share of each neighbourhood.
const calm=new Map(),soft=(c,r)=>{const k=r*size+c;let v=calm.get(k);if(v===undefined){const a=[];for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)a.push(px(c+i,r+j));a.sort((p,q)=>p-q);v=.5*a[3]+.5*Math.min(px(c,r),a[6])-5;calm.set(k,v)}return v}
const height=(x,z)=>{const e=C*x+K*z,n=K*x-C*z,lat=lat0+n/R*deg*1.00283,lon=lon0+e/(R*Math.cos(lat0/deg))*deg*.99952,c=(lon-113)*size-.5,r=(23-lat)*size-.5,i=Math.floor(c),j=Math.floor(r),u=c-i,v=r-j;return (soft(i,j)*(1-u)+soft(i+1,j)*u)*(1-v)+(soft(i,j+1)*(1-u)+soft(i+1,j+1)*u)*v}
const city=JSON.parse(gunzipSync(readFileSync(map))),step=8,x0=-5200,z0=-3600,nx=1120,nz=1600
// Distance to the nearest thing that must stay flat, on a grid twice as fine.
const f=2,g=step/f,NX=nx*f,NZ=nz*f,flat=new Uint8Array(NX*NZ)
const set=(x,z,v=1)=>{const i=Math.round((x-x0)/g),j=Math.round((z-z0)/g);if(i>=0&&j>=0&&i<NX&&j<NZ)flat[j*NX+i]=v}
const fill=(p,v)=>{const zs=p.map(q=>q[1]);for(let j=Math.max(0,Math.ceil((Math.min(...zs)-z0)/g));j<=Math.min(NZ-1,(Math.max(...zs)-z0)/g);j++){const z=z0+j*g,hit=[];for(let i=0,k=p.length-1;i<p.length;k=i++){const [a,c]=p[i],[d,e]=p[k];if((c>z)!==(e>z))hit.push((d-a)*(z-c)/(e-c)+a)}hit.sort((a,c)=>a-c);for(let h=0;h+1<hit.length;h+=2)for(let i=Math.max(0,Math.ceil((hit[h]-x0)/g));i<=Math.min(NX-1,(hit[h+1]-x0)/g);i++)flat[j*NX+i]=v}}
const line=(p,half,closed)=>{for(let i=closed?0:1;i<p.length;i++){const a=p[(i+p.length-1)%p.length],c=p[i],l=Math.hypot(c[0]-a[0],c[1]-a[1]),n=Math.ceil(l/g)+1;for(let k=0;k<=n;k++){const x=a[0]+(c[0]-a[0])*k/n,z=a[1]+(c[1]-a[1])*k/n;const m=Math.ceil(half/g);for(let u=-m*g;u<=m*g;u+=g)for(let v=-m*g;v<=m*g;v+=g)if(Math.hypot(u,v)<=half)set(x+u,z+v)}}}
flat.fill(1);for(const p of [...city.land,...city.parks])fill(p.points,0)
for(const p of city.land)line(p.points,2,true)
for(const p of city.water){fill(p.points,1);line(p.points,2,true)}
// The fort on Guia stands on a knoll built by hand; the ridge runs on under it.
const inside=(x,z,p)=>{let a=false;for(let i=0,j=p.length-1;i<p.length;j=i++)if(p[i][1]>z!==p[j][1]>z&&x<(p[j][0]-p[i][0])*(z-p[i][1])/(p[j][1]-p[i][1])+p[i][0])a=!a;return a}
// On the ridge itself the tanks and pavilions are mapped with the height of their tops over the sea:
// the ground goes up to them instead of staying down for them. At the foot of it houses keep their room.
const ridges=[170004499,192194480].map(id=>city.parks.find(p=>p.id===id).points),onRidge=(x,z)=>ridges.some(p=>inside(x,z,p)),upon=p=>{const n=p.points.length,x=p.points.reduce((a,q)=>a+q[0],0)/n,z=p.points.reduce((a,q)=>a+q[1],0)/n;return z<-800&&onRidge(x,z)}
for(const p of city.buildings)if(!upon(p)){fill(p.points,1);line(p.points,1,true)}
for(const r of city.roads)if(!r.tunnel)line(r.points,r.width/2+1)
// Nor may it close the open ramp that leads down into a tunnel.
{const roads=jointed(refineMarineRoads(city.roads));for(const q of trenches(roads,gradedRoads(roads)))if(q.open)line([q.a,q.b],q.road.width/2+4)}
// Built by hand already: the slope behind the A-Ma Temple.
for(const p of city.parks)if(p.id===206824413)fill(p.points,1)
// The lakeside by the Wynn is level ground: there the survey took the towers for a hill.
{const p=[[-770,-210],[-480,-210],[-480,30],[-770,30]];fill(p,1);line(p,1,true)}
// Lin Fung temple, whose roofs and old trees the survey took for ground.
{const p=[[408,-2336],[372,-2338],[350,-2303],[374,-2284],[424,-2256],[452,-2300]];fill(p,1);line(p,1,true)}
// Camões Square lies level before its hill.
{const p=[[-855,-1530],[-795,-1530],[-786,-1560],[-788,-1572],[-816,-1575.5],[-846,-1577]];fill(p,1);line(p,1,true)}
const d=new Float32Array(NX*NZ);for(let i=0;i<d.length;i++)d[i]=flat[i]?0:1e6
const q=Math.SQRT2;for(const s of [1,-1])for(let j0=0;j0<NZ;j0++)for(let i0=0;i0<NX;i0++){const j=s>0?j0:NZ-1-j0,i=s>0?i0:NX-1-i0,k=j*NX+i;let m=d[k];if(!m)continue
  for(const [a,c,w] of [[-s,0,1],[0,-s,1],[-s,-s,q],[s,-s,q]]){const u=i+a,v=j+c;if(u>=0&&v>=0&&u<NX&&v<NZ)m=Math.min(m,d[v*NX+u]+w)}d[k]=m}
const steep=new Uint8Array(nx*nz);for(let j=150;j<370;j++)for(let i=640;i<740;i++)steep[j*nx+i]=onRidge(x0+i*step,z0+j*step)?1:0
const slope=.62,clear=step*q+3,h=new Float32Array(nx*nz)
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const m=d[j*f*NX+i*f]*g-clear;if(m>0){const X=x0+i*step,Z=z0+j*step,y=height(X,Z),c=(steep[j*nx+i]?1.35:slope)*m;if(y>0)h[j*nx+i]=y*c/Math.pow(y**4+c**4,.25)}}
// One pass of smoothing that never lifts a node that has to stay down.
const s=h.slice();for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){const k=j*nx+i;if(h[k])s[k]=Math.min((steep[k]?1.35:slope)*(d[j*f*NX+i*f]*g-clear),.5*h[k]+.125*(h[k-1]+h[k+1]+h[k-nx]+h[k+nx]))}
// Only real hills: each piece of high ground that reaches fourteen metres somewhere, and
// three lower ones looked up on the map: Camões Garden, the slope by Montanha Russa, the reservoir walk.
const named=[[-784,-1680],[504,-1632],[712,-1272]]
const seen=new Uint8Array(nx*nz),keep=new Uint8Array(nx*nz),list=[]
for(let k=0;k<s.length;k++)if(s[k]>.05&&!seen[k]){const stack=[k],part=[];seen[k]=1;let top=0,at=k;while(stack.length){const c=stack.pop();part.push(c);if(s[c]>top){top=s[c];at=c}for(const e of [c-1,c+1,c-nx,c+nx])if(e>=0&&e<s.length&&!seen[e]&&s[e]>.05){seen[e]=1;stack.push(e)}}
  const px=x0+at%nx*step,pz=z0+Math.floor(at/nx)*step,across=px<-4000||pz<-3200||px<-2600&&pz<0
  if((top>=14&&part.length>60||named.some(n=>Math.hypot(n[0]-px,n[1]-pz)<40))&&!across){for(const c of part)keep[c]=1;list.push([Math.round(top),part.length,x0+at%nx*step,z0+Math.floor(at/nx)*step])}}
// Round the fort its own slope, steps and trees show wherever they stand higher; its walks stay clear.
const apart=(x,z,[a,b],[c,e])=>{const u=c-a,v=e-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));return Math.hypot(x-a-t*u,z-b-t*v)},ours=new Set()
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
  const x=x0+i*step,z=z0+j*step,k=j*nx+i,deck=guiaDeck(x,z);if(deck===undefined||!s[k])continue
  if(Object.values(trails).some(p=>p.some((q,n)=>n&&apart(x,z,p[n-1],q)<11)))s[k]=Math.min(s[k],Math.max(0,deck-4))
  if(deck>s[k]-3)ours.add(k)
}
// The top bit marks nodes a footpath passes, so that no tree grows on it.
const trod=new Uint8Array(nx*nz);for(const p of city.paths)for(let i=1;i<p.points.length;i++){const [a,c]=p.points[i-1],[e,g1]=p.points[i],m=Math.ceil(Math.hypot(e-a,g1-c)/2)+1;for(let k=0;k<=m;k++){const u=Math.round((a+(e-a)*k/m-x0)/step),v=Math.round((c+(g1-c)*k/m-z0)/step);if(u>=0&&v>=0&&u<nx&&v<nz)trod[v*nx+u]=1}}
for(const k of ours)trod[k]=1
// Nor does one grow through a roof up there.
for(const b of city.buildings)if(upon(b))for(const k of trod.keys()){const i=k%nx,j=Math.floor(k/nx),x=x0+i*step,z=z0+j*step;if(Math.abs(x-b.points[0][0])<90&&Math.abs(z-b.points[0][1])<90&&(inside(x,z,b.points)||b.points.some((q,n)=>apart(x,z,q,b.points[(n+1)%b.points.length])<7)))trod[k]=1}
const n=16,chunks=[];for(let J=0;J<nz/n;J++)for(let I=0;I<nx/n;I++){const c=new Uint16Array(n*n);let any=false;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=(J*n+j)*nx+I*n+i;if(keep[k]){c[j*n+i]=Math.round(s[k]*20);any||=c[j*n+i]>0;if(c[j*n+i]&&trod[k])c[j*n+i]|=0x8000}}if(any)chunks.push([I,J,c])}
const head=new Int32Array([0x4c4c4948,x0,z0,step,n,chunks.length]),body=chunks.map(([I,J,c])=>Buffer.concat([Buffer.from(new Uint16Array([I,J]).buffer),Buffer.from(c.buffer)]))
writeFileSync(out,gzipSync(Buffer.concat([Buffer.from(head.buffer),...body]),{level:9,mtime:0}))
console.log(chunks.length,'chunks',list.length,'hills');console.log(list.sort((a,c)=>c[0]-a[0]).slice(0,30).map(l=>l.join(' ')).join('\n'))
// Houses, tanks and pavilions on the ridge: the lowest ground under each, and how high it stands over that.
const raised=readHills(new Uint8Array(gunzipSync(readFileSync(out))).buffer);raiseHills(raised)
const houses=city.buildings.filter(b=>upon(b)&&!inside(...b.points[0],toe)).map(b=>{const at=b.points.map(p=>hillHeight(...p)),low=Math.min(...at),top=Math.max(...at),own=(b.height??0)-low;if(top-low>20)return [b.id,Math.round(low*10)/10,Math.round(top-low+4)];return [b.id,Math.round(low*10)/10,Math.round((own>2.6&&own<9?own:b.height?5.5:3.6)*10)/10]}).filter(r=>r[1]>1.5||r[2]>20)
writeFileSync(new URL('../../src/world/ridge-houses.ts',import.meta.url),`/** What stands on Guia: id, the ground under it, its own height. From tools/gis/hills.mjs. */\nexport const ridgeHouses:readonly (readonly [number,number,number])[]=${JSON.stringify(houses)}\n`)
console.log(houses.length,'houses on the ridge')
