import {BufferGeometry,CanvasTexture,Float32BufferAttribute,Mesh,MeshStandardMaterial,SRGBColorSpace} from 'three'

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
  const mid=width*.42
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
  return m
}
