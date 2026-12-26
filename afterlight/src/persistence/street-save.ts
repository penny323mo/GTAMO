import {findWalk} from '../world/walks.ts'

type Core={cash:number;damage:number;stop:string}
export type StreetProgress=Core&{towPaid?:true}
type Stored=Core&{version:number;revision:number;ownerSeed:number}
type Status='unloaded'|'new'|'loaded'|'saved'|'unchanged'|'invalid'|'conflict'|'future'|'corrupt'|'unavailable'
export type StreetReceipt={status:Status;progress:StreetProgress;revision:number}

const initial:StreetReceipt={status:'unloaded',revision:0,progress:{cash:300,damage:0,stop:'roma'}}
const towKey='local:tow'
const core=({cash,damage,stop}:Core)=>({cash,damage,stop})
const eligible=(p:Core)=>p.damage===1&&p.cash>=120
const paid=(p:StreetProgress)=>Object.hasOwn(p,'towPaid')&&p.towPaid===true
const copy=(p:StreetProgress):StreetProgress=>paid(p)?{...core(p),towPaid:true}:core(p)
const sameCore=(a:Core,b:Core)=>a.cash===b.cash&&a.damage===b.damage&&a.stop===b.stop
const same=(a:StreetProgress,b:StreetProgress)=>sameCore(a,b)&&paid(a)===paid(b)
function valid(p:StreetProgress){
  return !!p&&typeof p==='object'&&Object.getPrototypeOf(p)===Object.prototype&&
    Number.isSafeInteger(p.cash)&&p.cash>=0&&p.cash<=1_000_000&&
    Number.isFinite(p.damage)&&p.damage>=0&&p.damage<=1&&typeof p.stop==='string'&&!!findWalk(p.stop)
}
function validSnapshot(p:StreetProgress){
  if(!valid(p))return false
  return Object.hasOwn(p,'towPaid')?Object.keys(p).length===4&&p.towPaid===true&&eligible(p):Object.keys(p).length===3
}
function decode(raw:Stored):StreetReceipt{
  if(raw&&Number.isSafeInteger(raw.version)&&raw.version>1)return {...initial,status:'future'}
  if(!valid(raw)||raw.ownerSeed!==6601||raw.version!==1||Object.keys(raw).length!==6||
    !Number.isSafeInteger(raw.revision)||raw.revision<1)return {...initial,status:'corrupt'}
  return {status:'loaded',progress:core(raw),revision:raw.revision}
}

// The six-field local slot remains readable by v1. A pre-upgrade client
// advancing it invalidates the old receipt, even at identical cash/damage.
function withTow(prior:StreetReceipt,raw:Stored&{towPaid:true}):StreetReceipt{
  if(raw&&Number.isSafeInteger(raw.version)&&raw.version>2)return {...initial,status:'future'}
  if(!valid(raw)||!eligible(raw)||raw.version!==2||raw.ownerSeed!==6601||!paid(raw)||
    Object.keys(raw).length!==7||!Number.isSafeInteger(raw.revision)||raw.revision<1)
    return {...initial,status:'corrupt'}
  if(raw.revision<prior.revision)return prior
  if(raw.revision!==prior.revision||!sameCore(prior.progress,raw))return {...initial,status:'corrupt'}
  return {...prior,progress:{...prior.progress,towPaid:true}}
}

