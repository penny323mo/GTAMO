import {test} from 'node:test'
import assert from 'node:assert/strict'
import {StreetSave} from '../src/persistence/street-save.ts'

const waiting={cash:155,damage:1,stop:'roma'}
const towed={cash:120,damage:1,stop:'roma',towPaid:true}
const fixed={cash:0,damage:0,stop:'roma'}
const primary=({cash,damage,stop},revision)=>({version:1,ownerSeed:6601,cash,damage,stop,revision})
const credit=(p,revision)=>({...primary(p,revision),version:2,towPaid:true})

// Each transaction serializes both cursors and commits its staged changes
// together. The original single-key tests remain independent of this model.
function database(...rows){
  const data=new Map(rows.map((row,i)=>[i?'local:tow':'local',row]))
  const events={reads:[],writes:[],abort:false}
  let queue=Promise.resolve()
  const factory={open(name,version){
    assert.equal(name,'afterlight-street-progress')
    assert.equal(version,1)
    const open={}
    queueMicrotask(()=>{
      open.result={
        close(){},
        transaction(name,mode){
          assert.equal(name,'slots')
          const requests=[],changes=[]
          let aborted=false
          const tx={
            abort(){aborted=true},
            objectStore(name){
              assert.equal(name,'slots')
              return {
                openCursor(key){
                  const op={}
                  requests.push(()=>{
                    events.reads.push(key)
                    op.result=data.has(key)?{value:structuredClone(data.get(key))}:null
                    op.onsuccess()
                  })
                  return op
                },
                put(value,key){changes.push([key,structuredClone(value)])},
                delete(key){changes.push([key])}
              }
            }
          }
          queue=queue.then(()=>{
            while(requests.length&&!aborted)requests.shift()()
            if(aborted||events.abort){tx.onabort();return}
            if(changes.length){
              assert.equal(mode,'readwrite')
              events.writes.push(changes.map(([key])=>key))
              for(const [key,value] of changes){
                if(value)data.set(key,value)
                else data.delete(key)
              }
            }
            tx.oncomplete()
          })
          return tx
        }
      }
      open.onsuccess()
    })
    return open
  }}
  return {data,events,session:()=>new StreetSave(factory)}
}

test('155 to 120 to zero survives reload without changing the original six-field slot or charging twice',async()=>{
  const db=database(primary(waiting,2)),session=db.session()
  assert.deepEqual(await session.load(),{status:'loaded',revision:2,progress:waiting})
  assert.equal(db.events.writes.length,0)
  assert.deepEqual(await session.save(towed),{status:'saved',revision:3,progress:towed})
  assert.deepEqual(db.data.get('local'),primary(towed,3))
  assert.deepEqual(db.data.get('local:tow'),credit(towed,3))
  assert.equal(db.events.writes.length,1)
  const resumed=db.session()
  assert.deepEqual(await resumed.load(),{status:'loaded',revision:3,progress:towed})
  assert.equal((await resumed.save(towed)).status,'unchanged')
  const moved={...towed,stop:'lotus'}
  assert.equal((await resumed.save(moved)).revision,4)
  assert.deepEqual(db.data.get('local:tow'),credit(moved,4))
  assert.deepEqual((await db.session().load()).progress,moved)
  assert.equal((await resumed.save(fixed)).revision,5)
  assert.deepEqual(db.data.get('local'),primary(fixed,5))
  assert.ok(!db.data.has('local:tow'))
  assert.deepEqual((await db.session().load()).progress,fixed)
  assert.equal(db.events.writes.length,3)
  assert.ok(db.events.writes.every(keys=>keys.length===2))
})

test('credit is never inferred from damage, wallet or a borrowed vehicle and only literal true can be persisted',async()=>{
  const ordinary={cash:120,damage:1,stop:'roma'}
  const db=database(primary(ordinary,4)),s=db.session()
  assert.deepEqual((await s.load()).progress,ordinary)
  for(const change of [{towPaid:false},{towPaid:null},{towPaid:undefined},{towPaid:'true'},
    {cash:119},{damage:.999},{cash:120.1},{ownerSeed:6602},{id:'ride:1'},{stop:'19,20'}]){
    assert.equal((await s.save({...towed,...change})).status,'invalid')
  }
  assert.equal(db.events.writes.length,0)
  assert.equal((await s.save(towed)).revision,5)
  assert.deepEqual((await db.session().load()).progress,towed)
  assert.equal((await s.save(ordinary)).revision,6)
  assert.deepEqual((await db.session().load()).progress,ordinary)
  assert.ok(!db.data.has('local:tow'))
})

