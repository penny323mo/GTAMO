import {BoxGeometry,BufferGeometry,CanvasTexture,Color,CylinderGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/** Weather and school life on the clay-coloured end wall: fine runs of rain,
 * tiles of other batches, a banner and the notice boards by the pavement.
 * One transparent sheet over the wall, painted here. */
export function schoolWall(point:(u:number,y:number,d:number)=>readonly number[],width:number,top:number){
  if(typeof document==='undefined')return
  const W=1024,H=1024,low=.2,c=document.createElement('canvas');c.width=W;c.height=H
  const g=c.getContext('2d');if(!g)return
  let n=417;const r=()=>(n=n*16807%2147483647)/2147483647
  const X=(u:number)=>u/width*W,Y=(y:number)=>H-(y-low)/(top-low)*H,mx=W/width,my=H/(top-low)
  // Batches: whole fields of tile a shade off their neighbours, very faint.
  for(let i=0;i<70;i++){g.fillStyle=r()<.5?'rgba(255,205,165,.05)':'rgba(40,14,6,.055)';const w=(1+Math.floor(r()*4))*.9*mx,h=(1+Math.floor(r()*3))*.75*my;g.fillRect(Math.floor(r()*13)*.9*mx,Math.floor(r()*32)*.75*my,w,h)}
  const run=(u:number,y:number,long:number,wide:number,dark:number)=>{
    const x=X(u),t=Y(y),l=long*my
    // Many thin threads rather than one block, each fading out at its own length.
    for(let k=0;k<wide*26;k++){const px=x+(r()-.5+(r()-.5))*wide*mx*.5,h=l*(.25+r()*.75),f=g.createLinearGradient(0,t,0,t+h);f.addColorStop(0,'rgba(38,20,12,'+dark*(.4+r()*.6)+')');f.addColorStop(1,'rgba(38,20,12,0)');g.fillStyle=f;g.fillRect(px,t,1+r()*3,h)}
  }
  for(let i=0;i<11;i++)run(r()*width,top-.1,2+r()*5,.5+r()*1.3,.16)
  for(let y=5.4;y<top-3;y+=3.9)for(let i=0;i<7;i++)run(r()*width,y,.6+r()*2.2,.2+r()*.7,.17)
  // Splashed dirt along the foot.
  const foot=g.createLinearGradient(0,Y(1.1),0,H);foot.addColorStop(0,'rgba(30,20,14,0)');foot.addColorStop(1,'rgba(30,20,14,.4)');g.fillStyle=foot;g.fillRect(0,Y(1.1),W,H-Y(1.1))
  const rect=(u:number,y:number,w:number,h:number,ink:string)=>{g.fillStyle=ink;g.fillRect(X(u),Y(y+h),w*mx,h*my)}
  const words=(s:string,u:number,y:number,size:number,ink:string,wide=0)=>{
    // The sheet is not square: letters are drawn in metres.
    g.save();g.translate(X(u),Y(y));g.scale(mx,my);g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';g.font='700 '+size+'px "PingFang TC","Noto Sans TC","Heiti TC",sans-serif';if(wide)g.fillText(s,0,0,wide);else g.fillText(s,0,0);g.restore()
  }
  const mid=Math.max(width*.42,4.95)
  g.shadowColor='rgba(0,0,0,.5)';g.shadowBlur=9;g.shadowOffsetY=6
  rect(mid-4.2,4,8.4,.95,'#b3201b');g.shadowColor='transparent'
  rect(mid-4.2,4.86,8.4,.05,'#e8c25a');rect(mid-4.2,4.03,8.4,.05,'#e8c25a')
  words('熱烈歡迎新同學  迎新日暨校園開放日',mid,4.47,.46,'#fff1c4',8)
  for(let b=0;b<3;b++){
    const u=1+b*2.75
    g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=8;rect(u,1.05,2.3,1.35,'#59605f');g.shadowColor='transparent'
    rect(u+.07,1.12,2.16,1.21,['#2f5b46','#37506e','#6b4a35'][b]!)
    rect(u+.07,2.12,2.16,.2,'#e9e4d4');words(['學生作品','活動剪影','通告'][b]!,u+1.15,2.22,.16,'#7c251c')
    for(let j=0;j<2;j++)for(let k=0;k<5;k++){
      const w=.3+r()*.06,h=.36+r()*.05,a=u+.16+k*.41,y=1.18+j*.46
      rect(a,y,w,h,['#f4efe0','#f3dfa2','#cfe3ea','#f0cfc6','#dce8cf'][Math.floor(r()*5)]!)
      if(b<2){rect(a+.04,y+.1,w-.08,h-.15,['#7fae6f','#d9784a','#5d8fc0','#e2b13c','#a25d86'][Math.floor(r()*5)]!);rect(a+.08+r()*.08,y+.14,.1,.12,'#fff4d8')}
      else for(let q=0;q<6;q++)rect(a+.03,y+.05+q*.05,(w-.06)*(.5+r()*.5),.014,'#5a5a58')
    }
    const shine=g.createLinearGradient(X(u),0,X(u+2.3),0);shine.addColorStop(0,'rgba(255,255,255,.2)');shine.addColorStop(.4,'rgba(255,255,255,0)');shine.addColorStop(1,'rgba(255,255,255,.1)');g.fillStyle=shine;g.fillRect(X(u+.07),Y(2.33),2.16*mx,1.21*my)
  }
  const map=new CanvasTexture(c);map.colorSpace=SRGBColorSpace;map.anisotropy=8
  const q=new BufferGeometry(),at=[[0,low],[width,low],[width,top],[0,top]].flatMap(([u,y])=>[...point(u!,y!,.03)])
  q.setAttribute('position',new Float32BufferAttribute(at,3));q.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,1,1,0,1],2));q.setIndex([0,1,2,0,2,3]);q.computeVertexNormals()
  const m=new Mesh(q,new MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.8,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,name:'school wall'}))
  m.name='school wall';m.receiveShadow=true;m.renderOrder=1
  m.add(schoolFittings(point,width,top))
  return m
}
/** What is screwed to the wall: rain pipes, floor ledges, louvred vents, a cable
 * run with its lamps and a meter cupboard. Solid parts, so they cast a shadow. */
