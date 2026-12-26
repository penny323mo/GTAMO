import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CityIndex} from '../src/world/index.ts'
import {gradedRoads} from '../src/world/street.ts'
import {Traffic} from '../src/life/traffic.ts'
import {Walker} from '../src/sim/walk.ts'
import {Physics} from '../src/sim/physics.ts'
import {createEncounters} from '../src/life/encounters.ts'

await Physics.init()
const city=JSON.parse(gunzipSync(readFileSync(new URL('../public/macao.json.gz',import.meta.url))))
const dt=1/60
test('a real NAPE walking route can yield to dialogue then resume from the same point with no movement injected by encounters',t=>{
 const district=new CityIndex(city).select(48,0,220)
 const focus={x:24,z:-10.56}
 const traffic=new Traffic(district,[],gradedRoads(city.roads),[],focus)
 const physics=new Physics();t.after(()=>physics.dispose())
 const local=traffic.people.filter(p=>p.plan.kind==='walk'&&p.x>8&&p.x<123&&Math.abs(p.z)<14)
 assert.ok(local.length>=2)
 const [n,other]=local
 const player=new Walker(physics,n.x-1.12,n.z),game=createEncounters({physics})
 const origin={x:n.x,z:n.z,yaw:n.yaw},pos={x:other.x,z:other.z}
 assert.equal(game.nearest(player,traffic.people),n)
 game.step(dt,player,traffic.people,{talk:true})
 // The host gates only Resident.advance, keeping held residents visible in the roster.
 const walk=(who,time)=>{
   if(!game.holds(who.id))who.advance(dt,time,{...player,driving:false},traffic.cars,traffic.people,[])
 }
 for(let i=1;i<=90;i++){
   walk(n,i*dt);walk(other,i*dt);game.step(dt,player,traffic.people)
 }
 assert.equal(game.npcPose(n.id).action,'talk')
 assert.deepEqual({x:n.x,z:n.z,yaw:n.yaw},origin)
 assert.ok(Math.hypot(pos.x-other.x,pos.z-other.z)>.15)
 player.place(n.x-6,n.z)
 game.step(dt,player,traffic.people)
 assert.equal(game.holds(n.id),false)
 walk(n,91*dt)
 const d=Math.hypot(n.x-origin.x,n.z-origin.z)
 assert.ok(d>0&&d<.04,'one route step, no snapping or catch-up')
 assert.equal(game.hud.dialogue,'')
 assert.equal(game.hud.hostiles,0)
})
