/** Candidate bays along the right kerb of one-way side streets.
 *   node tools/kerbside/plan.mjs > candidates.json
 * Traffic keeps to the left of these streets, so the right third is free.
 * Every bay is an estimate from the mapped road width, not a survey. The
 * candidates are then tried against the built street: see check.mjs. */
import fs from 'node:fs'
import zlib from 'node:zlib'
const city=JSON.parse(zlib.gunzipSync(fs.readFileSync(new URL('../../public/macao.json.gz',import.meta.url))))
const hash=n=>{n=Math.imul(n^n>>>16,0x45d9f3b);n=Math.imul(n^n>>>16,0x45d9f3b);return (n^n>>>16)>>>0}
const named=new Set(['仙德麗街','倫斯泰特大馬路','巴黎街','馬德里街','布魯塞爾街','倫敦街','柏嘉街','波爾圖街','科英布拉街','聖德倫街','上海街','廣州街','北京街','長崎街','昆明街','佛山街','飛南第街','栢林街','蒙地卡羅前地'])
const owned=new Set([170528195])
const uses=new Map();for(const r of city.roads)for(const n of new Set(r.nodes))uses.set(n,(uses.get(n)??0)+1)
const walks=[...city.crossings.map(c=>c.p)],stops=city.stops.map(s=>s.p),out=[]
for(const r of city.roads){
  if(!r.oneway||r.layer||r.bridge||r.tunnel||owned.has(r.id)||!named.has(r.zh)||r.kind==='primary'||r.kind==='service'||r.lanes>2||r.width<6.2)continue
  for(let i=1;i<r.points.length;i++){
    const [a,b]=[r.points[i-1],r.points[i]],len=Math.hypot(b[0]-a[0],b[1]-a[1]);if(len<16)continue
    const u=(b[0]-a[0])/len,v=(b[1]-a[1])/len,yaw=Math.atan2(u,v)
    const from=(uses.get(r.nodes[i-1])>1?10:3),to=len-(uses.get(r.nodes[i])>1?10:3)
    let s=from,run=0
    while(s<to){
      const key=hash(r.id%1e9+i*7919+Math.round(s*10)),bikes=run>0?run-- &&true:false
      const kind=bikes||(key%9===0&&(run=5+key%5,true))?'scooter':key%7<2?'van':'car',size=kind==='scooter'?.95:5.55
      if(s+size>to)break
      const small=kind==='scooter',half=small?.99:.92,at=s+size/2,side=r.width/2-.2-half
      const x=a[0]+u*at-v*side,z=a[1]+v*at+u*side
      const clear=(list,d)=>list.every(p=>Math.hypot(p[0]-x,p[1]-z)>d)
      if(x>-620&&x<300&&z>-480&&z<300&&clear(walks,7.5)&&clear(stops,13))out.push({way:r.id,seed:900000+out.length,kind,x:+x.toFixed(2),z:+z.toFixed(2),
        yaw:+(small?yaw+Math.PI/2:yaw).toFixed(4),bay:+size.toFixed(2),empty:hash(key)%100<(small?18:34)})
      s+=size
    }
  }
}
// No bay may reach into another road that joins at a shallow angle.
const free=b=>{
  const s=Math.sin(b.yaw),k=Math.cos(b.yaw),[w,d]=b.kind==='scooter'?[.35,1]:[.92,2.45]
  return city.roads.every(r=>r.id===b.way||r.layer||r.tunnel||r.points.every((q,i)=>{
    if(!i)return true
    const [ax,az]=r.points[i-1],dx=q[0]-ax,dz=q[1]-az
    return [-1,0,1].every(i=>[-1,1].every(j=>{
      const x=b.x+k*j*w+s*i*d,z=b.z-s*j*w+k*i*d,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)))
      return Math.hypot(x-ax-t*dx,z-az-t*dz)>r.width/2+.25
    }))
  }))
}
console.log(JSON.stringify(out.filter(free)))
