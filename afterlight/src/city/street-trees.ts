import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,SRGBColorSpace} from 'three';
import {rand} from '../render/geometry.ts';
import {Form,type V3} from './street-form.ts';
import type {Bough} from './leaf-sprays.ts';

const tau=Math.PI*2;
function surface(data:Uint8Array,size:number) {
  const tex=new DataTexture(data,size,size);
  tex.colorSpace=SRGBColorSpace;
  tex.minFilter=LinearMipmapLinearFilter;
  tex.magFilter=LinearFilter;
  tex.wrapS=tex.wrapT=RepeatWrapping;
  tex.generateMipmaps=true;
  tex.needsUpdate=true;
  return tex;
}
/** Original dappled leaflets rasterised on the CPU. Five sizes of tapered leaves, veins and stems.
 * Their cutouts break up a three-dimensional set of overlapping branch volumes. */
export function foliageMap(fine=false) {
  const n=fine?512:256,data=new Uint8Array(n*n*4),rng=rand(7391);
  for(let k=0;k<data.length;k+=4){data[k]=99;data[k+1]=138;data[k+2]=61;}
  // Old leaves stay dark and bluish, new growth is pale and yellow.
  let warm=0;
  function leaf(x:number,y:number,angle:number,length:number,width:number,shine:number,stem=false){
    const c=Math.cos(angle),s=Math.sin(angle);
    x+=c*length*.5;y+=s*length*.5;
    const w=Math.abs(c*length*.5)+Math.abs(s*width)+1;
    const h=Math.abs(s*length*.5)+Math.abs(c*width)+1;
    const tint=rng();
    for(let j=Math.floor(y-h);j<=y+h;j++)for(let i=Math.floor(x-w);i<=x+w;i++){
      const u=((i-x)*c+(j-y)*s)*2/length;
      if(Math.abs(u)>=1)continue;
      const v=((j-y)*c-(i-x)*s)/width;
      const edge=stem?1:(1-u*u)*(.96+.14*u);
      if(Math.abs(v)>=edge)continue;
      const k=((i&n-1)+(j&n-1)*n)*4;
      const hue=fine?[.8+warm*.5,.86+warm*.26,.86-warm*.3]:[1,1,1];
      const light=shine*(1+.12*u+(v<0?.039:-.084)+(Math.abs(v)<.095?.155:0));
      data[k]=Math.min(254,hue[0]*light*(112+tint*38));
      data[k+1]=Math.min(254,hue[1]*light*(187+tint*15));
      data[k+2]=Math.min(254,hue[2]*light*(105+tint*25));
      data[k+3]=255;
    }
  }
  for(let j=0;j<(fine?430:128);j++){
    if(fine)warm=rng()**2;
    const angle=tau*rng(),x=rng()*n,y=rng()*n,span=21+rng()*23;
    const shine=.61+rng()*.58;
    leaf(x,y,angle,span,.73,shine*.81,true);
    for(let i=0;i<9;i++){
      const t=(i+1)/10;
      const a=angle+(i%2?1:-1)*(.6+rng()*.82);
      const len=7+rng()*10;
      leaf(x+Math.cos(angle)*span*t,y+Math.sin(angle)*span*t,a,len,len*(.167+.073*rng()),shine*(.85+rng()*.33));
    }
    leaf(x+Math.cos(angle)*span,y+Math.sin(angle)*span,angle,11+rng()*5,3,shine*1.12);
  }
  return surface(data,n);
}

/** The finished bark is grey-brown and split into plates; the plain one is only grain. */
export function barkMap(fine=false) {
  const n=fine?256:128,data=new Uint8Array(n*n*4),rng=rand(2293);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n*tau,v=y/n*tau;
    const shift=Math.sin(v+u*2)*.86+Math.sin(v*2-u*4)*.42;
    const fiber=Math.sin(17*u+shift)+.57*Math.sin(23*u-shift*2)+.43*Math.cos(38*u+v*2+shift);
    const shadow=29*Math.max(0,-fiber-.46);
    const value=187+fiber*10-shadow+(rng()-.53)*56+Math.cos(u*5+v+Math.sin(v))*14;
    const k=(x+y*n)*4;
    if(fine){
      // Long plates between dark fissures that wander, join and part again.
      const a=Math.abs(Math.sin(5*u+shift*1.3+.5*Math.sin(v*3+u*2))),b=Math.abs(Math.sin(4*v+3*u+1.4*Math.sin(u*6+v)));
      const crack=Math.min(1,Math.min(a*3.2,b*4.6+.25)),lichen=Math.max(0,Math.sin(u*3+v*2+1.7*Math.sin(v+u*2))-.72)*1.5;
      const tone=(value*.42+128)*(.4+.6*crack);
      data[k]=tone*(.98-lichen*.1);data[k+1]=tone*(1+lichen*.12);data[k+2]=tone*(.96+lichen*.02);
    }else{data[k]=value;data[k+1]=value*.97;data[k+2]=value*.91;}
    data[k+3]=255;
  }
  return surface(data,n);
}

