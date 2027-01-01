import {Stone} from './old-landmarks.ts'

/** Two churches of the old town drawn front by front, after open photographs:
 * St Dominic's in yellow with its white stucco, and the grey cathedral with two towers. */
type Point=[number,number]
const shade=(hex:number,k:number)=>[16,8,0].reduce((n,b)=>n|Math.min(255,Math.round((hex>>b&255)*k))<<b,0)
/** Stand on the wall from a to b, looking out of it. */
export function stand(s:Stone,a:Point,b:Point){const l=Math.hypot(b[0]-a[0],b[1]-a[1]);s.f={x:(a[0]+b[0])/2,z:(a[1]+b[1])/2,c:(b[0]-a[0])/l,s:-(b[1]-a[1])/l};return l}
/** A flat oval, or a band round one when r0 is over nought. */
export function oval(s:Stone,u:number,y:number,r0:number,r1:number,v:number,hex:number,tall=1,from=0,to=Math.PI*2){
  const n=Math.max(8,Math.round((to-from)*4)),p=(r:number,i:number)=>{const a=from+(to-from)*i/n;return [u+r*Math.cos(a),y+r*tall*Math.sin(a),v] as const}
  for(let i=0;i<n;i++)s.face(r0?[p(r0,i),p(r1,i),p(r1,i+1),p(r0,i+1)]:[[u,y,v],p(r1,i),p(r1,i+1)],hex)
}
/** An arched opening: leaf, frame, and the stone round it. */
export function arch(s:Stone,u:number,y:number,w:number,h:number,hex:number,trim:number,leaves=0){
  const r=w/2,t=y+h-r;s.quad(u-r,y,u+r,t,.05,hex);oval(s,u,t,0,r,.05,hex,1,0,Math.PI)
  for(const k of [-1,1])s.box(u+k*(r+.14),y,.28,t-y,0,.2,trim)
  oval(s,u,t,r,r+.3,.2,trim,1,0,Math.PI);oval(s,u,t,r-.02,r,.12,shade(trim,.7),1,0,Math.PI);s.box(u,y+h-.04,.34,.48,0,.28,trim)
  if(leaves){const d=shade(hex,1.35);for(let i=0;i<leaves;i++)s.quad(u-r+(i+.5)*w/leaves-.03,y+.1,u-r+(i+.5)*w/leaves+.03,t,.075,d);s.box(u,t-.05,w,.12,0,.1,d)}
}
/** A door or a shutter in a square frame, its slats or panels drawn in. */
export function leaf(s:Stone,u:number,y:number,w:number,h:number,hex:number,frame:number,slats:boolean){
  for(const k of [-1,1])s.box(u+k*(w/2+.15),y,.3,h,0,.16,frame)
  s.box(u,y+h,w+.6,.3,0,.2,frame);s.quad(u-w/2,y,u+w/2,y+h,.03,hex);s.quad(u-.035,y,u+.035,y+h,.06,shade(hex,.5))
  const light=shade(hex,1.3),dark=shade(hex,.62)
  for(const k of [-1,1]){
    const c=u+k*w/4,q=w/2-.22
    if(slats)for(let i=0,n=Math.round(h/.24);i<n;i++)s.quad(c-q/2,y+.12+i*(h-.24)/n,c+q/2,y+.17+i*(h-.24)/n,.055,i%2?light:dark)
    else for(const [a,b] of [[.05,.3],[.34,.62],[.66,.95]] as const){s.box(c,y+h*a,q,h*(b-a),0,.07,light);s.quad(c-q/2+.1,y+h*a+.1,c+q/2-.1,y+h*b-.1,.08,hex)}
  }
}
/** A column half sunk in the wall, on a block and under a cap. */
export function column(s:Stone,u:number,y:number,h:number,r:number,hex:number,cap:number,block=.55){
  s.box(u,y,r*2+.24,block,0,r+.16,shade(cap,.94));s.box(u,y+block,r*2+.1,.14,0,r+.08,cap)
  const n=6,t=y+h-.5,p=(i:number)=>{const a=Math.PI*i/n;return [u-r*Math.cos(a),.02+r*Math.sin(a)] as const}
  for(let i=0;i<n;i++){const [a,b]=p(i),[c,d]=p(i+1);s.face([[a,y+block,b],[c,y+block,d],[c,t,d],[a,t,b]],hex)}
  s.box(u,t,r*2+.06,.12,0,r+.06,cap);s.box(u,t+.12,r*2+.2,.2,0,r+.14,cap);s.box(u,t+.32,r*2+.34,.18,0,r+.22,cap)
}
/** Plaster leaves and scrolls about a middle boss. */
export function stucco(s:Stone,u:number,y:number,w:number,h:number,hex:number){
  oval(s,u,y,0,h*.34,.1,hex);oval(s,u,y,0,h*.16,.13,shade(hex,.82))
  const n=Math.round(w/.3);for(let i=0;i<n;i++){const t=(i+.5)/n*2-1,x=u+t*w/2;if(Math.abs(x-u)<h*.4)continue;const lift=Math.sin(t*9)*h*.2;oval(s,x,y+lift,.05,.12,.07,hex);oval(s,x+.06,y-lift*.9,0,.075,.08,hex)}
}
/** A band of mouldings that steps forward over whatever stands beneath it. */
export function cornice(s:Stone,l:number,y:number,hex:number,out:readonly number[]=[]){
  for(const [d,h,v] of [[0,.16,.18],[.16,.3,.1],[.46,.14,.3],[.6,.16,.44]] as const){s.box(0,y+d,l+v,h,-.02,v,d===.16?shade(hex,.95):hex);for(const u of out)s.box(u,y+d,.86,h,0,v+.24,d===.16?shade(hex,.95):hex)}
}
export function cross(s:Stone,u:number,y:number,h:number,v:number,hex:number){s.box(u,y,.12,h,v-.06,v+.06,hex,true);s.box(u,y+h*.62,h*.55,.12,v-.06,v+.06,hex,true)}
export function urn(s:Stone,u:number,y:number,hex:number){
  const f=s.f,c={...f,x:f.x+u*f.c-.1*f.s,z:f.z-u*f.s-.1*f.c};s.f=c
  const P=[[.24,0],[.24,.16],[.1,.24],[.14,.4],[.33,.72],[.34,.98],[.2,1.12],[.24,1.2],[.08,1.34],[.1,1.46],[.01,1.56]] as const
  for(let k=1;k<P.length;k++)for(let i=0;i<10;i++){const a=i*Math.PI/5,b=a+Math.PI/5,[r,y0]=P[k-1]!,[q,y1]=P[k]!;s.face([[r*Math.sin(a),y+y0,r*Math.cos(a)],[r*Math.sin(b),y+y0,r*Math.cos(b)],[q*Math.sin(b),y+y1,q*Math.cos(b)],[q*Math.sin(a),y+y1,q*Math.cos(a)]],hex)}
  s.f=f
}
/** Where the bays of St Dominic's stand, in metres from its middle. */
const columns=[2.75,4,5.75,8.55,9.45].flatMap(u=>[-u,u]),sides=[-7.15,7.15]
export const dominic={a:[-948.9,-1011.4] as Point,b:[-929.2,-1008.2] as Point,eave:12.6}
export function dominicFront(s:Stone){
  const l=stand(s,dominic.a,dominic.b),yellow=0xe3c472,white=0xefeadb,green=0x1f5a48,granite=0xa39b8b
  s.box(0,0,l,13.3,-.5,.02,yellow,true)
  s.box(0,0,l,.5,0,.16,granite);for(const k of [0,1,2])s.box(0,0,l-3.4-k*.5,.17*(3-k),0,.35+.3*k,0xaaa394)
  for(const u of columns)column(s,u,.5,5.65,.3,yellow,white,.7)
  cornice(s,l,6.1,white,columns)
  for(const u of sides){leaf(s,u,.5,2,3.75,green,granite,false);stucco(s,u,5.15,2.5,.9,white)}
  leaf(s,0,.5,3.2,4.5,green,granite,false);stucco(s,0,5.72,3.4,.55,white)
  // Lozenges in long panels between the columns of the middle.
  const panel=(u:number,y:number,h:number,w:number)=>{
    for(const [x,q,a,b] of [[u,y,w,.07],[u,y+h,w,.07],[u-w/2,y,.07,h],[u+w/2,y,.07,h+.07]] as const)s.box(x,q,a,b,0,.07,white)
    const m=y+h/2,d=w*.3,e=Math.min(h*.3,w*.55);for(const [i,j] of [[1,1],[-1,1],[-1,-1],[1,-1]] as const){const p=[u+i*d,m,.08] as const,q=[u,m+j*e,.08] as const,p2=[u+i*(d-.09),m,.08] as const,q2=[u,m+j*(e-.12),.08] as const;s.face(i*j>0?[p,q,q2,p2]:[p2,q2,q,p],white)}
  }
  for(const k of [-1,1]){panel(k*4.88,1.5,1.9,.85);panel(k*4.88,3.7,1.7,.85);panel(k*4.88,8,3.2,.85)}
  const y2=6.95
  for(const u of columns)column(s,u,y2,5,.27,yellow,white,.85)
  for(const u of sides){leaf(s,u,y2+.35,1.7,3,green,white,true);s.box(u,y2+3.66,2.5,.16,0,.32,white);oval(s,u,y2+3.82,0,1.12,.12,white,.62,0,Math.PI);oval(s,u,y2+3.82,1,1.24,.3,white,.62,0,Math.PI)}
  leaf(s,0,y2+.35,2.5,3.9,green,white,true);stucco(s,0,y2+4.62,2.8,.5,white)
  cornice(s,l,y2+5.05,white,columns)
  // The attic stands free above the roof, and two curves run down from it to the urns.
  const base=y2+5.8,top=base+4.7,half=4.7,wide=8.2
  s.box(0,base,half*2,top-base,-.55,.06,yellow,true)
  for(const k of [-1,1]){
    const n=12,c=(i:number)=>{const t=i/n;return [half+(wide-half)*t,base+.35+(top-base-.9)*(1-Math.sqrt(1-(1-t)**2))] as const}
    for(let i=0;i<n;i++){
      const [u0,h0]=c(i),[u1,h1]=c(i+1),p=[[k*u0,base,.03],[k*u1,base,.03],[k*u1,h1,.03],[k*u0,h0,.03]] as const,q=p.map(([u,y])=>[u,y,-.5] as const)
      s.face(k>0?p:[...p].reverse(),yellow);s.face(k>0?[...q].reverse():q,yellow)
      const e=[[k*u0,h0,.2],[k*u1,h1,.2],[k*u1,h1+.2,.2],[k*u0,h0+.2,.2]] as const,t=[[k*u0,h0+.2,.2],[k*u1,h1+.2,.2],[k*u1,h1+.2,-.55],[k*u0,h0+.2,-.55]] as const
      s.face(k>0?e:[...e].reverse(),white);s.face(k>0?t:[...t].reverse(),white)
    }
    for(const u of [8.55,9.45]){s.box(k*u,base,.62,.45,-.4,.24,white,true);urn(s,k*u,base+.45,0xe9ddb4)}
    for(const u of [2.35,4.25])column(s,k*u,base,4.6,.2,yellow,white,.5)
    panel(k*3.3,base+.9,2.7,.75)
  }
  const m=base+2.35;oval(s,0,m,0,1.02,.1,0xe0cf98,1.3);oval(s,0,m,.98,1.3,.2,white,1.3);oval(s,0,m,1.34,1.52,.13,white,1.28);stucco(s,0,m,1.1,1.1,white)
  cornice(s,half*2+.5,top,white,[-4.25,-2.35,2.35,4.25])
  const peak=top+.75;s.face([[-5.3,peak,.1],[5.3,peak,.1],[0,peak+2.9,.1]],yellow);s.face([[5.3,peak,-.5],[-5.3,peak,-.5],[0,peak+2.9,-.5]],yellow)
  s.gable(0,peak,10.8,2.95,-.55,.42,yellow,white,.34);oval(s,0,peak+1.1,0,.52,.25,white);oval(s,0,peak+1.1,.56,.68,.27,white)
  s.box(0,peak+3.05,.5,.5,-.35,.15,white,true);cross(s,0,peak+3.5,1.7,-.1,0x3e4a46)
}
export const cathedral={a:[-860.1,-878.5] as Point,b:[-890,-880.8] as Point,eave:11.6,tower:6.5}
export function cathedralFront(s:Stone){
  const {a,b,tower}=cathedral,l=stand(s,a,b),home={...s.f},wall=0xa8a59b,trim=0x8f8b81,pale=0xbab6ab,green=0x24493f,glass=0x26312f,iron=0x202927
  const at=(u:number,v:number,turn=0)=>{const g=turn*Math.PI/2;s.f={x:home.x+u*home.c+v*home.s,z:home.z-u*home.s+v*home.c,c:home.c*Math.cos(g)-home.s*Math.sin(g),s:home.s*Math.cos(g)+home.c*Math.sin(g)}}
  const mid=l/2-tower,eave=14.4
  // The middle: three doors, a balcony, three tall windows, and a pediment.
  s.box(0,0,mid*2+.1,eave,-1.2,0,wall,true);s.box(0,0,mid*2,.55,0,.12,trim)
  for(const k of [0,1,2])s.box(0,0,mid*2-1-k*.7,.16*(3-k),0,.9+.38*k,0xa5a094)
  for(const u of [-4.7,0,4.7]){arch(s,u,.48,2.5,5.5,u?green:0x1b1614,pale,u?6:0);leaf(s,u,8.3,2.1,3.7,0x5f7f63,pale,true);s.box(u,12.3,2.9,.2,0,.34,pale)
    for(let i=0;i<7;i++){const t=(i-3)/3;oval(s,u+t*.95,13.2-.34*(1-t*t),0,.11,.1,pale)}}
  for(const u of [-7.5,-2.35,2.35,7.5]){s.box(u,.48,.78,6.3,0,.3,pale);s.box(u,6.5,1,.3,0,.42,pale);s.box(u,8.1,.72,5.5,0,.24,pale);for(const k of [-.2,0,.2])s.quad(u+k-.035,8.5,u+k+.035,13,.25,trim);s.box(u,13.4,.95,.28,0,.34,pale)}
  s.box(0,6.85,mid*2,.3,0,.3,pale);s.box(0,7.15,mid*2,.3,0,1.05,trim);for(const u of [-7.5,-2.35,2.35,7.5])s.box(u,6.8,.34,.36,0,.9,trim)
  for(const y of [7.55,8.28])s.box(0,y,mid*2-.3,.06,.94,1,iron);for(let i=0,n=Math.round(mid*2/.19);i<=n;i++){const u=-mid+.15+(mid*2-.3)*i/n;s.quad(u-.013,7.45,u+.013,8.3,.97,iron)}
  s.box(0,13.75,mid*2,.65,-.1,.22,pale);s.box(0,eave,mid*2+.3,.3,-1.2,.62,trim)
  const peak=eave+.3;s.face([[mid,peak,-1.2],[-mid,peak,-1.2],[0,peak+4.1,-1.2]],wall);s.gable(0,peak,mid*2+.2,4.1,-1.2,.55,wall,trim,.36)
  oval(s,0,peak+1.55,0,.78,.4,glass);oval(s,0,peak+1.55,.78,1.06,.46,pale);for(const k of [-.25,.25]){s.box(k,peak+.85,.05,1.4,.4,.44,pale);s.box(0,peak+1.55+k-.02,1.4,.05,.4,.44,pale)}
  s.box(0,peak+4.35,.6,.5,-.5,.1,trim,true);cross(s,0,peak+4.85,1.5,-.2,iron)
  for(const k of [-1,1]){
    const u=k*(l/2-tower/2),v=-tower/2,q=tower/2
    at(u,v);s.box(0,0,tower,eave,-q,q,wall,true)
    for(let side=0;side<4;side++){
      // The side that looks along the front is hidden below the middle.
      at(u,v,side);const f=s.f;s.f={...f,x:f.x+q*f.s,z:f.z+q*f.c}
      for(let y=1.1;y<eave-.9;y+=.62)s.quad(-q,y,q,y+.03,.012,trim)
      s.box(0,0,tower,.7,0,.14,trim);for(const e of [-1,1])for(let i=0;i<22;i++)s.box(e*(q-(i%2?.28:.42)),.7+i*.61,i%2?.56:.84,.57,0,.09,pale)
      if(side===0||side===(k>0?1:3)){
        s.box(0,.7,1.6,3,0,.14,pale);s.quad(-.6,.75,.6,3.45,.15,iron);for(let i=0;i<5;i++)s.quad(-.5+i*.25-.02,.8,-.5+i*.25+.02,3.4,.17,0x5d6a63)
        oval(s,0,4.75,0,.78,.06,glass,1,0,Math.PI);oval(s,0,4.75,.78,1,.13,pale,1,0,Math.PI);s.box(0,4.6,2.1,.16,0,.16,pale)
        arch(s,0,6.5,1.5,3,glass,pale,3)
        const clock=k>0||side!==0
        oval(s,0,11.8,0,1,.1,clock?0x1d2322:glass);oval(s,0,11.8,1,1.24,.18,pale)
        if(clock){for(let i=0;i<12;i++){const g=i*Math.PI/6,x=.8*Math.sin(g),y=11.8+.8*Math.cos(g);s.quad(x-.05,y-.08,x+.05,y+.08,.12,0xece8da)}s.quad(-.04,11.75,.04,12.5,.13,0xece8da);s.face([[-.03,11.8,.13],[.03,11.74,.13],[.5,11.5,.13]],0xece8da)}
      }
      s.box(0,eave-.5,tower,.5,0,.24,pale);s.box(0,eave,tower+1,.34,-q,.5,trim)
      // The belfry: one arch a side between pairs of pilasters, a cornice and a balustrade.
      const h=5.3,y=eave+.34,w=tower-.7,i=-.35;s.f={...f,x:f.x+(q+i)*f.s,z:f.z+(q+i)*f.c}
      s.quad(-w/2,y,w/2,y+h,0,wall);arch(s,0,y+.9,1.55,3.1,0x2a2c29,pale,side%2?0:3);s.box(0,y+.6,2.4,.2,0,.3,pale)
      for(const e of [-1,1])for(const x of [w/2-.3,w/2-1.15]){s.box(e*x,y,.5,h-.2,0,.2,pale);s.box(e*x,y+h-.5,.66,.24,0,.3,pale)}
      s.box(0,y+h-.2,w,.3,-.2,.26,pale);s.box(0,y+h+.1,w+.7,.24,-w/2,.42,trim)
      s.box(0,y+h+.34,w,.18,-.3,0,trim);s.box(0,y+h+.98,w,.16,-.32,.03,pale,true);for(let n=0;n<14;n++)s.box(-w/2+(n+.5)*w/14,y+h+.52,.15,.46,-.24,-.08,pale,true)
      for(const e of [-1,1])s.box(e*(w/2-.2),y+h+.34,.44,1,-.42,.05,pale,true)
    }
  }
}
