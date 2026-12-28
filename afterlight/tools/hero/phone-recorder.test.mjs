import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

// Evaluate only the bundled expression, with a minimal in-memory document.
function trial({missing=false}={}){
  const source=readFileSync(new URL('./phone-recorder.js',import.meta.url),'utf8')
  let ms=0,serial=0,frame=0,callback
  const queue=new Map(),listeners=new Map(),node={textContent:''}
  const elements={'#world':{},'#pad':{},'#touch .use':{},'#diagnostics':missing?null:node,'#pause':{open:false}}
  const win={
    addEventListener(k,f,opt){assert.ok(opt.passive&&opt.capture);listeners.set(k,f)},
    removeEventListener(k,f,opt){assert.ok(opt.capture);assert.equal(listeners.get(k),f);listeners.delete(k)}
  }
  const doc={...win,visibilityState:'visible',hasFocus:()=>true,body:{dataset:{ready:'yes'}},querySelector:k=>elements[k]}
  const context={window:win,document:doc,performance:{now:()=>ms},
    requestAnimationFrame:f=>{queue.set(++serial,f);return serial},
    cancelAnimationFrame:i=>queue.delete(i),
    MutationObserver:class{
      constructor(f){callback=f}
      observe(el,opt){assert.equal(el,node);assert.ok(opt.childList)}
      disconnect(){callback=null}
    }}
  const probe=runInNewContext(source,context)
  const draw=(at,fields={})=>{
    ms=at
    node.textContent=JSON.stringify({mode:'street',frame:++frame,drive:null,x:0,z:0,yaw:3.14,speed:0,camera:[1,2,3],
      safeCamera:true,streetPlay:{action:'board',near:'redacted-bay'},service:{id:'redacted-car'},account:'redacted-person',...fields})
    callback?.()
  }
  const raf=at=>{ms=at;const batch=[...queue.values()];queue.clear();for(const fn of batch)fn(-1000)}
  const emit=(at,k,event={})=>{ms=at;listeners.get(k)?.({type:k,...event})}
  const pointer=(at,k,which,id,dx=0,dy=0,trusted=true)=>emit(at,'pointer'+k,{pointerId:id,pointerType:'touch',isTrusted:trusted,
    clientX:100+dx,clientY:100+dy,target:{closest:s=>s===which?elements[which]:null}})
  const installed=()=>listeners.size+queue.size+Number(!!callback)
  return {draw,raf,pointer,emit,probe,doc,installed,elements,raw:value=>{node.textContent=value;callback?.()}}
}

test('wall time, distinct diagnostic draws and delayed frames are separate from RAF timestamps',()=>{
  const p=trial()
  p.draw(0);p.raf(2);p.raf(18);p.draw(20);p.draw(21,{frame:2});p.raf(120);p.draw(279,{frame:4})
  const result=p.probe.stop(),s=result.segments[0]
  assert.equal(result.physicalDevice,null)
  assert.equal(s.raf.n,2);assert.equal(s.raf.maxMs,102);assert.equal(s.raf.over100,1)
  assert.equal(s.draws.n,2);assert.equal(s.draws.maxMs,259);assert.equal(s.draws.over200,1)
  assert.equal(s.discontinuities,1)
  assert.equal(p.installed(),0)
  assert.deepEqual(p.probe.stop(),result)
})

test('two trusted fingers, angle wrap, car switch and first 3.5 s of settled camera',()=>{
  const p=trial()
  p.draw(0);p.pointer(1,'down','#pad',834518);p.pointer(3,'down','#world',382461)
  p.pointer(6,'move','#pad',834518,0,-11);p.pointer(9,'move','#world',382461,-18,0)
  p.draw(21,{speed:.15,x:.06,yaw:-3.14,camera:[1.3,2,3]})
  p.draw(32,{yaw:-2.95,camera:[1.3,2,3]})
  p.pointer(55,'down','#touch .use',52);p.pointer(57,'up','#touch .use',52)
  p.draw(90,{drive:'car',boarding:.4,camera:[1,9,3]})
  p.draw(200,{drive:'car'});p.draw(250,{drive:'car',camera:[1,2.6,3],safeCamera:false})
  for(let ms=300;ms<=3700;ms+=50)p.draw(ms,{drive:'car',camera:[1,2.6,3]})
  p.draw(3750,{drive:'car',camera:[1,8,3]})
  const report=p.probe.stop(),s=report.segments[0]
  assert.equal(s.walk.ms,15);assert.equal(s.orbit.ms,23);assert.equal(s.board.ms,35)
  assert.equal(s.still.durationMs,3500);assert.equal(s.still.samples,71)
  assert.equal(s.still.maxStepM,.6);assert.equal(s.still.upwardJumps,1);assert.equal(s.still.unsafe,1)
  assert.doesNotMatch(JSON.stringify(report),/redacted|834518|382461|camera|clientX|pointerId|account|https:/)
})

