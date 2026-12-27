import type {Point} from '../world/types.ts'
import {edge,locate,type Edge} from './sightline-kit.ts'
import {at,rnd,tone,type Site,type Sheet,type Vertex} from './west-kit.ts'

/** Two different towers, observed from Ferreira do Amaral. The survey nodes stay
 * on the glass. At jambs use a one-sided tangent, never round across an end wall. */
function arc(nodes:Point[],pitch:number){
  const out:Point[]=[nodes[0]]
  const along=(i:number)=>{
    const p=nodes[Math.max(0,i-1)],q=nodes[Math.min(nodes.length-1,i+1)]
    const dx=q[0]-p[0],dz=q[1]-p[1],len=Math.hypot(dx,dz)
    return [dx/len,dz/len]
  }
  for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1],b=nodes[i],l=Math.hypot(b[0]-a[0],b[1]-a[1])
    const n=Math.ceil(l/pitch),start=along(i-1),end=along(i)
    for(let j=1;j<n;j++){
      const t=j/n,v=1-t
      const coord=(k:number)=>a[k]*v*v*(1+2*t)+b[k]*t*t*(1+2*v)+l*v*t*(v*start[k]-t*end[k])
      out.push([coord(0),coord(1)])
    }
    out.push(b)
  }
  const path=[0]
  for(let i=1;i<out.length;i++)path.push(path[i-1]+Math.hypot(out[i][0]-out[i-1][0],out[i][1]-out[i-1][1]))
  const length=path[path.length-1]
  const sample=(u:number,d:number=0)=>{
    const a=Math.min(length,Math.max(0,u))
    let i=1
    while(i<path.length-1&&path[i]<a)i++
    return locate(edge(out[i-1],out[i]),a-path[i-1],d)
  }
  return {out,path,length,sample}
}
type Curve=ReturnType<typeof arc>
const vtx=([x,z]:Point,h:number):Vertex=>[x,h,z]
const rim=0xf3ead4,gold=0xc1a26a,black=0x261e22
const peak=(t:number,top:number)=>top-8.64*(1-t**4.31)

/** Our own brush lettering. Non-uniform strokes are swept around the surveyed
 * facade, with bronze flanks and a separate light channel. No font or bitmap. */
function script(sheet:Sheet,line:Curve,centre:number,y:number,w:number,h:number,depth:number,dark=false){
  const paths:number[][][]=[
    [[.012,.58,.44],[.099,.81,1],[.171,.94,.62],[.113,.68,1.15],[.049,.36,.95],[.074,.295,.67],[.178,.55,.78],[.268,.83,.84],[.213,.576,1.29],[.179,.352,1.08],[.211,.29,.54],[.279,.452,.85],[.36,.898,.75],[.353,.998,.46]],
    [[.305,.52,.4],[.366,.656,.96],[.343,.436,1.15],[.367,.372,.73],[.413,.453,.6],[.462,.665,.83],[.421,.384,1.14],[.367,.14,1.13],[.304,.04,.86],[.27,.086,.7],[.276,.17,.49],[.35,.327,.64],[.472,.489,.83],[.517,.62,.53]],
    [[.512,.626,.89],[.482,.36,1.05],[.571,.608,.64],[.604,.634,.82],[.587,.382,1.13],[.613,.365,.54],[.675,.59,.95],[.654,.351,.87],[.731,.575,.64],[.759,.61,.77],[.747,.39,1.09],[.792,.368,.61],[.841,.478,.76],[.896,.454,.5],[.978,.494,.4]],
  ]
  const point=(x:number,dy:number,off:number)=>vtx(line.sample(centre+(x-.5)*w,off),y+dy*h)
  for(const path of paths){
    let previous:Vertex[]=[]
    for(let i=0;i<path.length;i++){
      const [x,dy,k]=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(i+1,path.length-1)]
      const dx=(b[0]-a[0])*w,dh=(b[1]-a[1])*h,n=.055*h*k/Math.hypot(dx,dh)
      const side=dh*n/w,rise=dx*n/h
      const q=[point(x+side,dy-rise,depth),point(x-side,dy+rise,depth),
        point(x+side,dy-rise,depth-.265),point(x-side,dy+rise,depth-.265)]
      if(i){
        const [p0,p1,p2,p3]=previous
        sheet.quad(p0,q[0],q[1],p1,dark?0x231e22:0xffefcd,3)
        sheet.quad(p2,q[2],q[0],p0,0x805b32,9)
        sheet.quad(p1,q[1],q[3],p3,0xf0cb94,9)
      }
      if(i===0)sheet.quad(q[1],q[3],q[2],q[0],gold)
      if(i===path.length-1)sheet.quad(q[0],q[2],q[3],q[1],gold)
      previous=q
    }
  }
}