export function schoolFittings(point:(u:number,y:number,d:number)=>readonly number[],width:number,top:number){
  const parts:BufferGeometry[]=[],ink=new Color()
  const keep=(g:BufferGeometry,colour:number)=>{
    const q=g.index?g.toNonIndexed():g,p=q.getAttribute('position')
    for(let i=0;i<p.count;i++){const [x,y,z]=point(p.getX(i),p.getY(i),p.getZ(i));p.setXYZ(i,x!,y!,z!)}
    // The wall's own axes may be mirrored: keep every face looking outwards.
    const o=point(0,0,0),u=point(1,0,0),d=point(0,0,1),turn=(u[2]!-o[2]!)*(d[0]!-o[0]!)-(u[0]!-o[0]!)*(d[2]!-o[2]!)
    if(turn>0)for(let i=0;i<p.count;i+=3){const a=[p.getX(i),p.getY(i),p.getZ(i)];p.setXYZ(i,p.getX(i+1),p.getY(i+1),p.getZ(i+1));p.setXYZ(i+1,a[0]!,a[1]!,a[2]!)}
    ink.set(colour);q.setAttribute('color',new Float32BufferAttribute(Array.from({length:p.count},()=>[ink.r,ink.g,ink.b]).flat(),3))
    q.deleteAttribute('uv');q.computeVertexNormals();parts.push(q)
  }
  const box=(u:number,y:number,d:number,w:number,h:number,deep:number,c:number)=>keep(new BoxGeometry(w,h,deep).translate(u,y,d),c)
  const pipe=(u:number,low:number,high:number,c:number)=>{
    keep(new CylinderGeometry(.058,.058,high-low,10).translate(u,(low+high)/2,.1),c)
    for(let y=low+.5;y<high;y+=1.95)box(u,y,.07,.17,.05,.14,0x6b6a64)
  }
  for(const u of [.45,width-.7]){pipe(u,.28,top-.5,0x9c958a);box(u,top-.42,.14,.34,.3,.26,0x8b857a);box(u,.24,.16,.14,.12,.26,0x7d776d)}
  for(let y=5.75;y<top-1;y+=3.9){
    // A ledge at every floor, and the louvres of the store rooms behind it.
    box(width/2,y,.05,width-.1,.13,.13,0xa9674a)
    for(let u=2.1;u<width-1.6;u+=3.3){
      box(u,y+1.72,.035,1.24,.98,.05,0x2f3130)
      for(let i=0;i<8;i++)box(u,y+1.32+i*.115,.085,1.14,.035,.09,0x8e938f)
      for(const s of [-1,1])box(u+s*.62,y+1.72,.09,.06,1.04,.12,0x9aa09b)
      box(u,y+2.24,.09,1.3,.06,.13,0x9aa09b);box(u,y+1.18,.11,1.38,.07,.2,0xb7ab9a)
    }
  }
  const run=3.3;box(width/2,run,.045,width-.6,.045,.05,0x6f6d68)
  for(let u=2.15;u<width-1;u+=2.75){
    box(u,run+.02,.06,.13,.13,.09,0x5d5c58);box(u,run+.2,.1,.05,.3,.05,0x4b4c4a)
    box(u,run+.36,.2,.07,.05,.3,0x4b4c4a);box(u,run+.3,.34,.24,.09,.2,0x3d403f);box(u,run+.25,.34,.2,.02,.16,0xf3ead0)
  }
  // The notice boards take the first nine metres of the foot.
  const c=10.2;if(width>11.6){box(c,1.25,.12,.86,1.3,.22,0xa7aca6);box(c,1.25,.235,.02,1.2,.012,0x5f635f);box(c+.12,1.2,.25,.04,.16,.03,0x4a4d4a);box(c,1.94,.14,.94,.05,.3,0x8f948e);box(c,2.62,.05,.05,1.34,.05,0x6f6d68)}
  const g=mergeGeometries(parts)!;for(const q of parts)q.dispose()
  const fittings=new Mesh(g,new MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.08,name:'school fittings'}))
  fittings.name='school fittings';fittings.castShadow=fittings.receiveShadow=true
  return fittings
}
