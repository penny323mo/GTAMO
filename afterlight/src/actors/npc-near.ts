import type {Surface} from './mesh.ts'
import {tint,type Wardrobe} from './npc-palette.ts'
import {sleeve} from './npc-shell.ts'
import {tones} from './npc-tones.ts'
import {portrait} from './npc-face.ts'
import {hand,trainer} from './npc-extremities.ts'
type Joints=Record<string,number>
const dark=0x141923,sides=[-1,1] as const

function leg(g:Surface,id:Joints,s:number,side:string,look:Wardrobe){
  const [,,pants,skin,,,,style]=look
  const shorts=style===1||style===6,x=s*.097,shadow=tint(pants,dark,.37)
  g.bind(id['knee'+side],id['thigh'+side])
  if(shorts){
    sleeve(g,skin,[[.092,.038,.045,-.005,x],[.167,.043,.052,-.009,x],[.324,.062,.073,-.014,x],
      [.397,.062,.067,-.009,x],[.469,.054,.06,.001,x,.19],[.5,.056,.061,.004,x,.75],
      [.549,.063,.069,.001,x,1]],9)
    g.profile(pants,[[.534,.074,.08,.002,x,1],[.573,.076,.083,.001,x,1],
      [.737,.092,.105,-.011,x,1],[.902,.079,.086,-.012,x*.91,1]],10)
    g.profile(shadow,[[.521,.075,.082,.002,x,1],[.542,.077,.085,.002,x,1]],10)
  }else{
    sleeve(g,pants,[[.09,.05,.051,-.005,x],[.142,.06,.061,-.008,x],[.182,.054,.056,-.008,x],
      [.335,.067,.076,-.014,x],[.439,.062,.07,0,x],[.483,.067,.079,.003,x,.28],
      [.516,.068,.077,.003,x,.72],[.579,.073,.083,-.004,x,1],
      [.747,.092,.107,-.012,x,1],[.902,.079,.086,-.012,x*.91,1]],10)
    sleeve(g,shadow,[[.108,.055,.057,-.006,x],[.13,.061,.063,-.008,x]],9)
  }
  trainer(g,id,side,s,look)
}

function arm(g:Surface,id:Joints,s:number,side:string,look:Wardrobe,long:boolean){
  const [coat,trim,,skin]=look
  const elbow=id['elbow'+side],shoulder=id['shoulder'+side]
  g.bind(elbow,shoulder)
  sleeve(g,long?coat:skin,[
    [.863,long?.034:.027,long?.038:.032,.054,s*.249],[.927,long?.04:.033,long?.044:.038,.036,s*.25],
    [1.047,long?.052:.045,long?.057:.05,.001,s*.246],[1.108,.045,.047,-.019,s*.24,.09],
    [1.138,.052,.056,-.023,s*.238,.53],[1.164,.05,.054,-.021,s*.236,.9],
    [1.231,.056,.06,-.014,s*.225,1],[1.272,.056,.061,-.012,s*.221,1],
  ],9)
  g.bind(shoulder)
  g.profile(coat,[
    [1.217,.062,.068,-.015,s*.226],[1.29,.066,.072,-.011,s*.218],
    [1.371,.076,.077,-.005,s*.206],[1.41,.067,.074,-.003,s*.193],
    [1.434,.055,.062,-.003,s*.181],[1.452,.024,.035,-.003,s*.149]
  ],10)
  if(long){
    g.bind(elbow)
    sleeve(g,tint(coat,trim,.53),[[.861,.035,.04,.054,s*.249],[.896,.038,.042,.048,s*.25]],9)
  }else{
    g.profile(trim,[[1.214,.065,.071,-.015,s*.227],[1.23,.066,.073,-.014,s*.225]],10)
  }
  hand(g,id,side,s,look)
}

