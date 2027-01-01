import {BoxGeometry,BufferGeometry,CanvasTexture,Color,CylinderGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type Spot=(u:number,y:number,d:number)=>readonly number[]
const low=.2,top=6.3
/** The pupils' mural hangs above the strip windows, one to a bay. */
export const murals=(from:number,to:number)=>{
  const n=Math.max(1,Math.round((to-from)/9.9)),w=(to-from)/n
  return Array.from({length:n},(_,i)=>({u:from+i*w+w*.13,w:w*.74,y:3.25,h:2.15}))
}
/** The stone foot of the school along the avenue: rain, patched slabs and the
 * pupils' murals of the harbour, painted here on one transparent sheet. */
export function schoolFoot(point:Spot,from:number,to:number){
  if(typeof document==='undefined')return
  const W=2048,H=640,c=document.createElement('canvas');c.width=W;c.height=H
  const g=c.getContext('2d');if(!g)return
  let n=9173;const r=()=>(n=n*16807%2147483647)/2147483647
  const wide=to-from,X=(u:number)=>(u-from)/wide*W,Y=(y:number)=>H-(y-low)/(top-low)*H,mx=W/wide,my=H/(top-low)
  const rect=(u:number,y:number,w:number,h:number,ink:string)=>{g.fillStyle=ink;g.fillRect(X(u),Y(y+h),w*mx,h*my)}
  // Slabs from other batches, in the same courses as the stone beneath.
  for(let i=0;i<46;i++)rect(from+Math.floor(r()*wide/.92)*.92,low+Math.floor(r()*8)*.76,.92,.76,r()<.5?'rgba(255,240,220,.025)':'rgba(20,18,16,.05)')
  const run=(u:number,y:number,long:number,w:number,dark:number)=>{
    for(let k=0;k<w*24;k++){const x=X(u)+(r()+r()-1)*w*mx*.5,h=long*my*(.25+r()*.75),f=g.createLinearGradient(0,Y(y),0,Y(y)+h);f.addColorStop(0,'rgba(24,20,17,'+dark*(.4+r()*.6)+')');f.addColorStop(1,'rgba(24,20,17,0)');g.fillStyle=f;g.fillRect(x,Y(y),1+r()*2,h)}
  }
  for(let i=0;i<15;i++)run(from+r()*wide,top,1.2+r()*3.4,.4+r()*1.2,.2)
  for(let i=0;i<12;i++)run(from+r()*wide,1.8,.4+r()*1.1,.2+r()*.6,.2)
  const foot=g.createLinearGradient(0,Y(.95),0,H);foot.addColorStop(0,'rgba(24,20,17,0)');foot.addColorStop(1,'rgba(24,20,17,.42)');g.fillStyle=foot;g.fillRect(0,Y(.95),W,H)
  for(const [i,m] of murals(from,to).entries()){
    g.save();g.beginPath();g.rect(X(m.u),Y(m.y+m.h),m.w*mx,m.h*my);g.clip()
    // Flat poster paints: sky, hills, water, then the town in front.
    const sky=g.createLinearGradient(0,Y(m.y+m.h),0,Y(m.y));sky.addColorStop(0,i%2?'#e7b06a':'#7fb4c4');sky.addColorStop(1,i%2?'#f1dcae':'#d9e6d8');g.fillStyle=sky;g.fillRect(X(m.u),Y(m.y+m.h),m.w*mx,m.h*my)
    const sun=(u:number,y:number,s:number,ink:string)=>{g.fillStyle=ink;g.beginPath();g.ellipse(X(u),Y(y),s*mx,s*my,0,0,7);g.fill()}
    const sunk=(u:number,y:number,s:number,ink:string)=>{g.fillStyle=ink;g.beginPath();g.ellipse(X(u),Y(y),s*mx,s*.3*my,0,0,7);g.fill()}
    sun(m.u+m.w*(i%2?.5:.2),m.y+1.62,.27,'#f6e3a0')
    for(const [lift,tall,ink] of [[.72,.5,'#6d9a86'],[.55,.36,'#43766a']] as const){
      g.fillStyle=ink;g.beginPath();g.moveTo(X(m.u),Y(m.y))
      for(let k=0;k<=40;k++)g.lineTo(X(m.u+m.w*k/40),Y(m.y+lift+tall*(.5+.5*Math.sin(k*.33+lift*9+i*2))))
      g.lineTo(X(m.u+m.w),Y(m.y));g.fill()
    }
    rect(m.u,m.y,m.w,.55,'#2f7f93')
    for(let k=0;k<26;k++)rect(m.u+r()*m.w,m.y+.04+r()*.44,.18+r()*.5,.022,'rgba(226,240,232,.6)')
    // A row of old house fronts, a lighthouse, and two sampans.
    if(i%2===0){
      let u=m.u+m.w*.34
      for(let k=0;k<7;k++){const w=.42+r()*.16,h=.6+r()*.34;rect(u,m.y+.5,w,h,['#e2a63f','#d77f6b','#8fb89a','#e9dcc0','#7e9fc0','#c9665a','#edc978'][k]!);rect(u-.02,m.y+.5+h,w+.04,.05,'#f6f0e0');for(let a=0;a<2;a++)for(let b=0;b<2;b++)rect(u+.07+a*w*.46,m.y+.6+b*.28,w*.24,.17,'#35525a');u+=w+.01}
      const t=m.u+m.w*.14;rect(t,m.y+.95,.27,.72,'#f4efe2');rect(t,m.y+1.25,.27,.1,'#e2a63f');rect(t-.05,m.y+1.67,.37,.05,'#b6402f');rect(t+.05,m.y+1.72,.17,.16,'#f6d77a');rect(t+.02,m.y+1.88,.23,.05,'#b6402f')
      for(const b of [.09,.9]){const x=m.u+m.w*b;g.fillStyle='#6b3a25';g.beginPath();g.moveTo(X(x-.34),Y(m.y+.36));g.lineTo(X(x+.34),Y(m.y+.36));g.lineTo(X(x+.22),Y(m.y+.2));g.lineTo(X(x-.22),Y(m.y+.2));g.fill();g.fillStyle='#b6402f';g.beginPath();g.moveTo(X(x),Y(m.y+.98));g.lineTo(X(x+.3),Y(m.y+.42));g.lineTo(X(x-.06),Y(m.y+.42));g.fill()}
    }else{
      // The long bridge with its two humps, and lotus in the shallows.
      const deck=(k:number)=>m.y+.72+.34*Math.exp(-(((k-.3)/.09)**2))+.34*Math.exp(-(((k-.68)/.09)**2))
      g.strokeStyle='#f4efe2';g.lineWidth=.07*my;g.beginPath();for(let k=0;k<=80;k++)g.lineTo(X(m.u+m.w*k/80),Y(deck(k/80)));g.stroke()
      for(let k=1;k<30;k++)rect(m.u+m.w*k/30-.02,m.y+.5,.04,deck(k/30)-m.y-.5,'#d9d3c2')
      for(const [at,size] of [[.12,.36],[.47,.5],[.86,.42]] as const){
        const x=m.u+m.w*at,y=m.y+.24
        for(const [d,w] of [[-.62,.3],[.58,.34],[.1,.42]] as const)sunk(x+d*size*1.6,y-.07,w*size*1.7,'#3f7f57')
        for(let k=-3;k<=3;k++){g.save();g.translate(X(x),Y(y));g.rotate(k*.36);g.fillStyle=k%2?'#f3c3cf':'#e88fa8';g.beginPath();g.ellipse(0,-size*.52*my,size*.17*mx,size*.5*my,0,0,7);g.fill();g.restore()}
        sun(x,y+size*.22,size*.15,'#f6d77a')
      }
    }
    // Brush grain, sun-bleached edge and the run-off from the frame.
    for(let k=0;k<900;k++)rect(m.u+r()*m.w,m.y+r()*m.h,.03+r()*.16,.012,r()<.5?'rgba(255,255,255,.06)':'rgba(20,20,20,.05)')
    g.fillStyle='rgba(120,112,98,.16)';g.fillRect(X(m.u),Y(m.y+m.h),m.w*mx,m.h*my)
    g.restore();for(const s of [.02,.98])run(m.u+m.w*s,m.y-.05,1.1,.35,.24)
  }
  const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;map.anisotropy=8
  const q=new BufferGeometry(),at=[[from,low],[to,low],[to,top],[from,top]].flatMap(([u,y])=>[...point(u!,y!,.03)])
  q.setAttribute('position',new Float32BufferAttribute(at,3));q.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,1,1,0,1],2));q.setIndex([0,1,2,0,2,3]);q.computeVertexNormals()
  const sheet=new Mesh(q,new MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.82,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,name:'school foot'}))
  sheet.name='school foot';sheet.receiveShadow=true;sheet.renderOrder=1
  sheet.add(footFittings(point,from,to))
  return sheet
}
/** Solid parts: the mural frames and their lamps, rain pipes, a cable run. */
export function footFittings(point:Spot,from:number,to:number){
  const parts:BufferGeometry[]=[],ink=new Color()
  const o=point(0,0,0),e=point(1,0,0),f=point(0,0,1),mirror=(e[2]!-o[2]!)*(f[0]!-o[0]!)-(e[0]!-o[0]!)*(f[2]!-o[2]!)>0
  const keep=(g:BufferGeometry,colour:number)=>{
    const q=g.toNonIndexed(),p=q.getAttribute('position');g.dispose()
    for(let i=0;i<p.count;i++){const v=point(p.getX(i),p.getY(i),p.getZ(i));p.setXYZ(i,v[0]!,v[1]!,v[2]!)}
    // The wall's own axes may be mirrored: keep every face looking outwards.
    if(mirror)for(let i=0;i<p.count;i+=3){const a=[p.getX(i),p.getY(i),p.getZ(i)] as const;p.setXYZ(i,p.getX(i+1),p.getY(i+1),p.getZ(i+1));p.setXYZ(i+1,a[0],a[1],a[2])}
    ink.set(colour);q.setAttribute('color',new Float32BufferAttribute(Array.from({length:p.count},()=>[ink.r,ink.g,ink.b]).flat(),3))
    q.deleteAttribute('uv');q.computeVertexNormals();parts.push(q)
  }
  const box=(u:number,y:number,d:number,w:number,h:number,deep:number,c:number)=>keep(new BoxGeometry(w,h,deep).translate(u,y,d),c)
  const all=murals(from,to)
  for(const m of all){
    for(const s of [0,1]){box(m.u+m.w*s,m.y+m.h/2,.07,.08,m.h+.08,.12,0x565c5b);box(m.u+m.w/2,m.y+m.h*s,.07,m.w+.08,.08,.12,0x565c5b)}
    box(m.u+m.w/2,m.y+m.h+.07,.13,m.w+.2,.045,.24,0x7f8583)
    for(let k=0;k<4;k++){const u=m.u+m.w*(k+.5)/4;box(u,m.y+m.h+.26,.3,.035,.035,.56,0x3a3e3e);box(u,m.y+m.h+.2,.56,.3,.1,.13,0x3a3e3e);box(u,m.y+m.h+.145,.56,.25,.015,.09,0xf1e8cd)}
  }
  for(const m of all){
    const u=m.u-.5;keep(new CylinderGeometry(.055,.055,5.9,10).translate(u,3.25,.1),0x8d8a83)
    for(let y=.8;y<6.1;y+=1.75)box(u,y,.07,.17,.05,.14,0x5f5f5b)
    box(u,.26,.16,.14,.12,.24,0x6d6b66)
  }
  box((from+to)/2,2.98,.05,to-from-.4,.04,.05,0x66686a)
  const g=mergeGeometries(parts)!;for(const q of parts)q.dispose()
  const m=new Mesh(g,new MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.1,name:'school foot fittings'}))
  m.name='school foot fittings';m.castShadow=m.receiveShadow=true
  return m
}
