import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Actor} from '../src/life/actor.ts'
import {Snatch,farGone} from '../src/life/snatch.ts'
import {Mission,stages} from '../src/life/mission.ts'

const far={x:0,y:0,z:-40,yaw:0,width:.5,length:.5,speed:0,driving:false}
function scene(room=()=>true){
 const friend=new Actor(1,3,{x:0,z:0,yaw:0},room),gang=[[-2,-3],[2,-4],[-4,1]].map(([x,z],i)=>new Actor(10+i,i,{x,z,yaw:0},room))
 const s=new Snatch(),all=[friend,...gang],begun=s.begin(gang,friend,far,room)
 const run=seconds=>{for(let i=0;i<seconds*60;i++){if(s.step())return i/60;for(const a of all)a.advance(1/60,i/60,far,[],all.filter(o=>o!==a),[])}}
 return {friend,gang,s,run,begun}
}
test('the nearest of the gang walks the friend off, together, and it takes long enough to stop him',()=>{
 const {friend,s,run,begun}=scene();assert.ok(begun);const who=s.who
 run(6);assert.ok(s.held);const start=Math.hypot(friend.x,friend.z);assert.ok(start>1&&start<9,String(start))
 assert.ok(Math.hypot(who.x-friend.x,who.z-friend.z)<2.2)
 const t=run(60);assert.ok(t>10&&t<45,String(t));assert.ok(Math.hypot(friend.x,friend.z)>farGone-3)
})
test('a blow makes him let go: he turns on the player, and the friend goes back to where they stood',()=>{
 const {friend,s,run}=scene(),who=s.who;run(8);s.release()
 assert.equal(who.errand,'hunt');assert.equal(friend.errand,'wait');run(25);assert.ok(Math.hypot(friend.x,friend.z)<1,friend.x+' '+friend.z)
 assert.equal(s.begin([who],friend,far,()=>true),false)
})
test('with no way out nobody is dragged into a wall',()=>{
 const {s,begun}=scene((x,y,z)=>Math.hypot(x,z)<6);assert.equal(begun,false);assert.equal(s.who,undefined)
})
test('losing the friend fails the stage, and only that one',()=>{
 const facts={x:0,z:0,driving:false,met:false,rivals:3,bag:false,stars:0,busted:false,beaten:false,taken:true}
 const m=new Mission();m.status='running';m.index=stages.findIndex(s=>s.id==='guard');m.step(.1,facts);assert.equal(m.failure,'taken')
 const n=new Mission();n.status='running';n.index=stages.findIndex(s=>s.id==='brawl');n.step(.1,facts);assert.equal(n.failure,undefined)
})
test('after a failure he is slower, so that the second try is easier than the first',()=>{
 const time=lost=>{const a=scene();a.s.lost=lost;return a.run(120)}
 const first=time(0),second=time(1),fifth=time(5);assert.ok(second>first*1.15,first+' '+second);assert.ok(fifth>second&&fifth<90,String(fifth))
})
