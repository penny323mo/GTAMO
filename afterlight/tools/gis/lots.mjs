/** Finds the vacant ground of Cotai: land with no road, building, garden or water on it.
 * It is grass there, not paving. node tools/gis/lots.mjs public/macao.json.gz src/world/vacant-lots.ts */
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const [from,to]=process.argv.slice(2),city=JSON.parse(gunzipSync(readFileSync(from))),step=3,x0=-2050,z0=4130,w=Math.ceil(2450/step),h=Math.ceil(1900/step)
const free=new Uint8Array(w*h),fill=(p,v)=>{const zs=p.map(q=>q[1]);for(let j=Math.max(0,Math.floor((Math.min(...zs)-z0)/step));j<=Math.min(h-1,Math.ceil((Math.max(...zs)-z0)/step));j++){const z=z0+(j+.5)*step,c=[];p.forEach((a,i)=>{const b=p[(i+1)%p.length];if(a[1]>z!==b[1]>z)c.push(a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))});c.sort((a,b)=>a-b);for(let k=0;k+1<c.length;k+=2)for(let i=Math.max(0,Math.ceil((c[k]-x0)/step-.5));i<w&&x0+(i+.5)*step<c[k+1];i++)free[j*w+i]=v}}
const brush=(p,r,closed)=>{for(let i=closed?0:1;i<p.length;i++){const a=p[(i+p.length-1)%p.length],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],l=dx*dx+dz*dz||1;for(let j=Math.max(0,Math.floor((Math.min(a[1],b[1])-r-z0)/step));j<h&&z0+j*step<Math.max(a[1],b[1])+r;j++)for(let q=Math.max(0,Math.floor((Math.min(a[0],b[0])-r-x0)/step));q<w&&x0+q*step<Math.max(a[0],b[0])+r;q++){const x=x0+(q+.5)*step-a[0],z=z0+(j+.5)*step-a[1],t=Math.min(1,Math.max(0,(x*dx+z*dz)/l));if((x-t*dx)**2+(z-t*dz)**2<r*r)free[j*w+q]=0}}}
for(const p of city.land)fill(p.points,1)
for(const p of [...city.water,...city.parks]){fill(p.points,0);brush(p.points,2.5,true)}
for(const b of city.buildings){fill(b.points,0);brush(b.points,9,true)}
for(const r of city.roads)brush(r.points,r.width/2+5.5)
for(const r of city.paths)brush(r.points,(r.width||2)/2+1)
const grow=(s,on)=>{const o=s.slice();for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(s[j*w+i]===on)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=i+a,z=j+b;if(x<0||z<0||x>=w||z>=h)continue;o[z*w+x]=on}return o}
let g=free;for(const on of [0,0,1,1])g=grow(g,on)
const seen=new Int32Array(w*h),out=[];let n=0
const at=(i,j)=>i>=0&&j>=0&&i<w&&j<h?seen[j*w+i]:0
const thin=(p,e)=>{if(p.length<3)return p;const a=p[0],b=p.at(-1),l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;let m=0,k=0;p.forEach((q,i)=>{const d=l<1.1?Math.hypot(q[0]-a[0],q[1]-a[1]):Math.abs((q[0]-a[0])*(b[1]-a[1])-(q[1]-a[1])*(b[0]-a[0]))/l;if(d>m){m=d;k=i}});return m>e?[...thin(p.slice(0,k+1),e).slice(0,-1),...thin(p.slice(k),e)]:[a,b]}
for(let s=0;s<w*h;s++)if(g[s]&&!seen[s]){
  n++;const q=[s];seen[s]=n;let c=0;while(q.length){const k=q.pop();c++;const i=k%w,j=(k-i)/w;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=i+a,z=j+b,m=z*w+x;if(x>=0&&z>=0&&x<w&&z<h&&g[m]&&!seen[m]){seen[m]=n;q.push(m)}}}
  if(c*step*step<700)continue
  // Walk round the outside with the lot on the right hand.
  const i0=s%w,j0=(s-i0)/w,ring=[];let x=i0,z=j0,dx=1,dz=0;do{ring.push([x,z]);const cell=(a,b)=>at(x+(dx+a-1)/2,z+(dz+b-1)/2)===n,left=cell(dz,-dx),right=cell(-dz,dx);if(left){[dx,dz]=[dz,-dx]}else if(!right){[dx,dz]=[-dz,dx]}x+=dx;z+=dz}while((x!==i0||z!==j0)&&ring.length<9000)
  const half=ring.length>>1,p=[...thin(ring.slice(0,half+1),1.1).slice(0,-1),...thin([...ring.slice(half),ring[0]],1.1).slice(0,-1)].map(([a,b])=>[x0+a*step,z0+b*step])
  out.push(p)
}
// Date palms line the Strip: one row between the carriageways, one outside each.
const line=ids=>ids.flatMap((id,i)=>{const p=city.roads.find(r=>r.id===id).points;return i?p.slice(1):p})
const south=line([744935601,820457994,1014940193]),back=[...line([306158889,491620421]),...line([370219349]).slice(1)]
const near=(x,z,p)=>{let m=1e9;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));m=Math.min(m,Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz))}return m}
const inside=(x,z,p)=>{let c=false;p.forEach((a,i)=>{const b=p[(i+1)%p.length];if(a[1]>z!==b[1]>z&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))c=!c});return c}
const local=city.roads.filter(r=>r.points.some(p=>p[0]>-1100&&p[0]<-400&&p[1]>4300&&p[1]<5400)),solid=[...city.buildings,...city.water].filter(b=>Math.abs(b.points[0][0]+700)<500&&Math.abs(b.points[0][1]-4850)<700)
const palms=[];for(const [p,side] of [[south,-1],[south,1],[back,-1],[back,1]]){let left=0;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],l=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/l,(b[1]-a[1])/l];let t=left;for(;t<l;t+=13){const x=a[0]+u[0]*t-u[1]*side*7.9,z=a[1]+u[1]*t+u[0]*side*7.9
  if(z<4440||z>5215||local.some(r=>near(x,z,r.points)<r.width/2+1.6)||solid.some(b=>inside(x,z,b.points)||near(x,z,[...b.points,b.points[0]])<3)||palms.some(q=>Math.hypot(q[0]-x,q[1]-z)<7))continue
  palms.push([x,z].map(v=>Math.round(v*10)/10))}left=t-l}}
writeFileSync(to,`/** Vacant ground of Cotai, by tools/gis/lots.mjs from the map. OSM contributors, ODbL 1.0. */\nexport const vacantLots:readonly (readonly number[])[]=[\n${out.map(p=>'  ['+p.flat().join()+'],').join('\n')}\n]\nexport const stripPalms:readonly (readonly [number,number])[]=${JSON.stringify(palms)}\n`)
console.log(palms.length,out.length,out.reduce((t,p)=>t+p.length,0))