test('an older client advancing the main slot leaves stale metadata which cannot confer a free tow',async()=>{
  const ordinary={cash:120,damage:1,stop:'roma'}
  const db=database(primary(ordinary,7),credit(towed,6)),s=db.session()
  assert.deepEqual(await s.load(),{status:'loaded',revision:7,progress:ordinary})
  assert.equal(db.events.writes.length,0)
  assert.equal((await s.save({...ordinary,stop:'mgm'})).revision,8)
  assert.ok(!db.data.has('local:tow'))
  assert.equal((await db.session().load()).progress.towPaid,undefined)
})

test('malformed, mismatched and future tow claims stay untouched, even if replaced while playing',async()=>{
  const exact=credit(towed,3)
  for(const payload of [null,undefined,{...exact,version:3},{...exact,version:1},{...exact,ownerSeed:6602},
    {...exact,revision:4},{...exact,towPaid:false},{...exact,cash:119},{...exact,cash:235},
    {...exact,damage:0},{...exact,stop:'art'},{...exact,extra:true}]){
    const db=database(primary(towed,3),exact),s=db.session()
    assert.equal((await s.load()).status,'loaded')
    db.data.set('local:tow',payload)
    const status=payload?.version===3?'future':'corrupt'
    assert.equal((await s.save(fixed)).status,status)
    assert.equal((await db.session().load()).status,status)
    assert.ok(!s.enabled&&s.dirty)
    assert.equal(db.events.writes.length,0)
    assert.deepEqual(db.data.get('local:tow'),payload)
  }
  const orphan=database()
  orphan.data.set('local:tow',credit(towed,1))
  const s=orphan.session()
  await s.load()
  assert.equal((await s.save(towed)).status,'corrupt')
  assert.equal(orphan.events.writes.length,0)
})

test('simultaneous writers or a same-revision change confined to the claim cannot silently overwrite it',async()=>{
  const db=database(primary(towed,4),credit(towed,4))
  const a=db.session(),b=db.session()
  await Promise.all([a.load(),b.load()])
  const results=await Promise.all([a.save(fixed),b.save({...towed,stop:'arc'})])
  assert.deepEqual(results.map(r=>r.status).sort(),['conflict','saved'])
  assert.equal(db.events.writes.length,1)
  const winner=results.find(r=>r.status==='saved')
  assert.deepEqual((await db.session().load()).progress,winner.progress)
  for(const present of [true,false]){
    const db=database(primary(towed,9))
    if(present)db.data.set('local:tow',credit(towed,9))
    const session=db.session()
    await session.load()
    if(present)db.data.delete('local:tow')
    else db.data.set('local:tow',credit(towed,9))
    assert.equal((await session.save(fixed)).status,'conflict')
    assert.equal(db.events.writes.length,0)
  }
})

test('both halves roll back together on abort, and a coalesced repair cannot leave a phantom claim',async()=>{
  for(const paid of [true,false]){
    const db=paid?database(primary(towed,9),credit(towed,9)):database(primary(waiting,9))
    const s=db.session(),before=structuredClone(db.data)
    await s.load()
    db.events.abort=true
    assert.equal((await s.save(paid?fixed:towed)).status,'unavailable')
    assert.deepEqual(db.data,before)
    assert.equal(s.revision,9)
  }
  const db=database(primary(waiting,9)),s=db.session()
  await s.load()
  await Promise.all([s.save(towed),s.save(fixed),s.flush()])
  assert.deepEqual(db.data.get('local'),primary(fixed,10))
  assert.ok(!db.data.has('local:tow'))
  assert.equal(db.events.writes.length,1)
})

test('the first write can include a tow, but an unrecognized existing receipt is never replaced',async()=>{
  const db=database(),fresh=db.session()
  assert.equal((await fresh.load()).status,'new')
  assert.equal((await fresh.save(towed)).revision,1)
  assert.deepEqual(db.data.get('local'),primary(towed,1))
  assert.deepEqual((await db.session().load()).progress,towed)
  const future={...credit(towed,2),version:3}
  const guarded=database(primary(fixed,4),future),previous=guarded.session()
  assert.deepEqual((await previous.load()).progress,fixed)
  assert.equal((await previous.save(towed)).status,'future')
  assert.equal(guarded.events.writes.length,0)
  assert.deepEqual(guarded.data.get('local:tow'),future)
})