/** Irregular closed foliage volume, with the principal leaf direction following branch growth. */
function dome(f:Form,center:V3,r:V3,angle:number,rng:()=>number,close:boolean,light:number,minor=false) {
  const sides=close?(minor?6:9):6, layers=close?(minor?3:5):3;
  const [x,y,z]=center,[w,h,d]=r;
  const c=Math.cos(angle),s=Math.sin(angle),phase=tau*rng(),u0=rng(),v0=rng();
  const tileU=Math.max(.8,w*2.54),tileV=Math.max(.6,h*1.47);
  const tint=rng()>.52?0xc0dbaf:0xd7e3ba;
  // Each meridian gets its own pole UV midpoint so fine leaflet veins stay undistorted.
  const pole=(i:number,top:boolean)=>f.vertex(x+(top?.09:-.113)*w,y+(top?h:-h),z+(top?.07*d:0),tint,
    (top?1.17:.47)*light,u0+tileU*(i+.5)/sides,v0+(top?tileV:0));
  let last:number[]=[];
  for(let j=1;j<layers;j++){
    const theta=(j/layers-.5)*Math.PI;
    const ring:number[]=[];
    for(let i=0;i<=sides;i++){
      const a=tau*i/sides;
      const bulge=1+.122*Math.sin(a*3+phase+j*.76)+.108*Math.cos(a*2-phase-j*.21);
      const dx=Math.cos(a)*w*Math.cos(theta)*bulge,dz=Math.sin(a)*d*Math.cos(theta)*bulge;
      const lift=h*(Math.sin(theta)+.093*Math.cos(a*3+phase-j*.43));
      const variation=.78+.24*Math.sin(theta)+.14*Math.sin(a*3+phase)+.1*Math.sin(a*2+phase+j*2.43);
      ring.push(f.vertex(x+dx*c-dz*s,y+lift,z+dz*c+dx*s,tint,light*variation,u0+tileU*i/sides,v0+tileV*j/layers));
    }
    for(let i=0;i<sides;i++){
      if(j===1)f.tri(pole(i,false),ring[i],ring[i+1]);
      else f.face(last[i],ring[i],ring[i+1],last[i+1]);
      if(j===layers-1)f.tri(ring[i],pole(i,true),ring[i+1]);
    }
    last=ring;
  }
  if(!close)return;
  // Compound sprays curl away from the central foliage on different axes and heights.
  // Bent tips and hanging strands cast distinct shadows through the crown.
  const roll=rand(Math.floor(phase*77191));
  const sprays=minor?6:13;
  for(let j=0;j<sprays;j++){
    const a=j*tau/sprays+roll()*.37, tilt=roll()*1.36-.78;
    const vx=Math.cos(a),vz=Math.sin(a);
    const ax=vx*c-vz*s,az=vz*c+vx*s;
    const ox=x+ax*w*.704*Math.cos(tilt),oz=z+az*d*.704*Math.cos(tilt),oy=y+h*Math.sin(tilt);
    const span=.41+roll()*.38,len=.44+roll()*.354;
    const vertical=roll()*.705-.31;
    const twirl=roll()*1.84-.92;
    const u=roll(),v=roll();
    let l=0,r=0;
    for(let k=0;k<3;k++){
      const t=k/2, reach=len*t;
      const dx=ox+ax*reach,dz=oz+az*reach;
      const dy=oy+vertical*t+.178*Math.sin(3.88*t)-.23*t*t;
      const radius=span*(k===0?.31:k===1?.53:.36);
      const slope=twirl+Math.sin(a*2.113)*t*.41;
      const shade=light*(.62+.47*t+tilt*.207);
      const side=(m:number)=>f.vertex(dx-az*m*radius,dy+m*radius*slope,dz+ax*m*radius,tint,shade,
        u+(m+1)*.5*span*.611,v+t*len*.577);
      const p=side(-1),q=side(1);
      if(k)f.face(l,r,q,p);
      l=p;r=q;
    }
  }
}

