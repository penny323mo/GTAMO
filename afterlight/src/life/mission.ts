import type {Position} from '../world/types.ts'

export type Line=readonly [who:string,text:string]
export type Goal='meet'|'ride'|'reach'|'fight'|'stop'|'pickup'|'lose'|'swap'|'deliver'
export type Stage={id:string;goal:Goal;task:string;at?:Position;reach?:number;lines?:readonly Line[]
  /** Where a retry puts the player, and whether a car waits there. */
  from:Position&{yaw:number};car?:boolean}
export type Failure='busted'|'beaten'|'late'|'lost'|'taken'
export const failures:Record<Failure,readonly [title:string,why:string]>={
  taken:['阿澄俾人捉走咗','佢哋拉咗佢走，張船票都冇埋。早啲打到拉住佢嗰個，佢就會放手。'],
  busted:['被捕','警員制服咗你，單嘢搞唔成。'],
  beaten:['倒下','你畀人打低咗。'],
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
/** Everything the story needs to know about the street this instant. */
export type Facts=Position&{driving:boolean;met:boolean;rivals:number;bag:boolean;stars:number;busted:boolean;beaten:boolean
  /** The car being chased: pulled over, or out of reach. */
  stopped?:boolean;lost?:boolean
  /** 阿澄 has been dragged out of reach. */
  taken?:boolean
  /** At the wheel of a car the police have not been chasing. */
  swapped?:boolean}
export type Outcome={passed:boolean;failure?:Failure;seconds:number;blows:number;damage:number;crimes:number;pay:number;grade:'S'|'A'|'B'|'C'}

/** The courier's evening: one stage at a time, from the first word to the
 * result. Holds no scene objects, so that a retry is only a change of stage. */
export class Mission{
  index=0
  status:'offered'|'running'|'passed'|'failed'='offered'
  failure?:Failure
  seconds=0
  /** Seconds before the boat leaves, during the last stage. */
  left=lastBoat
  blows=0
  crimes=0
  damage=0
  retries=0
  private chased=false
  get stage(){return stages[this.index]}
  /** Returns what has just been completed, once. */
  step(dt:number,f:Facts):Stage|undefined{
    if(this.status==='passed'||this.status==='failed')return
    if(this.status==='running'){
      this.seconds+=dt
      if(this.stage.goal==='deliver')this.left=Math.max(0,this.left-dt)
      const failure=f.busted?'busted':f.beaten?'beaten':this.stage.goal==='stop'&&f.lost?'lost':this.stage.id==='guard'&&f.taken?'taken':this.left<=0?'late':undefined
      if(failure){this.status='failed';this.failure=failure;return}
    }
    if(!this.done(f))return
    const stage=this.stage
    this.status='running'
    if(this.index===stages.length-1)this.status='passed'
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
    this.status=this.index?'running':'offered';this.failure=undefined;this.chased=false;this.left=lastBoat
  }
  restart(){
    this.index=0;this.status='offered';this.failure=undefined;this.chased=false;this.left=lastBoat
    this.seconds=this.blows=this.crimes=this.damage=this.retries=0
  }
  get outcome():Outcome{
    const passed=this.status==='passed'
    const cost=this.blows*20+Math.round(this.damage*300)+this.crimes*60+this.retries*100
    const score=100-this.blows*3-this.damage*25-this.crimes*6-this.retries*15-Math.max(0,this.seconds-840)/12
    return {passed,failure:this.failure,seconds:Math.round(this.seconds),blows:this.blows,damage:this.damage,crimes:this.crimes,
      pay:passed?Math.max(200,1200-cost):0,grade:score>=88?'S':score>=70?'A':score>=45?'B':'C'}
  }
}
