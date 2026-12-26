import { alloy, amber, chrome, glass, lathe, lens, rail, rubber, shell, signs, stop, trim, type Assembly } from './chassis.ts'
import type { Point } from './mesh.ts'

function mudguard(a: Assembly, front: boolean, turn: number) {
  const { body:g, paint, rig } = a
  const z = front ? rig.d.front : rig.d.rear
  const arc: Point[][] = []
  g.bind(turn)
  for (let i = 0; i <= 10; i++) {
    const angle = (front ? -1.13 : -1.21) + i * (front ? .2 : .225)
    const section = [[-.089,.302],[-.076,.329],[0,.338],[.076,.329],[.089,.302],
      [.072,.303],[.066,.315],[0,.323],[-.066,.315],[-.072,.303]]
    arc.push(section.map(([x,r]): Point => [x,.285+Math.cos(angle)*r,z+Math.sin(angle)*r]))
  }
  g.sweep(front ? paint : trim,arc.map(section=>section.reverse()))
}

export function motorcycle(a: Assembly) {
  const { body:g, lamps, windows, paint, rig } = a
  const fork = rig.bones.indexOf(rig.wheels[0].yaw)
  mudguard(a, true, fork)
  mudguard(a, false, 0)
  g.bind(0)
  // Swingarm, triangular backbone, rear suspension, exposed motor and foot rests.
  for (const side of signs) {
    const s = side
    g.tube(alloy,[s*.091,.285,-.674],[s*.12,.324,-.061],.039,.053)
    g.tube(trim,[s*.088,.29,-.639],[s*.127,.695,-.359],.036,.027)
    g.tube(chrome,[s*.093,.361,-.584],[s*.127,.686,-.365],.018)
    for (let j=0; j<5; j++) {
      const h = .026*j
      g.tube(0xdaa342,[s*.096,.375+h,-.578+h*.7],[s*.098,.39+h,-.567+h*.7],.039,.039,7)
    }
    rail(g,trim,[[s*.114,.687,-.603],[s*.13,.622,-.28],[s*.127,.316,-.073],
      [s*.128,.299,.218],[s*.096,.815,.472],[s*.116,.674,-.103],[s*.13,.622,-.28]],.033)
    g.tube(rubber,[s*.109,.296,-.079],[s*.228,.296,-.079],.022)
    g.tube(chrome,[s*.076,.281,-.677],[s*.108,.281,-.677],.026)
  }
  lathe(g,trim,[0,.433,.061],[[-.179,.102],[-.15,.164],[.15,.164],[.179,.102]],16,true)
  lathe(g,alloy,[0,.433,.061],[[-.182,.079],[.182,.079]],14,true)
  lathe(g,trim,[0,.433,.061],[[-.188,.046],[.188,.046]],12,true)
  for (let i=0; i<6; i++) shell(g, i%2 ? alloy : trim, [0,.506+.028*i,.201+.008*i],[.274,.029,.179],.009)
  rail(g,alloy,[[-.109,.55,.268],[-.154,.329,.264],[-.162,.215,.175],[-.171,.211,-.191],[-.182,.305,-.453]],.023)
  g.tube(chrome,[-.178,.239,-.249],[-.187,.383,-.758],.048,.065,12)
  g.tube(trim,[-.187,.383,-.758],[-.187,.392,-.777],.05,.05,12)
  rail(g,trim,[[.133,.41,.05],[.128,.358,-.671],[.128,.213,-.671],[.133,.282,.05]],.013)
  lathe(g,alloy,[0,.285,-.674],[[.116,.082],[.135,.082]],14,true)
  // A stepped saddle and compact flared tank make the silhouette distinct from a scooter.
  g.profile(paint,[[.553,.121,.231,-.312],[.669,.151,.371,-.366],[.729,.14,.363,-.394]],12)
  g.profile(rubber,[[.718,.149,.383,-.399],[.768,.153,.393,-.406],[.809,.135,.368,-.41]],14)
  g.profile(trim,[[.789,.139,.224,-.58],[.85,.125,.203,-.582],[.867,.108,.193,-.576]],12)
  g.profile(paint,[[.598,.123,.191,.161],[.705,.174,.287,.181],[.835,.177,.283,.216],
    [.912,.123,.209,.251],[.937,.074,.119,.233]],16)
  g.profile(alloy,[[.929,.052,.073,.211],[.945,.046,.061,.211]],10)
  for (const s of signs) {
    rail(g,chrome,[[s*.153,.739,.045],[s*.18,.777,.179],[s*.168,.823,.304]],.009)
    g.tube(trim,[s*.112,.704,-.651],[s*.166,.689,-.804],.013)
    lamps.oval(amber,[s*.174,.687,-.823],[.031,.022,.036],8,4)
  }
  shell(g,trim,[0,.757,-.797],[.238,.099,.095],.029)
  shell(lamps,stop,[0,.762,-.848],[.193,.061,.02],.009)
  g.tube(trim,[0,.662,-.799],[0,.504,-.978],.024)
  shell(g,rubber,[0,.498,-.975],[.176,.104,.019],.007)
  // Front fork, headlight, handlebars and mirrors use the steering joint.
  g.bind(rig.steeringIndex)
  lamps.bind(rig.steeringIndex)
  windows.bind(rig.steeringIndex)
  for (const s of signs) {
    g.bind(fork,rig.steeringIndex)
    g.tube(alloy,[s*.094,.277,.732],[s*.094,.569,.625],.036,.033)
    g.bind(rig.steeringIndex)
    g.tube(chrome,[s*.094,.509,.65],[s*.094,.957,.475],.024,.026)
    g.tube(trim,[s*.094,.759,.547],[s*.094,.958,.476],.032,.034)
    g.tube(alloy,[s*.044,.981,.464],[s*.264,1.039,.347],.016)
    g.tube(rubber,[s*.246,1.035,.356],[s*.376,1.039,.324],.023)
    g.tube(chrome,[s*.241,1.031,.369],[s*.36,1.014,.392],.009)
    g.tube(trim,[s*.219,1.027,.366],[s*.344,1.209,.388],.011)
    g.oval(trim,[s*.359,1.227,.393],[.069,.044,.024],10,5)
    g.oval(chrome,[s*.359,1.231,.38],[.057,.033,.016],10,4)
    g.tube(trim,[s*.091,.754,.558],[s*.174,.795,.605],.014)
    lamps.oval(amber,[s*.18,.795,.606],[.028,.023,.032],8,4)
  }
  g.tube(alloy,[-.133,.963,.478],[.133,.963,.478],.039)
  g.tube(rubber,[0,.835,.514],[0,.835,.687],.126,.132,18)
  g.tube(chrome,[0,.835,.661],[0,.835,.704],.133,.127,18)
  lamps.tube(lens,[0,.835,.701],[0,.835,.714],.115,.115,18)
  windows.quad(glass,[-.117,.924,.664],[.117,.924,.664],[.089,1.087,.541],[-.089,1.087,.541])
  g.bind(2)
  g.profile(paint,[[.62,.09,.05,.593],[.672,.168,.083,.58],[.734,.149,.055,.563]],10)
}