test('ignore synthetic input, cancelled pointers and unrelated use actions',()=>{
  const p=trial()
  p.draw(0,{streetPlay:{action:'pickup'}})
  p.pointer(1,'down','#pad',1,0,0,false);p.pointer(2,'move','#pad',1,0,-19)
  p.pointer(3,'down','#world',2);p.pointer(4,'move','#world',2,10);p.pointer(5,'cancel','#world',2)
  p.pointer(6,'down','#touch .use',3);p.draw(12,{x:1,speed:1,yaw:1,camera:[2,2,3]});p.draw(22,{drive:'car'})
  const s=p.probe.stop().segments[0]
  assert.equal(s.walk,null);assert.equal(s.orbit.ms,null);assert.equal(s.orbit.status,'cancelled')
  assert.equal(s.board,null);assert.equal(s.still,null)
})

test('blur, hidden and pause never attribute a gesture or a long gap across segments',()=>{
  const p=trial()
  p.draw(0);p.raf(1);p.pointer(3,'down','#touch .use',1);p.emit(4,'blur')
  p.draw(800,{drive:'car'});p.raf(1000);p.emit(1002,'focus');p.draw(1110,{drive:'car'});p.raf(1120)
  p.doc.visibilityState='hidden';p.emit(1122,'visibilitychange')
  p.emit(1190,'focus');p.draw(1410);p.doc.visibilityState='visible';p.emit(2110,'visibilitychange')
  p.draw(2410);p.raf(2411);p.elements['#pause'].open=true;p.raf(2412)
  p.elements['#pause'].open=false;p.draw(3110);p.raf(3111)
  const r=p.probe.stop()
  assert.equal(r.segments.length,4);assert.equal(r.segments[0].board.ms,null)
  for(const s of r.segments){assert.equal(s.draws.n,0);assert.equal(s.raf.n,0)}
  assert.deepEqual(Array.from(r.segments,s=>s.end),['blur','hidden','pause','manual'])
})

test('invalid diagnosis is counted, stale input unavailable, and pagehide uninstalls',()=>{
  const p=trial()
  p.draw(1);p.pointer(2,'down','#touch .use',77);p.raw('{broken');p.draw(15,{camera:[1]});p.draw(8123,{drive:'car'})
  p.emit(8124,'pagehide')
  const r=p.probe.stop()
  assert.equal(r.invalid,2);assert.equal(r.reason,'pagehide');assert.equal(p.installed(),0)
  assert.equal(r.segments[0].board.ms,null)
  assert.throws(()=>trial({missing:true}),/diagnostics/)
})

test('timeout, segment capacity and draw capacity all stop automatically without pending handlers',()=>{
  for(const which of ['time','segments','samples']){
    const p=trial()
    p.draw(1);p.raf(2)
    if(which==='time')p.raf(90011)
    if(which==='segments')for(let i=0;i<40;i++){p.emit(i*4+5,'blur');p.emit(i*4+6,'focus');p.draw(i*4+7)}
    if(which==='samples')for(let i=0;i<=12000;i++)p.raf(i+3)
    assert.equal(p.installed(),0)
    const result=p.probe.stop()
    assert.equal(result.reason,which)
    assert.ok(result.segments.length<=24)
  }
})

test('a long wait, discontinuity or resumed motion cannot become a stationary success',()=>{
  const p=trial()
  p.draw(0);p.pointer(1,'down','#touch .use',2);p.draw(5555,{drive:'car'})
  p.emit(6000,'blur');p.emit(6010,'focus');p.draw(6020)
  p.pointer(6021,'down','#touch .use',3);p.draw(6030,{drive:'car'});p.draw(6040,{drive:'car',speed:2})
  p.draw(9600,{drive:'car'})
  const [late,moved]=p.probe.stop().segments
  assert.equal(late.board.ms,null);assert.equal(late.still,null)
  assert.equal(moved.board.ms,9);assert.equal(moved.still.status,'interrupted')
  assert.equal(moved.still.samples,1);assert.equal(moved.still.maxStepM,null)
})

test('a stationary high precision difference survives export and stop cannot mutate retained readings',()=>{
  const p=trial()
  p.draw(0);p.pointer(1,'down','#touch .use',2);p.draw(12,{drive:'car'})
  p.draw(3610,{drive:'car',camera:[1,2.0019998,3]})
  const report=p.probe.stop()
  assert.equal(report.segments[0].still.maxStepM,.0019998)
  report.segments[0].still.maxStepM=99;report.segments[0].board.ms=99
  assert.equal(p.probe.stop().segments[0].still.maxStepM,.0019998)
  assert.equal(p.probe.stop().segments[0].board.ms,11)
})

test('actual section visibility and a hidden document split frames even without a new draw',()=>{
  const p=trial()
  p.draw(1);p.raf(2)
  p.elements['#pause'].hidden=false;p.raf(3)
  p.elements['#pause'].hidden=true;p.draw(301);p.raf(302)
  p.doc.hidden=true;p.emit(303,'visibilitychange');p.raf(304)
  p.doc.hidden=false;p.emit(305,'visibilitychange');p.draw(551);p.raf(552)
  const r=p.probe.stop()
  assert.deepEqual(Array.from(r.segments,s=>s.end),['pause','hidden','manual'])
  assert.ok(r.segments.every(s=>s.draws.n===0&&s.raf.n===0))
})