/** Curved, tapered scaffolds, split leaders, smaller branchlets and roots use the same seed as the crown. */
export function streetTree(close:boolean,variant:number,boughs:Bough[]=[]) {
  const bark=new Form(),leaves=new Form();
  const crown=(...a:Parameters<typeof dome>)=>{boughs.push({at:a[1],size:a[2],light:a[6],minor:!!a[7]});dome(...a);};
  const rng=rand(347197+variant*7411),wood=variant?0x998168:0x947561;
  const lean=variant?.134:-.112;
  if(close){
    bark.tube([[0,-.034,0,.239],[-.012,.113,.02,.201],[.023,.377,.014,.161],
      [.042,.831,.009,.14],[.016,1.344,-.007,.134],[lean,1.887,.012,.131],
      [lean*.99,2.178,.037,.144],[.132,2.69,.089,.116],[.24,3.032,.11,.082],
      [.184,3.57,-.074,.061],[.352,4.414,-.08,.024]],wood,10,0,.141);
    for(let i=0;i<5;i++) {
      const a=i*tau/5+.32*Math.sin(i*1.078),cx=Math.cos(a),cz=Math.sin(a);
      bark.tube([[cx*.267,.041,cz*.261,.034],[cx*.174,.118,cz*.173,.062],[cx*.127,.316,cz*.121,.055],
        [.018+cx*.121,.559+Math.sin(a)*.23,cz*.106,.022]],wood,5,0,.1);
    }
  }else bark.tube([[0,0,0,.173],[.018,1.91,.018,.128],[.17,2.82,.01,.083],[.166,4.08,0,.04]],wood,6);
  const limbs=variant?6:5;
  for(let i=0;i<limbs;i++){
    const angle=i*2.39996+variant*.54+(rng()-.5)*.53;
    const c=Math.cos(angle),s=Math.sin(angle);
    const radius=.924+rng()*.563;
    const rise=3.48+rng()*.828+(.12*i/limbs);
    const point=(r:number,side:number,y:number):V3=>[r*c-side*s,y,r*s+side*c];
    const joint=point(radius*.367,.127*Math.cos(i*2.67),2.72+i*.103);
    const fork=point(radius*.786,.213*Math.sin(i*3.716),rise*.88);
    const tip=point(radius,.093*Math.cos(i*3.12),rise);
    const canopy=point(radius+.109,.04,rise+.455);
    const w=.862+rng()*.36,h=.724+rng()*.438;
    const light=.86+rng()*.344;
    if(close) {
      bark.tube([[lean*.79+.03+i*.019,2.036+i*.137,.047,.098-i*.005],[...joint,.069],[...fork,.047],
        [...tip,.032],[...canopy,.011]],wood,6,0,.094);
      const secondary=point(radius*.45,-.113,rise-.16);
      bark.tube([[...joint,.033],[...secondary,.024],[...point(radius*.63,-.24,rise+.284),.008]],wood,4,0,.108);
      const sideTip=point(radius*.94,-.722,rise-.127);
      bark.tube([[...joint,.054],[...point(radius*.635,-.381,rise-.263),.031],
        [...sideTip,.026],[...point(radius*1.07,-.776,rise+.285),.009]],wood,5);
      bark.tube([[...fork,.031],[...point(radius*.908,.469,rise+.07),.019],
        [...point(radius*1.14,.645,rise+.403),.007]],wood,4);
      crown(leaves,point(radius*1.127,-.749,rise+.273),[.658,.584,.752],angle+.31,rng,true,light*.94,true);
      crown(leaves,point(radius*1.232,.514,rise+.32),[.718,.586,.611],angle-.37,rng,true,light*.91,true);
    }else{
      bark.tube([[lean+.036,2.035+i*.109,.047,.077],[...joint,.058],[...tip,.022]],wood,4);
      // Consume the same seeded choices in both levels.
      for(let k=0;k<8;k++)rng();
    }
    crown(leaves,canopy,[w,h,w*.96],angle,rng,close,light);
  }
  crown(leaves,[.183,5.21,-.012],[1.33,1.42,1.17],.43,rng,close,1.31);
  if(close){
    crown(leaves,[-.62,4.86,.281],[1.05,1.24,1.22],1.14,rng,true,1.187);
    crown(leaves,[.49,4.97,.62],[.9,1.2,.98],-.7,rng,true,1.273);
  }
  return {trunk:bark.geometry(true),leaves:leaves.geometry(true)};
}
