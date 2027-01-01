import type {Position} from '../world/types.ts'

export type Line=readonly [who:string,text:string]
export type Goal='meet'|'ride'|'reach'|'fight'|'stop'|'pickup'|'lose'|'swap'|'deliver'|'take'|'bring'
export type Stage={id:string;goal:Goal;task:string;at?:Position;reach?:number;lines?:readonly Line[]
  /** Where a retry puts the player, and whether a car waits there. */
  from:Position&{yaw:number};car?:boolean}
type Place=Position&{yaw:number}
export type Rival=Place&{variant:number;figure:string}
/** One job from the first word to the result: who, where and what is said. */
export type Plot={
  id:string;title:string;stages:readonly Stage[]
  /** What the telephone says when the job comes up, and how it ends. */
  call?:readonly Line[];won:string
  /** Endings of its own, where the usual words do not fit. */
  ends?:Partial<Record<Failure,readonly [title:string,why:string]>>
  /** Seconds for the last errand, seconds a good run takes, and the pay. */
  limit:number;par:number;pay:number
  /** Where 阿澄 stands, and during which stages. */
  host:Place;hosted:readonly string[]
  /** The three who have to be beaten first, and friends of theirs who come back for 阿澄. */
  rivals:readonly Rival[];mates?:readonly Rival[]
  /** Whoever waits at the last stop with both hands out. */
  taker:Rival
  /** The ringleader's way out, and where a retry of the chase begins. */
  course:readonly Position[];getaway:Place
  /** A particular car that has to be brought back in one piece. */
  prize?:Place
  /** Where the borrowed car waits: at the meeting, at the fight, and after the escape. */
  spare:{meet:Place;fight:Place;late:Place}
  /** Stages after which a retry finds it at the last two of these. */
  late:readonly string[];again:readonly string[]}
export type Failure='busted'|'beaten'|'late'|'lost'|'taken'|'wrecked'
export const failures:Record<Failure,readonly [title:string,why:string]>={
  taken:['阿澄俾人捉走咗','佢哋拉咗佢走，張船票都冇埋。早啲打到拉住佢嗰個，佢就會放手。'],
  busted:['被捕','警員制服咗你，單嘢搞唔成。'],
  beaten:['倒下','你畀人打低咗。'],
  wrecked:['架車爛咗','撞到咁樣，冇人會收貨。'],
  lost:['跟甩','架賊車走甩咗，公文袋冇晒影。'],
  late:['遲到','最後一班船已經開走。']
}
/** Seconds to bring the parcel to the pier once the pursuit is over. */
export const lastBoat=170
const forecourt={x:-473,z:-272,yaw:.835},depot={x:-567,z:47.4,yaw:1.57},kerb={x:-143.4,z:43.6,yaw:-1.2}
export const stages:readonly Stage[]=[
  {id:'meet',goal:'meet',task:'搵阿澄傾偈',at:{x:-462.2,z:-267.2},from:forecourt,car:true,lines:[
    ['阿澄','阿朗！你嚟得啱。我個公文袋喺巴士總站畀人搶咗。'],
    ['阿澄','三個後生仔，仲喺日大馬路嗰邊蒲頭。入面份文件今晚要上船。'],
    ['阿朗','架車借我，我去攞返。']]},
  {id:'ride',goal:'ride',task:'上阿澄架車，或者自己搵一架',from:forecourt,car:true},
  {id:'depot',goal:'reach',task:'駕車去城市日前地巴士總站',at:{x:-553,z:47.5},reach:27,from:forecourt,car:true,lines:[
    ['阿朗','就係佢哋。落車同佢哋講清楚。']]},
  {id:'brawl',goal:'fight',task:'打低三個搶匪',at:{x:-553,z:47.5},from:depot,car:true,lines:[
    ['搶匪','個袋喺大佬度……佢揸緊車走！'],
    ['阿朗','走唔甩嘅。']]},
  {id:'chase',goal:'stop',task:'上車追停架賊車',from:depot,car:true,lines:[
    ['阿朗','停低喇。落車，攞返個袋！']]},
  {id:'boss',goal:'fight',task:'打低大佬',from:depot,car:true},
  {id:'bag',goal:'pickup',task:'執返公文袋',from:depot,car:true,lines:[
    ['阿朗','到手。有人報咗警，大佬架車仲插住匙，攞佢走！']]},
  {id:'heat',goal:'lose',task:'甩開警察',from:depot,car:true,lines:[
    ['阿朗','甩咗。不過架車畀人認得，要換一架。']]},
  {id:'swap',goal:'swap',task:'換一架車',from:kerb,car:true,lines:[
    ['阿澄','阿朗，船票喺我度！大佬啲手足搵到嚟星際，快啲返嚟！'],
    ['阿朗','企喺度，我即刻到。']]},
  {id:'back',goal:'reach',task:'趕返星際搵阿澄',at:{x:-462.2,z:-267.2},reach:24,from:kerb,car:true,lines:[
    ['阿澄','阿朗！佢哋三個呀！']]},
  {id:'guard',goal:'fight',task:'保護阿澄，打低三個手足',at:{x:-462.2,z:-267.2},from:forecourt,car:true,lines:[
    ['阿朗','冇事喇。張船票呢？']]},
  {id:'ticket',goal:'meet',task:'同阿澄攞船票',at:{x:-462.2,z:-267.2},from:forecourt,car:true,lines:[
    ['阿澄','喺度。最後一班船就嚟開，快啲去文化中心碼頭！']]},
  {id:'pier',goal:'deliver',task:'開船前送到澳門文化中心',at:{x:146.5,z:92},reach:8,from:forecourt,car:true,lines:[
    ['船務員','啱啱趕到。份文件交畀我得喇。'],
    ['阿澄','阿朗，多謝晒。人工過咗數畀你。']]}
]
/** 阿澄's parcel, round the hotels of the reclaimed land. */
export const courier:Plot={id:'courier',title:'末班船',stages,won:'末班船趕到。',limit:lastBoat,par:840,pay:1200,
  host:{x:-462.2,z:-267.2,yaw:-1.2},hosted:['meet','ride','back','guard','ticket'],
  rivals:[{x:-554,z:47,yaw:-1.2,variant:2,figure:'dark-shirt'},{x:-551.5,z:48.6,yaw:-1.5,variant:4,figure:'cap'},{x:-555,z:49.6,yaw:-.9,variant:7,figure:'black-tee'}],
  taker:{x:147.6,z:93.4,yaw:-2.4,variant:6,figure:'polo'},
  // The ringleader's friends, round 阿澄 at the hotel.
  mates:[{x:-464.6,z:-270.4,yaw:.6,variant:3,figure:'black-tee'},{x:-460.2,z:-271.4,yaw:-.4,variant:5,figure:'dark-shirt'},{x:-466.4,z:-266.6,yaw:1.6,variant:8,figure:'cap'}],
  // Round the square, past the MGM, along the waterfront by Kun Iam and on to the Cultural Centre.
  course:[{x:-712,z:50},{x:-445,z:46},{x:-362,z:140},{x:-300,z:227},{x:-185,z:240},{x:-53,z:157},{x:98,z:156}],
  getaway:{x:-565,z:52.3,yaw:0},
  spare:{meet:{x:-459.9,z:-263.2,yaw:2.47},fight:{x:-565,z:54.3,yaw:-1.57},late:{x:-146.4,z:44,yaw:0}},late:['swap','back'],again:['depot','guard','ticket','pier']}