/** Slim dark mullions, lap joints and scattered inner curtains rebuild at load
 * only. The large uninterrupted reflective field, not these details, reads first. */
function glazing(s:Site,f:Edge,h:number,top:number,levels:number,seed:number,colour:number){
  const pitch=(top-h)/levels,n=Math.max(1,Math.round(f.l/1.69)),w=f.l/n
  for(let i=0;i<n;i++){
    const u=w*i
    s.mid.body.face(f,u,u+.047,h,top,.055,0x302829)
    for(let j=0;j<levels;j++){
      const k=rnd(seed+i*79+j*553),y=h+j*pitch
      if(k>.816){
        s.mid.glass.face(f,u+.096,u+w-.052,y+.143,y+pitch-.21,.031,
          tone(colour,k>.953?1.49:.682),k>.986?1:0)
      }
    }
  }
  for(let j=1;j<levels;j++){
    const y=h+j*pitch
    s.mid.body.face(f,0,f.l,y-.024,y+.036,.059,0x35292a)
  }
}

/** The pale ribbons belong to the short lake tower. The tall tower behind it
 * has uninterrupted bronze glazing framed by two limestone cheeks. */
function curtain(s:Site,line:Curve,h:number,top:number,reverse:boolean,tall:boolean){
  const {out,path,length}=line,b=s.far.body,g=s.far.glass
  for(let i=1;i<out.length;i++){
    const f=edge(out[i-1],out[i]),a=path[i-1]/length,z=path[i]/length
    const start=reverse?1-a:a,end=reverse?1-z:z
    const depth=.53+.25*Math.sin(15.71*a)+.195*Math.cos(34.7*a+.27)+.14*rnd(i*79+11)
    const c=tone(tall?0x6e5150:0x5a3d36,Math.max(.31,depth)+.28)
    const left=tall?top-7.89:peak(start,top),right=tall?top-7.89:peak(end,top)
    if(tall){
      // broad, mirrored bronze bays. Reflected light fades towards the podium.
      for(let j=0;j<6;j++){
        const y=h+(left-h-2.16)*j/6,next=h+(left-h-2.16)*(j+1)/6
        g.face(f,0,f.l,y,next,0,tone(c,.55+.149*j))
      }
      b.face(f,0,f.l,left-2.16,left,0,rim,[8,9])
      b.face(f,0,f.l,left-.235,left,.127,0xffefd7,2)
      if(i===1||i===out.length-1){
        b.trim(f,i===1?1.075:f.l-1.075,(h+left)*.5,.168,2.15,left-h,.265,rim,[8,9])
        const u=i===1?2.15:f.l-2.15
        b.face(f,u-.093,u+.093,h,left-2.08,.185,0xbda477,2)
      }
      glazing(s,f,h,left-2.16,39,42189*i+(reverse?91:0),c)
    }else{
      const pitch=(top-h-13.05)/10
      for(let j=0;j<10;j++){
        const y=h+pitch*j
        g.face(f,0,f.l,y,y+pitch-.55,0,tone(c,.5+.068*j))
        b.face(f,0,f.l,y+pitch-.55,y+pitch,0,0xffefd6,2)
        s.mid.body.quad(at(f,0,y+pitch-.55,0),at(f,f.l,y+pitch-.55,0),
          at(f,f.l,y+pitch-.55,.188),at(f,0,y+pitch-.55,.188),0x72533e,9)
        s.mid.body.face(f,0,f.l,y+pitch-.55,y+pitch,.188,0xfff2e1,2)
      }
      const y=h+10*pitch
      g.quad(at(f,0,y,0),at(f,f.l,y,0),at(f,f.l,right,0),at(f,0,left,0),tone(c,1.27))
      b.quad(at(f,0,left-.205,.091),at(f,f.l,right-.205,.091),at(f,f.l,right,.091),at(f,0,left,.091),0x976d4f,9)
      glazing(s,f,h,y,20,i*3701+(reverse?1109:0),c)
      const panes=Math.max(1,Math.round(f.l/1.7))
      for(let j=0;j<panes;j++){
        const x=f.l*j/panes,p=left+(right-left)*j/panes
        s.mid.body.face(f,x,x+.04,y,p-.25,.037,black)
      }
    }
  }
}

