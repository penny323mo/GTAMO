import {test} from 'node:test'
import assert from 'node:assert/strict'
import {StreetSave} from '../src/persistence/street-save.ts'
import {walks} from '../src/world/walks.ts'

const defaults={cash:300,damage:0,stop:'roma'}
const changed={cash:258,damage:.25,stop:'mgm'}
const row=(progress=changed,revision=12)=>({version:1,revision,ownerSeed:6601,...progress})

// Minimal serialized transactions. Keep a staged put separate from its
// commit so concurrent clients and aborts exercise the actual save code.
function memory(...initial){
  let exists=!!initial.length,raw=initial[0],created=exists,queue=Promise.resolve()
  const log={reads:0,puts:0,writes:0,opens:[],keys:[],staged:undefined,abort:false}
  const factory={open(name,version){
    log.opens.push([name,version])
    const request={}
    queueMicrotask(()=>{
      if(log.blocked){request.onblocked();return}
      if(log.error){request.error={name:log.error};request.onerror();return}
      request.result={
        createObjectStore(table){log.table=table},
        close(){},
        transaction(table,mode){
          log.table=table
          let staged,aborted=false
          const tx={
            abort(){aborted=true},
            objectStore(store){
              assert.equal(store,table)
              return {
                openCursor(key){
                  log.keys.push(key)
                  const cursor={}
                  queue=queue.then(async()=>{
                    log.reads++
                    cursor.result=exists?{value:structuredClone(raw)}:null
                    cursor.onsuccess()
                    if(staged&&log.staged)await log.staged()
                    if(aborted||log.abort){tx.onabort();return}
                    if(staged){raw=staged;exists=true;log.writes++}
                    tx.oncomplete()
                  })
                  return cursor
                },
                put(record,key){
                  assert.equal(mode,'readwrite')
                  log.keys.push(key);log.puts++
                  staged=structuredClone(record)
                  return {}
                }
              }
            }
          }
          return tx
        }
      }
      if(!created){created=true;request.onupgradeneeded({oldVersion:0})}
      request.onsuccess()
    })
    return request
  }}
  return {factory,log,get raw(){return raw},replace(value){raw=value;exists=true},remove(){exists=false}}
}

test('new street slot is read-only until loaded, clean reads never seed it or touch the wardrobe',async()=>{
  const db=memory(),s=new StreetSave(db.factory)
  assert.equal((await s.save(changed)).status,'unloaded')
  assert.equal(db.log.opens.length,0)
  const initial=await s.load()
  assert.deepEqual(initial,{status:'new',progress:defaults,revision:0})
  assert.ok(s.enabled&&!s.dirty)
  assert.equal((await s.save(defaults)).status,'unchanged')
  assert.equal(db.log.reads,1)
  assert.equal(db.log.puts,0)
  const result=await s.save(changed)
  assert.deepEqual(result,{status:'saved',progress:changed,revision:1})
  assert.deepEqual(db.raw,row(changed,1))
  assert.equal(db.log.table,'slots')
  assert.ok(db.log.keys.every(k=>k==='local'))
  assert.ok(db.log.opens.every(([name,v])=>name==='afterlight-street-progress'&&v===1))
  assert.equal(db.log.writes,1)
  const next=await new StreetSave(db.factory).load()
  assert.deepEqual(next,{status:'loaded',revision:1,progress:changed})
})

test('only finite owner damage, bounded whole cash and known guide IDs can be written',async()=>{
  const db=memory(row()),s=new StreetSave(db.factory)
  await s.load()
  for(const delta of [{cash:1.2},{cash:-1},{cash:1000001},{cash:NaN},{damage:-.01},{damage:1.001},
                     {damage:Infinity},{damage:null},{stop:'constructor'},{stop:'xian/../mgm'},{stop:42},
                     {x:4},{ownerSeed:6602},{revision:44},{version:1}]){
    assert.equal((await s.save({...defaults,...delta})).status,'invalid')
  }
  for(const invalid of [null,undefined,{},[],defaults.cash])assert.equal((await s.save(invalid)).status,'invalid')
  assert.equal(db.log.puts,0)
  assert.ok(s.enabled&&!s.dirty)
  for(const [i,w] of walks.entries()){
    const state={cash:i%2?0:1_000_000,damage:i%2,stop:w.id}
    assert.equal((await s.save(state)).status,'saved')
    assert.deepEqual(db.raw,row(state,13+i))
  }
})

test('unknown schema, corrupt values and another vehicle never get overwritten by defaults',async()=>{
  for(const raw of [null,undefined,0,[],{},'text',{...row(),version:0},{...row(),version:2},
                    {...row(),cash:-2},{...row(),damage:NaN},{...row(),stop:'1,2'},
                    {...row(),ownerSeed:6602},{...row(),extra:true},row(changed,0),row(changed,1.5)]){
    const db=memory(raw),s=new StreetSave(db.factory)
    const why=raw?.version===2?'future':'corrupt'
    const result=await s.load()
    assert.deepEqual(result,{status:why,progress:defaults,revision:0})
    assert.ok(!s.enabled)
    assert.equal((await s.save(defaults)).status,why)
    assert.equal(db.log.puts,0)
    assert.deepEqual(db.raw,raw)
  }
})