// Compare and put synchronously inside one readwrite transaction. A cursor
// distinguishes an empty slot from a malformed, explicitly undefined value.
function transact(factory?:IDBFactory,base=initial,next?:StreetProgress):Promise<StreetReceipt>{
  return new Promise(resolve=>{
    let done=false,db:IDBDatabase|undefined,tx:IDBTransaction|undefined
    const finish=(result:StreetReceipt)=>{
      if(done)return
      done=true
      clearTimeout(timer);db?.close()
      resolve(result)
    }
    const fail=(status:Status='unavailable')=>{
      try{tx?.abort()}catch{/* already settling */}
      finish({...base,status})
    }
    const timer=setTimeout(()=>fail(),3000)
    try{
      const open=(factory??indexedDB).open('afterlight-street-progress',1)
      open.onblocked=()=>fail()
      open.onerror=()=>fail(open.error?.name==='VersionError'?'future':'unavailable')
      open.onupgradeneeded=event=>{
        if(done||event.oldVersion!==0){open.transaction?.abort();return}
        open.result.createObjectStore('slots')
      }
      open.onsuccess=()=>{
        db=open.result
        if(done){db.close();return}
        db.onversionchange=()=>fail()
        try{
          tx=db.transaction('slots',next?'readwrite':'readonly')
          const store=tx.objectStore('slots'),op=store.openCursor('local')
          let result:StreetReceipt={...base,status:'unavailable'}
          tx.onabort=()=>fail()
          tx.oncomplete=()=>finish(result)
          const settle=(prior:StreetReceipt,hasTow=false)=>{
            if(done)return
            try{
              if(!next){result=prior;return}
              if(prior.status==='corrupt'||prior.status==='future'){result={...base,status:prior.status};return}
              if(prior.revision!==base.revision||!same(prior.progress,base.progress)){
                result={...base,status:'conflict'}
                return
              }
              const revision=base.revision+1
              if(!Number.isSafeInteger(revision)){fail();return}
              const record={version:1,revision,ownerSeed:6601,...core(next)} satisfies Stored
              store.put(record,'local')
              if(paid(next))store.put({...record,version:2,towPaid:true},towKey)
              else if(hasTow)store.delete(towKey)
              result={status:'saved',revision,progress:next}
            }catch{fail()}
          }
          op.onsuccess=()=>{
            if(done)return
            try{
              const prior:StreetReceipt=op.result?decode(op.result.value):{...initial,status:'new'}
              // Read both relevant keys before granting, updating or consuming
              // a paid tow. No separate transaction or read-time migration.
              if(prior.status==='corrupt'||prior.status==='future'||
                (!eligible(prior.progress)&&!(next&&eligible(next)))){settle(prior);return}
              const receipt=store.openCursor(towKey)
              receipt.onsuccess=()=>{
                if(done)return
                try{
                  const cursor=receipt.result
                  if(cursor)settle(withTow(prior,cursor.value),true)
                  else settle(prior)
                }catch{fail()}
              }
            }catch{fail()}
          }
        }catch{fail()}
      }
    }catch{fail()}
  })
}

/** One instance per street session. Never adopt a conflicting tab's data or
 * replace a damaged/future slot with defaults. A failed session stays local. */
export class StreetSave{
  private readonly factory?:IDBFactory
  private current={...initial}
  private loading?:Promise<StreetReceipt>
  private writing?:Promise<StreetReceipt>
  private pending?:StreetProgress
  constructor(factory?:IDBFactory){this.factory=factory}
  get status(){return this.current.status}
  get revision(){return this.current.revision}
  get dirty(){return !!this.pending}
  get enabled(){return ['new','loaded','saved','unchanged'].includes(this.status)}
  private receipt(status=this.status){
    return {status,revision:this.revision,progress:copy(this.current.progress)}
  }
  load():Promise<StreetReceipt>{
    if(this.status!=='unloaded')return Promise.resolve(this.receipt())
    return this.loading??=transact(this.factory).then(result=>{
      this.current=result
      this.loading=undefined
      return this.receipt()
    })
  }
  save(progress:StreetProgress):Promise<StreetReceipt>{
    if(!this.enabled)return Promise.resolve(this.receipt())
    if(!validSnapshot(progress))return Promise.resolve(this.receipt('invalid'))
    this.pending=copy(progress)
    return this.writing??=Promise.resolve().then(()=>this.drain())
  }
  flush(){return this.writing??Promise.resolve(this.receipt())}
  private async drain(){
    let wrote=false
    try{
      while(this.pending&&this.enabled){
        const next=this.pending
        if(same(next,this.current.progress)){
          this.pending=undefined
          if(!wrote)this.current.status='unchanged'
          break
        }
        this.current=await transact(this.factory,this.current,next)
        if(this.status==='saved')wrote=true
      }
      return this.receipt()
    }finally{this.writing=undefined}
  }
}