/** Everything the story needs to know about the street this instant. */
export type Facts=Position&{driving:boolean;met:boolean;rivals:number;bag:boolean;stars:number;busted:boolean;beaten:boolean
  /** The car being chased: pulled over, or out of reach. */
  stopped?:boolean;lost?:boolean
  /** 阿澄 has been dragged out of reach. */
  taken?:boolean
  /** At the wheel of a car the police have not been chasing. */
  swapped?:boolean
  /** In the very car the job is about; that car is past repair. */
  prize?:boolean;wrecked?:boolean}
export type Outcome={passed:boolean;failure?:Failure;seconds:number;blows:number;damage:number;crimes:number;pay:number;grade:'S'|'A'|'B'|'C'}

/** The courier's evening: one stage at a time, from the first word to the
 * result. Holds no scene objects, so that a retry is only a change of stage. */
export class Mission{
  index=0
  status:'offered'|'running'|'passed'|'failed'='offered'
  failure?:Failure
  seconds=0
  /** Seconds before the boat leaves, during the last stage. */
  left:number
  blows=0
  crimes=0
  damage=0
  retries=0
  private chased=false
  plot:Plot
  constructor(plot:Plot=courier){this.plot=plot;this.left=plot.limit}
  /** Another job altogether. */
  take(plot:Plot){this.plot=plot;this.restart()}
  get stages(){return this.plot.stages}
  get stage(){return this.plot.stages[this.index]!}
  /** Returns what has just been completed, once. */
  step(dt:number,f:Facts):Stage|undefined{
    if(this.status==='passed'||this.status==='failed')return
    if(this.status==='running'){
      this.seconds+=dt
      if(this.stage.goal==='deliver'||this.stage.goal==='bring')this.left=Math.max(0,this.left-dt)
      const failure=f.busted?'busted':f.beaten?'beaten':this.stage.goal==='stop'&&f.lost?'lost':this.stage.id==='guard'&&f.taken?'taken':f.wrecked&&this.index>this.stages.findIndex(s=>s.goal==='take')?'wrecked':this.left<=0?'late':undefined
      if(failure){this.status='failed';this.failure=failure;return}
    }
    if(!this.done(f))return
    const stage=this.stage
    this.status='running'
    if(this.index===this.stages.length-1)this.status='passed'
    else{this.index++;this.chased=false}
    return stage
  }
  private done(f:Facts){
    const s=this.stage,near=!!s.at&&Math.hypot(s.at.x-f.x,s.at.z-f.z)<(s.reach??3)
    if(f.stars)this.chased=true
    switch(s.goal){
      case 'meet':return f.met
      case 'ride':return f.driving
      // Trouble with the police is not to be brought along to a friend.
      case 'reach':return near&&!(f.stars&&s.id==='back')
      case 'swap':return !!f.swapped
      case 'take':return !!f.prize
      case 'bring':return near&&!!f.prize&&!f.stars
      case 'fight':return f.rivals===0
      case 'stop':return !!f.stopped
      case 'pickup':return f.bag
      case 'lose':return this.chased&&f.stars===0
      // Nobody hands over a parcel with a patrol car at the kerb.
      case 'deliver':return near&&!f.driving&&!f.stars
    }
  }
  /** Back to the start of the stage that went wrong. */
  retry(){
    this.retries++
    this.status=this.index?'running':'offered';this.failure=undefined;this.chased=false;this.left=this.plot.limit
  }
  restart(){
    this.index=0;this.status='offered';this.failure=undefined;this.chased=false;this.left=this.plot.limit
    this.seconds=this.blows=this.crimes=this.damage=this.retries=0
  }
  get outcome():Outcome{
    const passed=this.status==='passed'
    const cost=this.blows*20+Math.round(this.damage*300)+this.crimes*60+this.retries*100
    const score=100-this.blows*3-this.damage*25-this.crimes*6-this.retries*15-Math.max(0,this.seconds-this.plot.par)/12
    return {passed,failure:this.failure,seconds:Math.round(this.seconds),blows:this.blows,damage:this.damage,crimes:this.crimes,
      pay:passed?Math.max(200,this.plot.pay-cost):0,grade:score>=88?'S':score>=70?'A':score>=45?'B':'C'}
  }
}