test('two simultaneous tabs can only advance one revision, including first creation',async()=>{
  for(const db of [memory(),memory(row())]){
    const a=new StreetSave(db.factory),b=new StreetSave(db.factory)
    const [first]=await Promise.all([a.load(),b.load()])
    const values=[{...changed,cash:135},{...changed,cash:200}]
    const results=await Promise.all([a.save(values[0]),b.save(values[1])])
    assert.deepEqual(results.map(r=>r.status).sort(),['conflict','saved'])
    const index=results.findIndex(r=>r.status==='saved'),loser=[a,b][1-index]
    assert.deepEqual(db.raw,row(values[index],first.revision+1))
    assert.ok(!loser.enabled&&loser.dirty)
    assert.equal((await loser.save(defaults)).status,'conflict')
    assert.equal((await loser.flush()).status,'conflict')
    assert.equal(db.log.puts,1)
  }
})

test('deletion, same-revision tampering and future or invalid replacements are protected again at write',async()=>{
  for(const [value,why] of [[undefined,'conflict'],[row(defaults),'conflict'],
                            [{...row(),version:9},'future'],[{...row(),damage:-1},'corrupt']]){
    const db=memory(row()),s=new StreetSave(db.factory)
    await s.load()
    if(value)db.replace(value)
    else db.remove()
    assert.equal((await s.save({...changed,cash:220})).status,why)
    assert.equal(db.log.puts,0)
    assert.equal(s.revision,12)
    assert.ok(!s.enabled&&s.dirty)
  }
})

test('bursts coalesce, snapshot caller input and flush a change arriving before the first commit',async()=>{
  const db=memory(),s=new StreetSave(db.factory),p={...changed}
  await s.load()
  let release,wake
  const gate=new Promise(resolve=>{release=resolve}),staged=new Promise(resolve=>{wake=resolve})
  db.log.staged=()=>{db.log.staged=undefined;wake();return gate}
  const pending=[s.save({...p,cash:2}),s.save({...p,cash:220}),s.save(p)]
  p.cash=0
  await staged
  assert.equal(s.revision,0)
  assert.ok(s.dirty)
  assert.equal(db.log.puts,1)
  assert.equal(db.log.writes,0)
  // Even a return to the originally loaded value must supersede a slow put.
  pending.push(s.save({...p,cash:1}),s.save(defaults),s.flush())
  release()
  const results=await Promise.all(pending)
  assert.ok(results.every(r=>r.status==='saved'&&r.revision===2))
  assert.equal(db.log.writes,2)
  assert.deepEqual(db.raw,row(defaults,2))
  assert.ok(!s.dirty)
  const after={...changed}
  const saved=s.save(after)
  after.cash=8
  await saved
  assert.deepEqual(db.raw,row(changed,3))
  await Promise.all([s.save(defaults),s.save(changed)])
  assert.equal(db.log.puts,3)
})

test('storage denied, blocked, higher database version or aborted transaction permanently disable this session',async()=>{
  for(const [config,status] of [[{blocked:true},'unavailable'],[{error:'VersionError'},'future'],[{error:'SecurityError'},'unavailable']]){
    const db=memory(row()),s=new StreetSave(db.factory)
    Object.assign(db.log,config)
    assert.equal((await s.load()).status,status)
    assert.equal((await s.save(defaults)).status,status)
    assert.equal(db.log.opens.length,1)
    assert.ok(!s.enabled)
  }
  const denied=new StreetSave({open(){throw Error('denied')}})
  assert.equal((await denied.load()).status,'unavailable')
  const db=memory(row()),s=new StreetSave(db.factory)
  await s.load()
  db.log.abort=true
  const result=await s.save(defaults)
  assert.equal(result.status,'unavailable')
  assert.equal(result.revision,12)
  assert.equal(db.log.puts,1)
  assert.equal(db.log.writes,0)
  assert.deepEqual(db.raw,row())
  db.log.abort=false
  assert.equal((await s.flush()).status,'unavailable')
  assert.equal(db.log.puts,1)
})

test('revisions cannot wrap and mutating a returned snapshot cannot change the next write base',async()=>{
  const db=memory(row()),s=new StreetSave(db.factory)
  const [a,b]=await Promise.all([s.load(),s.load()])
  assert.equal(db.log.reads,1)
  a.progress.cash=0
  b.revision=1
  assert.equal(s.revision,12)
  assert.deepEqual((await s.flush()).progress,changed)
  assert.equal((await s.save(defaults)).revision,13)
  const limit=memory(row(changed,Number.MAX_SAFE_INTEGER)),full=new StreetSave(limit.factory)
  await full.load()
  const result=await full.save(defaults)
  assert.equal(result.status,'unavailable')
  assert.equal(limit.log.puts,0)
  assert.equal(result.revision,Number.MAX_SAFE_INTEGER)
  assert.ok(!full.enabled)
})

test('an open operation completing after the timeout cannot create or write records',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  let closed=false,aborted=false
  const open={transaction:{abort(){aborted=true}},result:{
    close(){closed=true},
    transaction(){assert.fail('late read or write')},
    createObjectStore(){assert.fail('late creation')}
  }}
  const s=new StreetSave({open:()=>open})
  const loading=s.load()
  t.mock.timers.tick(3001)
  assert.equal((await loading).status,'unavailable')
  open.onupgradeneeded({oldVersion:0})
  open.onsuccess()
  assert.ok(closed&&aborted&&!s.enabled)
  assert.equal((await s.save(changed)).status,'unavailable')
})