function torso(g:Surface,id:Joints,look:Wardrobe,long:boolean){
  const [coat,trim,pants,skin,,,,style]=look
  const edge=tint(coat,trim,.48),shade=tint(coat,dark,.21)
  g.bind(id.chest,id.head)
  sleeve(g,skin,[[1.432,.057,.052,-.005],[1.484,.044,.049,-.008,0,.1],
    [1.538,.041,.044,-.009,0,.52],[1.589,.047,.053,0,0,.92]],11)
  g.bind(id.pelvis,id.spine)
  sleeve(g,pants,[[.823,.083,.053,-.017],[.876,.156,.095,-.013],[.91,.177,.114,-.005],[.972,.15,.106,0,0,.45]],14)
  // The bottom follows the pelvis. The crease above the pockets carries
  // the blend to the spine before the chest starts twisting.
  g.profile(long?edge:shade,[[.902,.187,.131,-.005],[.924,.19,.134,-.005,0,.06],[.939,.191,.135,-.004,0,.2]],14)
  sleeve(g,coat,[[.936,.189,.134,-.004,0,.18],[.977,.185,.129,-.004,0,.53],
    [1.038,.17,.118,-.003,0,1]],14)
  g.bind(id.spine,id.chest)
  sleeve(g,coat,[
    [1.038,.17,.118,-.003],
    [1.135,.159,.114,0,0,.18],[1.232,.175,.124,.002,0,.61],[1.32,.191,.13,.004,0,.94],
    [1.38,.197,.124,.002,0,1],[1.429,.197,.103,-.002,0,1],[1.452,.147,.083,-.002,0,1],
    [1.467,.064,.061,-.003,0,1]
  ],14)
  g.bind(id.chest)
  g.profile(shade,[[1.452,.106,.083,.001],[1.469,.076,.067,.002],[1.481,.057,.057,-.003]],12)
  g.profile(trim,[[1.476,.065,.062,0],[1.483,.057,.058,-.003]],12)
  if(long){
    g.bind(id.pelvis,id.spine)
    g.ribbon(trim,[[0,.924,.133],[0,.975,.131],[0,1.04,.119]],[0,0,1],.0039,.0028,[.06,.53,1])
    g.bind(id.spine,id.chest)
    g.ribbon(trim,[[0,1.038,.119],[0,1.128,.116],[0,1.231,.13],
      [0,1.32,.137],[0,1.38,.13],[0,1.429,.105],[0,1.457,.083],[0,1.478,.061]],
      [0,0,1],.0039,.0028,[0,.16,.61,.94,1,1,1,1])
    g.bind(id.chest)
    g.ribbon(0xe8d8b3,[[0,1.451,.092],[0,1.436,.104],[0,1.426,.111]],[0,0,1],.0049,.002)
    for(const s of sides){
      g.bind(id.spine)
      g.ribbon(shade,[[s*.075,.998,.114],[s*.106,1.055,.09],[s*.13,1.102,.065]],[s*.6,0,1],.004,.0025)
    }
  }else{
    for(const s of sides){
      g.ribbon(trim,[[s*.052,1.469,.055],[s*.032,1.436,.098],[s*.008,1.409,.119]],
        [0,.23,1],.005,.0023)
    }
    g.ribbon(edge,[[.045,1.346,.127],[.083,1.345,.117],[.113,1.345,.105]],[.32,0,1],.005,.002)
  }
  if(style===3||style===7){
    g.bind(id.spine,id.chest)
    g.ribbon(dark,[[-.147,1.445,.07],[-.113,1.39,.106],[-.061,1.32,.135],[0,1.236,.138],
      [.066,1.167,.117],[.139,1.09,.077],[.167,1.05,.026]],[0,0,1],.019,.0055,[1,1,.94,.63,.3,.04,0])
    g.profile(dark,[[1.046,.1,.04,-.123,.028],[1.078,.136,.054,-.125,.028,.09],
      [1.241,.131,.058,-.126,.014,.67],[1.269,.088,.045,-.122,.008,.8]],10)
    g.profile(trim,[[1.13,.121,.038,-.153,.022,.28],[1.185,.125,.038,-.155,.018,.47]],9)
    g.bind(id.chest)
    g.ribbon(dark,[[-.147,1.445,.07],[-.144,1.465,.001],[-.136,1.446,-.073],
      [-.084,1.36,-.128],[-.017,1.255,-.153]],[0,.8,-.7],.019,.0055)
  }
}

export function nearResident(g:Surface,id:Joints,look:Wardrobe){
  const style=look[7],long=style===1||style===2||style===4||style===6
  g.bind(id.head);portrait(g,look)
  torso(g,id,look,long)
  for(const s of sides){
    const side=s>0?'.L':'.R'
    leg(g,id,s,side,look)
    arm(g,id,s,side,look,long)
  }
  return tones(g.geometry(),look)
}