const wharf={x:-1453,z:-1125,yaw:1},temple={x:-2167,z:-574,yaw:.2},corner={x:-1172,z:-694,yaw:-1.4}
/** The cake shop's recipe book, through the old harbour town. */
export const bakery:Plot={id:'bakery',title:'餅譜',limit:260,par:780,pay:1500,won:'餅譜返到手，今晚開爐。',
  call:[['阿澄（電話）','阿朗，又要麻煩你。我表叔間餅舖出咗事。'],['阿澄（電話）','我喺司打口等你，快啲嚟。']],
  ends:{lost:['跟甩','架車走甩咗，本餅譜追唔返。'],late:['遲到','酒會已經開始，表叔等唔到本餅譜。']},
  stages:[
    {id:'meet',goal:'meet',task:'去司打口搵阿澄',at:{x:-1449,z:-1122.5},from:wharf,car:true,lines:[
      ['阿澄','我表叔做咗四十年杏仁餅，成日俾人收陀地。'],
      ['阿澄','佢唔肯畀，班人就搶走咗祖傳餅譜。而家喺媽閣廟前地。'],
      ['阿朗','餅譜我攞返。陀地，佢哋一蚊都冇。']]},
    {id:'ride',goal:'ride',task:'上車去媽閣',from:wharf,car:true},
    {id:'temple',goal:'reach',task:'去媽閣廟前地',at:{x:-2166,z:-558},reach:42,from:wharf,car:true,lines:[
      ['收數佬','呢度冇餅食，行開。'],
      ['阿朗','我唔係嚟食餅。']]},
    {id:'brawl',goal:'fight',task:'打低三個收數佬',at:{x:-2162,z:-550},from:temple,car:true,lines:[
      ['收數佬','本簿喺恆哥車上……佢走緊喇！'],
      ['阿朗','內港得一條路，睇你走去邊。']]},
    {id:'chase',goal:'stop',task:'上車追停恆哥架車',from:temple,car:true,lines:[
      ['阿朗','落車，恆哥。本餅譜唔係你嘅。']]},
    {id:'boss',goal:'fight',task:'打低恆哥',from:temple,car:true},
    {id:'bag',goal:'pickup',task:'執返本餅譜',from:temple,car:true,lines:[
      ['阿朗','仲有陣杏仁味。有警笛，走先。']]},
    {id:'heat',goal:'lose',task:'甩開警察',from:corner,car:true,lines:[
      ['阿澄（電話）','攞到未呀？表叔今晚喺旅遊塔酒會整餅，冇本譜開唔到爐！'],
      ['阿朗','換架車就嚟。']]},
    {id:'swap',goal:'swap',task:'換一架車',from:corner,car:true},
    {id:'tower',goal:'deliver',task:'開場前送餅譜去旅遊塔',at:{x:-1747,z:361},reach:6,from:corner,car:true,lines:[
      ['表叔','係呢本！我阿爺手寫㗎。後生仔，多謝晒你。'],
      ['表叔','第時嚟舖頭，杏仁餅任食。']]}
  ],
  host:{x:-1449,z:-1122.5,yaw:-1.9},hosted:['meet','ride'],
  rivals:[{x:-2162,z:-550,yaw:-2.9,variant:5,figure:'dark-shirt'},{x:-2159.6,z:-551.6,yaw:-2.6,variant:9,figure:'cap'},{x:-2164.4,z:-548.6,yaw:3,variant:1,figure:'black-tee'}],
  taker:{x:-1747,z:361.6,yaw:3,variant:4,figure:'grandpa'},
  // Up the inner harbour, round by the wharves, and across town on 新馬路.
  course:[{x:-1910,z:-779},{x:-1536,z:-1055},{x:-1385,z:-1192},{x:-1246,z:-1350},{x:-1145,z:-1141},{x:-1039,z:-878},{x:-960,z:-698},{x:-727,z:-491},{x:-612,z:-399}],
  getaway:{x:-2170,z:-588,yaw:-1.3},
  spare:{meet:{x:-1453.3,z:-1107.7,yaw:-2.42},fight:{x:-2171.8,z:-592.5,yaw:-1.3},late:{x:-1182,z:-692.4,yaw:2.76}},late:['swap','tower'],again:['temple']}
