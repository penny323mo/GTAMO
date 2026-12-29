import assert from 'node:assert/strict'
import test from 'node:test'
import {runs,replay} from '../tools/vehicle-lab/roma-route.mjs'
import {VehicleSupport} from '../src/sim/vehicle-support.ts'

const deg=180/Math.PI
function stats({rows,summary}){
 const k=rows.findIndex(r=>r.damage),hit=rows[k],prior=rows[k-1]
 const trail=rows.slice(k,k+31),d=a=>Math.hypot(a.x-hit.x,a.z-hit.z)
 const next=trail.slice(1)
 const fwd=a=>(a.x-hit.x)*Math.sin(hit.yaw)+(a.z-hit.z)*Math.cos(hit.yaw)
 const side=a=>(a.x-hit.x)*Math.cos(hit.yaw)-(a.z-hit.z)*Math.sin(hit.yaw)
 const mx=f=>Math.max(...trail.map(f)),mn=f=>Math.min(...trail.map(f))
 return {...summary,entry:prior.speed,hitSpeed:hit.speed,hitV:hit.v,hitYawRate:hit.r,
   first10:trail.slice(0,10).map(r=>[r.tick,+(r.speed).toFixed(4),+r.v.toFixed(4),+d(r).toFixed(4)]),
   peakYawDeg:mx(r=>Math.abs(r.yaw-hit.yaw))*deg,peakReverse:mn(r=>r.speed),
   back:-mn(fwd),cross:mx(r=>Math.abs(side(r))),track:mx(d),maxPostStep:Math.max(...next.map((r,i)=>Math.hypot(r.x-trail[i].x,r.z-trail[i].z))),
   moving:next.filter((r,i)=>Math.hypot(r.x-trail[i].x,r.z-trail[i].z)>.003).length,
   travel100ms:d(trail[6]),travel200ms:d(trail[12]),pitch:mx(r=>r.body.pitch)*deg,roll:mx(r=>Math.abs(r.body.roll))*deg,
   minWheels:mn(r=>r.wheels),minZ:mn(r=>r.z),maxZ:mx(r=>r.z)}
}
for(const scenario of runs)test('B1 '+scenario.name+' continues with real swept translation after the first impact, then can back out',async t=>{
 const control=await replay(scenario,'crush')
 const mode=process.env.LOAD23_RED?'crush':'compliant'
 const events=[]
 const support=VehicleSupport.prototype.apply
 VehicleSupport.prototype.apply=function(m,root){
   support.call(this,m,root)
   if(root.name==='curb.car.6601'&&m.damage&&events.length<30)events.push({...m.ride?.contact?.diagnostics})
 }
 let candidate
 try{candidate=await replay(scenario,mode)}finally{VehicleSupport.prototype.apply=support}
 const s=stats(candidate),base=stats(control),{rows}=candidate
 t.diagnostic(JSON.stringify({base,s,events}))
 assert.equal(rows.length,601)
 for(const key of ['x','z','speed','steer','r','v','damage','cmd','keys'])
   assert.deepEqual(rows.slice(0,300).map(r=>r[key]),control.rows.slice(0,300).map(r=>r[key]),key)
 assert.equal(s.impact,scenario.impactTick)
 assert.equal(rows[300].damage,1)
 assert.ok(s.moving>=8&&s.travel100ms>.045&&s.travel200ms>.12,'body must visibly travel after impact')
 assert.ok(scenario.corner?s.cross>.22&&s.peakYawDeg>1:s.back>.10)
 assert.ok(s.peakYawDeg<10&&s.maxPostStep<.14&&s.track<1.25)
 assert.ok(s.minStaticGap>=0&&s.minTrafficGap>=0&&s.minWheels>=2)
 assert.ok(s.stop-s.impact>=8&&s.stop-s.impact<40)
 assert.ok(s.retreat>3.3&&s.reverse<-.015&&s.recovered===0&&s.relaunch>.9)
 assert.ok(s.pitch>2&&s.pitch<4.1&&s.roll<4)
 assert.ok(rows.every(r=>r.samples===4&&r.wheels>=2))
 assert.ok(rows.flatMap(r=>r.body.patches).every(p=>Math.abs(p.gap)<.001&&p.extension>=-.05&&p.extension<=.13))
 assert.equal(rows.at(-1).damage,1)
 assert.ok(events.some(d=>d.phase==='loading')&&events.some(d=>d.phase==='return'))
 assert.equal(events.at(-1).phase,'free')
 assert.ok(events.every(d=>d.reserveJ>=0&&d.returnedJ<=.035*d.workJ+1e-6&&
   Math.abs(d.reserveJ+d.returnedJ+d.absorbedJ-d.workJ)<1e-6))
 assert.ok(events.at(-1).returnedJ>0)
 assert.ok(Math.abs(rows[300].x-control.rows[300].x)<1e-7&&Math.abs(rows[300].z-control.rows[300].z)<1e-7)
})
