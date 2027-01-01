/** Original street metalwork in metres. */
import {Form,type Ring} from './street-form.ts';
import type {StreetPlan} from './street-placement.ts';
const dark=0x183e45,steel=0x456c70,trim=0x9a7f4c,bright=0xe3bf7d,glow=0xffeac3;
function lens(f:Form,profile:[number,number][],color:number,sides=12){
  let last:number[]=[];
  for(const [y,r] of profile){
    const ring:number[]=[];
    for(let i=0;i<sides;i++){
      const t=i*Math.PI*2/sides;
      ring.push(f.vertex(Math.cos(t)*r,y,1.36-Math.sin(t)*r*2.01,color));
    }
    if(last.length)for(let i=0;i<sides;i++){
      const k=(i+1)%sides;f.face(last[i],last[k],ring[k],ring[i]);
    }
    last=ring;
  }
}
export function lantern(close:boolean) {
  const body=new Form(),light=new Form();
  if(close){
    body.column(0,0,[[0,.172],[.064,.177],[.096,.158],[.152,.142],[.526,.128],[.626,.109],[.706,.084]],dark,10);
    body.column(0,0,[[.652,.101],[.685,.115],[.726,.104],[.74,.08]],trim,10);
    body.column(0,0,[[.71,.082],[1.026,.074],[5.52,.052],[5.71,.059],[6.04,.044]],steel,9);
    for(let i=0;i<8;i++){
      const t=i*Math.PI/4,x=Math.cos(t),z=Math.sin(t);
      body.rod([.144*x,.146,.144*z],[.128*x,.518,.128*z],.013,steel,4);
    }
    for(const y of [.117,.548,1.03,2.68,5.225,5.488,5.92]){
      const r=y<.2?.172:y<.53?.15:y<.6?.131:y<1.1?.094:.075;
      body.column(0,0,[[y-.028,r],[y,r+.008],[y+.03,r]],y===.548||y>5.4?bright:trim);
    }
    body.column(0,0,[[5.96,.075],[6.045,.115],[6.112,.073],[6.204,.026]],trim);
    body.tube([[0,5.33,0,.057],[0,5.59,.055,.053],[0,5.834,.19,.049],
      [0,6.015,.42,.047],[0,6.1,.692,.046],[0,6.104,1.09,.042],[0,6.082,1.399,.046]],dark,7);
    body.tube([[0,5.51,.025,.025],[0,5.53,.28,.027],[0,5.605,.536,.024],
      [0,5.729,.753,.022],[0,5.904,.92,.019],[0,6.106,.986,.025]],steel,5);
    body.rod([0,5.647,.615],[0,6.093,.615],.019,trim);
    body.tube([[0,5.68,.592,.019],[0,5.745,.42,.019],[0,5.85,.365,.018],[0,5.947,.47,.016],
      [0,5.939,.542,.015],[0,5.868,.54,.013]],bright,5);
    lens(body,[[5.952,.224],[5.979,.253],[6.018,.254],[6.081,.22],[6.142,.125],[6.16,.001]],dark,16);
    lens(body,[[5.986,.256],[6.014,.256]],bright,16);
    lens(light,[[5.903,0],[5.919,.136],[5.955,.225],[5.967,.229]],glow,16);
    for(const x of [-.072,.072])body.rod([x,5.93,1.009],[x,5.925,1.709],.008,steel,4);
  }else{
    body.column(0,0,[[0,.16],[.63,.12],[.74,.071],[6.1,.05]],steel,6);
    body.tube([[0,5.35,0,.056],[0,5.887,.24,.048],[0,6.055,.62,.042],[0,6.05,1.36,.05]],dark,5);
    lens(body,[[5.952,.23],[6.023,.253],[6.131,.01]],dark,8);
    lens(light,[[5.904,0],[5.959,.237]],glow,8);
  }
  return {body:body.geometry(),light:light.geometry()};
}

export function treeWell(){
  const f=new Form();
  f.box(0,-.005,0,1.19,.07,1.18,0x4c4032);
  for(const side of [-1,1]){
    f.box(0,.032,side*.563,1.19,.068,.067,0x80766b);
    f.box(side*.562,.032,0,.067,.068,1.066,0x897e71);
    f.box(side*.522,.051,0,.021,.025,1.044,0x2f4d4a);
    f.box(0,.051,side*.522,1.05,.025,.021,0x2f4d4a);
    f.box(0,.048,side*.231,.46,.031,.043,0x506055);
    f.box(side*.231,.048,0,.043,.031,.50,0x506055);
    for(let j=0;j<8;j++)f.box(side*(.263+.034*j),.04,0,.019,.023,1.024,0x435450);
    for(let j=-4;j<=4;j++)f.box(j*.051,.041,side*.386,.028,.027,.253,0x42534e);
    for(const x of [-.46,.46])f.box(x,.063,side*.52,.052,.021,.044,trim);
  }
  return f.geometry();
}

function barrier(f:Form,width:number,height:number) {
  const half=width/2-.07,h=height;
  for(const side of [-1,1]){
    const x=side*half;
    f.column(x,0,[[0,.078],[.064,.078],[.104,.051],[h-.08,.048],[h,.066]],dark,8);
    f.column(x,0,[[h-.18,.053],[h-.117,.055]],bright,8);
    f.box(x,.064,0,.138,.078,.142,steel);
  }
  for(const y of [.172,h-.168,h-.041])f.rod([-half,y,0],[half,y,0],y===h-.041?.041:.025,dark,8);
  const bays=Math.max(3,Math.round(2*half/.417));
  for(let i=1;i<bays;i++){
    const x=(2*i/bays-1)*half;
    f.rod([x,.18,0],[x,h-.15,0],.019,steel);
  }
  for(let i=0;i<bays;i++){
    const x=((2*i+1)/bays-1)*half;
    const path:Ring[]=[];
    for(let k=0;k<=8;k++){
      const a=k*Math.PI/4;path.push([x+Math.cos(a)*half/bays*.83,.438+Math.sin(a)*.242,0,.014]);
    }
    f.tube(path,i%2?steel:trim,5);
  }
}
export function publicWorks(plan:StreetPlan){
  const body=new Form(),glass=new Form(),lights=new Form();
  for(const rail of plan.rails)barrier(body.at(rail),rail.width,rail.height??.86);
  return {body,glass,lights};
}