/** Cover the two long edges with ruled roof strips; the short end walls have
 * their own returns instead of gold bars crossing their full width. */
function enclose(s:Site,a:Curve,b:Curve,h:number,top:number,tall:boolean){
  const board=s.far.body
  const roof=(t:number)=>tall?top-7.89:peak(t,top)
  const fractions=[...new Set([...a.path.map(d=>d/a.length),...b.path.map(d=>1-d/b.length)])].sort((x,y)=>x-y)
  for(let i=1;i<fractions.length;i++){
    const u=fractions[i-1],v=fractions[i]
    if(v-u<.00001)continue
    const p=(t:number)=>vtx(a.sample(t*a.length),roof(t)),q=(t:number)=>vtx(b.sample((1-t)*b.length),roof(t))
    board.quad(p(u),p(v),q(v),q(u),tall?0xbda889:0x765343)
  }
  for(const t of [0,1]){
    const start=a.sample(a.length*t),end=b.sample((1-t)*b.length)
    const f=t?edge(start,end):edge(end,start),y=roof(t)
    const frame=tall?2.16:.34
    const n=tall?6:7
    for(let i=0;i<n;i++){
      const lo=f.l*i/n,hi=f.l*(i+1)/n
      s.far.glass.face(f,lo,hi,h,y,0,i===1||i===n-2?0x291e22:i===3?0x765143:0x49302b)
      s.mid.body.face(f,lo,lo+.07,h,y,.055,0x291e1e)
      if(i===2||i===n-1)board.trim(f,lo,(h+y)*.5,.27,.37,y-h,.28,0x31252a)
    }
    if(tall)board.face(f,0,f.l,y-2.16,y,.133,rim,9)
    for(const side of [0,1]){
      const x=side?f.l-frame/2:frame/2
      board.trim(f,x,(h+y)*.5,.146,frame,y-h,.198,tall?rim:0xceb78f,tall?9:2)
      if(!tall)for(let j=1;j<=10;j++){
        const level=h+j*(top-h-13.05)/10
        board.face(f,side?f.l-3.27:0,side?f.l:3.27,level-.55,level,.154,0xfff0cf,2)
      }
    }
  }
}

function lantern(s:Site,line:Curve,top:number){
  const middle=line.length*.5,y=top-7.89,half=12.6,width=7.62
  const p=(i:number,d:number,h:number)=>vtx(line.sample(middle+half*i/4,d),h)
  const b=s.far.body
  for(let i=-4;i<4;i++){
    b.quad(p(i,.24,y),p(i+1,.24,y),p(i+1,.24,top),p(i,.24,top),rim,[8,9])
    b.quad(p(i+1,-width,y),p(i,-width,y),p(i,-width,top),p(i+1,-width,top),0xbfa37b)
    b.quad(p(i,.24,top),p(i+1,.24,top),p(i+1,-width,top),p(i,-width,top),0xb1a285)
    b.quad(p(i,.30,top-.21),p(i+1,.30,top-.21),p(i+1,.30,top),p(i,.30,top),0xfffde6,2)
  }
  for(const i of [-4,4])b.quad(p(i,.24,y),p(i,-width,y),p(i,-width,top),p(i,.24,top),rim,9)
  script(b,line,middle,y+.64,21.53,6.35,.723,true)
}

export function wynnTowers(s:Site,w:Point[],e:Point[],deck:number,mainTop:number,encoreTop:number){
  const lake=arc([...w.slice(8),w[0]],3.61),court=arc(w.slice(1,8),3.61)
  const west=arc(e.slice(0,7),3.61),east=arc(e.slice(7),3.61)
  curtain(s,lake,deck,mainTop,false,false);curtain(s,court,deck,mainTop,true,false)
  enclose(s,lake,court,deck,mainTop,false)
  script(s.far.body,lake,lake.length-16.87,mainTop-11.91,26.6,5.99,.525)
  curtain(s,west,deck+1.14,encoreTop,false,true);curtain(s,east,deck+1.14,encoreTop,true,true)
  enclose(s,west,east,deck+1.14,encoreTop,true)
  lantern(s,west,encoreTop)
}