const village={x:-1074,z:3767,yaw:.9},depotHub={x:-1917,z:3088,yaw:-2.6}
/** A car the garage was never paid for, back from the racecourse without a scratch. */
export const repo:Plot={id:'repo',title:'收車',limit:200,par:600,pay:1800,won:'架車返到車房，過數。',
  call:[['阿澄（電話）','阿朗，今次係氹仔。有單收車，做唔做？'],['阿澄（電話）','官也街口等你。']],
  ends:{late:['遲到','個客報咗失車，車房唔敢收貨。']},
  stages:[
    {id:'meet',goal:'meet',task:'去氹仔官也街口搵阿澄',at:{x:-1068,z:3770},from:village,car:true,lines:[
      ['阿澄','車房幫人整好架車，佢一毫子都冇畀，夾硬揸走咗。'],
      ['阿澄','架車泊咗喺馬場巴士站，有三個人睇住。'],
      ['阿澄','記住，要完完整整揸返嚟。撞爛咗就冇錢收。']]},
    {id:'ride',goal:'ride',task:'上車去馬場',from:village,car:true},
    {id:'hub',goal:'reach',task:'去馬場巴士站',at:{x:-1922,z:3080},reach:30,from:village,car:true,lines:[
      ['睇車佬','架車有主嘅，行開！'],
      ['阿朗','有主？張單仲未找數喎。']]},
    {id:'brawl',goal:'fight',task:'打低三個睇車佬',at:{x:-1924,z:3074},from:depotHub,car:true,lines:[
      ['阿朗','車匙我攞咗。']]},
    {id:'take',goal:'take',task:'上架欠數嘅車',from:depotHub,car:true,lines:[
      ['阿朗','係佢喇。慢慢嚟，唔好撞花。']]},
    {id:'heat',goal:'lose',task:'甩開警察，唔好撞爛架車',from:depotHub,lines:[
      ['阿澄（電話）','車房開緊門等你。爛咗唔收㗎！']]},
    {id:'garage',goal:'bring',task:'將架車完好揸返官也街口',at:{x:-1106.8,z:3758.6},reach:8,from:depotHub,lines:[
      ['師傅','嘩，真係攞得返。等我睇睇……'],
      ['師傅','得，人工過咗畀你。']]}
  ],
  host:{x:-1068,z:3770,yaw:-2.2},hosted:['meet','ride'],
  taker:{x:-1100,z:3762,yaw:-2,variant:6,figure:'polo'},
  rivals:[{x:-1922,z:3075.6,yaw:-.6,variant:2,figure:'dark-shirt'},{x:-1929.6,z:3071.4,yaw:.8,variant:4,figure:'cap'},{x:-1919,z:3075.4,yaw:-.9,variant:7,figure:'black-tee'}],
  course:[],getaway:{x:-1922,z:3071.6,yaw:1.19},prize:{x:-1926,z:3073.4,yaw:1.19},
  spare:{meet:{x:-1087.5,z:3753,yaw:-1.37},fight:{x:-1920.4,z:3095,yaw:-1.94},late:{x:-1920.4,z:3095,yaw:-1.94}},late:[],again:['hub']}
export const plots:readonly Plot[]=[courier,bakery,repo]
