/** Sports grounds, running tracks, pools and playgrounds from OpenStreetMap, which the city file leaves out.
 * node tools/gis/sports.mjs <overpass pitches, out geom> <overpass known parks, out geom> public/macao.json.gz src/world/sports-table.ts */
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
const [from,known,map,to]=process.argv.slice(2),read=f=>JSON.parse(readFileSync(f)),city=JSON.parse(gunzipSync(readFileSync(map)))
// The city's own projection: transverse Mercator on WGS84, then a turn.
const {origin:[lo0,la0],rotation:[C,K]}=city.meta,rad=Math.PI/180,A0=6378137,f=1/298.257223563,e2=f*(2-f),ep=e2/(1-e2)
const arc=p=>A0*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*p)-35*e2**3/3072*Math.sin(6*p))
const M=(lon,lat)=>{const p=lat*rad,s=Math.sin(p),c=Math.cos(p),N=A0/Math.sqrt(1-e2*s*s),T=Math.tan(p)**2,Q=ep*c*c,a=(lon-lo0)*rad*c,e=N*(a+(1-T+Q)*a**3/6),n=arc(p)-arc(la0*rad)+N*Math.tan(p)*(a*a/2+(5-T+9*Q)*a**4/24);return [C*e+K*n,K*e-C*n]}
{const d=read(known).elements.flatMap(e=>{const p=city.parks.find(p=>p.id===e.id);return p&&e.geometry?p.points.map(q=>Math.min(...e.geometry.map(g=>{const w=M(g.lon,g.lat);return Math.hypot(w[0]-q[0],w[1]-q[1])}))):[]}).sort((a,b)=>a-b);console.log('checked against',d.length,'known corners: median',d[d.length>>1].toFixed(3),'95%',d[Math.floor(d.length*.95)].toFixed(3))}
const at=g=>{const p=g.map(q=>M(q.lon,q.lat));if(p.length>2&&Math.hypot(p[0][0]-p.at(-1)[0],p[0][1]-p.at(-1)[1])<.05)p.pop();return p}
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2
const inside=(x,z,p)=>{let c=false;p.forEach((a,i)=>{const b=p[(i+1)%p.length];if(a[1]>z!==b[1]>z&&x<a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]))c=!c});return c}
const box=p=>{let best;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.3)continue;const c=(b[0]-a[0])/l,s=(b[1]-a[1])/l,u=p.map(q=>q[0]*c+q[1]*s),v=p.map(q=>-q[0]*s+q[1]*c),u0=Math.min(...u),u1=Math.max(...u),v0=Math.min(...v),v1=Math.max(...v),A=(u1-u0)*(v1-v0);if(!best||A<best.A){const m=(u0+u1)/2,n=(v0+v1)/2,long=u1-u0>=v1-v0;best={A,x:m*c-n*s,z:m*s+n*c,w:long?u1-u0:v1-v0,d:long?v1-v0:u1-u0,yaw:long?Math.atan2(-s,c):Math.atan2(-c,-s)}}}return best}
const r1=v=>Math.round(v*10)/10,out=[],why={},no=w=>{why[w]=(why[w]??0)+1}
const bb=p=>[Math.min(...p.map(q=>q[0])),Math.max(...p.map(q=>q[0])),Math.min(...p.map(q=>q[1])),Math.max(...p.map(q=>q[1]))]
const built=city.buildings.filter(b=>b.kind!=='roof').map(b=>[bb(b.points),b.points]),ways=city.roads.filter(r=>!r.tunnel&&!r.bridge&&!(r.layer<0)&&!(r.layer>0)).map(r=>[bb(r.points),r])
const blocked=(x,z)=>built.some(([b,p])=>x>b[0]&&x<b[1]&&z>b[2]&&z<b[3]&&inside(x,z,p))||ways.some(([b,r])=>{if(x<b[0]-9||x>b[1]+9||z<b[2]-9||z>b[3]+9)return false;for(let i=1;i<r.points.length;i++){const a=r.points[i-1],q=r.points[i],dx=q[0]-a[0],dz=q[1]-a[1],t=Math.min(1,Math.max(0,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));if(Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t)<r.width/2)return true}return false})
const share=p=>{const b=bb(p);let n=0,k=0;for(let i=0;i<9;i++)for(let j=0;j<9;j++){const x=b[0]+(b[1]-b[0])*(i+.5)/9,z=b[2]+(b[3]-b[2])*(j+.5)/9;if(inside(x,z,p)){n++;if(blocked(x,z))k++}}return n?k/n:1}
const join=ms=>{const left=ms.map(at),rings=[];while(left.length){let r=left.shift();for(let go=true;go;){go=false;for(let i=0;i<left.length;i++){const q=left[i],e=r.at(-1),near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.1;if(near(e,q[0]))r=[...r,...q.slice(1)];else if(near(e,q.at(-1)))r=[...r,...q.toReversed().slice(1)];else continue;left.splice(i,1);go=true;break}}rings.push(r)}return rings}
const kindOf=t=>{if(t.leisure==='swimming_pool')return 'pool';if(t.leisure==='playground')return 'play';if(t.leisure==='track')return t.sport==='horse_racing'?'':'track';const s=(t.sport??'').split(';')[0];return ({basketball:'basket',tennis:'tennis',soccer:t.surface==='sand'?'sand':'foot',football:'foot',badminton:'badminton',volleyball:'volley',field_hockey:'foot',beachvolleyball:'sand',athletics:'foot'})[s]??(s?'':'hard')}
for(const e of read(from).elements){
  const k=kindOf(e.tags);if(!k){no('other sport');continue}if(+(e.tags.level??0)>0||+(e.tags.layer??0)>0||e.tags.indoor==='yes'||e.tags.location==='indoor'||e.tags.location==='roof'){no('upstairs or indoors');continue}
  let rings;if(e.type==='way'){const p=at(e.geometry),g=e.geometry;if(Math.hypot(g[0].lat-g.at(-1).lat,g[0].lon-g.at(-1).lon)>1e-7){no('open line');continue}rings=[p]}else{const m=w=>join(e.members.filter(m=>m.role===w&&m.geometry).map(m=>m.geometry));rings=[...m('outer').slice(0,1),...m('inner')]}
  if(!rings[0]||rings[0].length<3){no('broken');continue}const A=Math.abs(area(rings[0]));if(A<20){no('tiny');continue}
  const s=share(rings[0]);if(s>.06){no(s>.5?'inside a building':'crossed by a building or road');continue}
  const b=box(rings[0]);if(!b){no('tiny');continue}if(k==='pool'||k==='track'||k==='play'){out.push([k,r1(b.x),r1(b.z),rings.map(r=>r.flatMap(q=>q.map(r1)))]);continue}
  if(A/b.A<.8||b.w/b.d>3.2){no('odd shape');continue}
  out.push([k,r1(b.x),r1(b.z),r1(b.w),r1(b.d),Math.round(b.yaw*1e3)/1e3])
}
// Small courts first claim their ground; a second drawing over the same place is dropped.
const flat=out.filter(o=>typeof o[3]==='number').sort((a,b)=>a[3]*a[4]-b[3]*b[4]),keep=[];for(const o of flat)if(!keep.some(q=>Math.hypot(q[1]-o[1],q[2]-o[2])<Math.min(q[4],o[4])*.6))keep.push(o);else no('drawn twice')
const all=[...keep,...out.filter(o=>typeof o[3]!=='number')].sort((a,b)=>a[2]-b[2])
writeFileSync(to,`/** Sports grounds of Macau by tools/gis/sports.mjs. © OpenStreetMap contributors, ODbL 1.0.\n * Courts: kind, centre, length, breadth, turn. Others: kind, centre, rings of x,z. */\nexport type Court=readonly [kind:string,x:number,z:number,long:number,wide:number,yaw:number]\nexport type Plot=readonly [kind:string,x:number,z:number,rings:readonly (readonly number[])[]]\nexport const grounds:readonly (Court|Plot)[]=[\n${all.map(o=>'  '+JSON.stringify(o).replaceAll('"',"'")+',').join('\n')}\n]\n`)
const c={};for(const o of all)c[o[0]]=(c[o[0]]??0)+1;console.log(all.length,c,'left out',why)
