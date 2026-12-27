import {tau,type V} from './furnish-form.ts'
import {terrace as y} from './guia-profile.ts'
import {edge,iron,lime,ochre,shadow,type Works} from './guia-stone.ts'

const x=25.4,z=-838.83,brass=0xb69757
const at=(a:number,r:number,h:number):V=>[x+r*Math.cos(a),y+h,z+r*Math.sin(a)]
function rim({stone,middle,detail}:Works,h:number,r:number,count:number){
  stone.column(x,z,[[y+h-.34,r-.27],[y+h-.26,r-.16],[y+h-.22,r-.15],[y+h-.12,r],[y+h,r]],0xcba369,36)
  for(const step of [.06,.36,.67,.98]){
    const f=step===.98?stone:middle
    for(let i=0;i<36;i++)f.pipe(at(i*tau/36,r-.08,h+step),at((i+1)*tau/36,r-.08,h+step),
      step===.98?.034:.018,step===.98?.034:.018,iron,5,false)
  }
  for(let i=0;i<count;i++){
    const a=i*tau/count
    middle.pipe(at(a,r-.08,h),at(a,r-.08,h+1),.042,.035,iron,6,false)
    detail.pipe(at(a,r-.08,h),at(a,r-.08,h+.11),.074,.056,iron,6,false)
  }
}
function opening({middle,detail}:Works,a:number,h:number,door=false){
  const width=door?1.08:.63,height=door?2.13:1.03,s=h+height*.5
  const d=3.5-s*.099,[u,,v]=at(a,d,s)
  const {solid,at:p}=edge([u,v],[u+Math.sin(a),v-Math.cos(a)])
  solid(middle,0,y+s,.063,width+.26,height+.14,.24,door?ochre:0xb6a183)
  solid(middle,0,y+s,.2,width,height,.042,shadow)
  solid(middle,0,y+s,.232,width-.135,height-.13,.04,door?0x1f4035:0x455360)
  for(const k of [-1,1])solid(detail,k*(width*.5+.049),y+s,.231,.083,height+.15,.113,0xefd499)
  if(door)for(let i=-2;i<=2;i++)solid(detail,i*.175,y+s,.27,.014,height-.2,.016,0x122924)
  else solid(detail,0,y+s,.266,.04,height-.1,.04,0x272b28)
  const r=width*.69+.23
  for(let i=0;i<10;i++){
    const q=(k:number,t:number,o:number)=>p(Math.cos(k)*r,y+h+height+.1+Math.sin(k)*.21+t,o)
    const a=i*Math.PI*.1,b=a+Math.PI*.1
    middle.quad(q(a,0,.28),q(b,0,.28),q(b,.145,.28),q(a,.145,.28),ochre)
    detail.quad(q(a,.145,.28),q(b,.145,.28),q(b,.145,-.15),q(a,.145,-.15),0xe5c482)
  }
}
export function lantern(w:Works){
  const {stone,middle,detail,light,colliders}=w
  stone.column(x,z,[[y,3.5],[y+.32,3.5],[y+9.8,2.515],[y+12.06,2.5]],lime,40)
  stone.column(x,z,[[y,3.58],[y+.23,3.58],[y+.32,3.5]],0xc5b198,40)
  rim(w,9.57,3.075,20);rim(w,12.01,2.82,18)
  stone.column(x,z,[[y+12,1.52],[y+12.15,1.47],[y+12.23,1.39]],0x859292,32)
  stone.column(x,z,[[y+12.19,1.345],[y+13.59,1.345]],0x426470,28)
  for(let i=0;i<14;i++){
    const a=i*tau/14
    middle.pipe(at(a,1.348,12.21),at(a,1.348,13.62),.042,.04,iron,5,false)
  }
  for(const h of [12.32,13.48])for(let i=0;i<28;i++)middle.pipe(at(i*tau/28,1.348,h),at((i+1)*tau/28,1.348,h),.037,.037,brass,5,false)
  stone.column(x,z,[[y+13.56,1.49],[y+13.64,1.54],[y+13.85,1.01],[y+14.01,.37]],0xbebdb1,30)
  stone.column(x,z,[[y+14,.275],[y+14.15,.318],[y+14.34,.242],[y+14.41,.052]],0xa3362e,18)
  stone.pipe(at(0,0,14.31),at(0,0,15),.035,.021,iron,6)
  middle.pipe(at(0,-.29,14.77),at(0,.29,14.77),.017,.017,iron,5,false)
  middle.block(x+.234,y+14.77,z,.16,.11,.018,0x9a362c)
  light.column(x,z,[[y+12.34,1.357],[y+12.86,1.36],[y+13.43,1.357]],0xfff1c5,28)
  opening(w,3.59,0,true)
  for(const a of [2.76,4.31,5.88,1.12])for(const h of [2.11,6.56])opening(w,a,h)
  const [px,,pz]=at(2.85,2.57,10)
  const exit=edge([px,pz],[px+Math.sin(2.85),pz-Math.cos(2.85)])
  exit.solid(middle,0,y+10.52,0,.81,1.96,.093,0x203930)
  for(let i=-2;i<=2;i++)exit.solid(detail,i*.145,y+10.52,.059,.018,1.89,.022,0x101c1d)
  for(let i=0;i<5;i++)colliders.push({x,z,width:6.91,depth:2.08,base:y,height:9.58,yaw:i*Math.PI/5})
}
