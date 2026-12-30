import test from 'node:test'
import assert from 'node:assert/strict'
import {Physics} from '../src/sim/physics.ts'
import {Walker} from '../src/sim/walk.ts'
await Physics.init()
function jump({lift,crouch,run=false}){
 const world=new Physics(),w=new Walker(world,0,0);if(lift)w.lift=lift;if(crouch)w.crouch=crouch
 for(let i=0;run&&i<60;i++)w.step({forward:1,run:true},1/60)
 let left=-1,top=0,down=-1,bent=0
 for(let i=0;i<90;i++){w.step({jump:i===0,forward:run?1:0,run},1/60);bent=Math.max(bent,w.coil);if(w.y>.01&&left<0)left=i;top=Math.max(top,w.y);if(left>=0&&down<0&&w.y<=.001)down=i}
 world.dispose();return {left,top,bent,air:(down-left)/60}
}
test('a standing jump bends first and rises no higher than a fit person can',()=>{
 const was=jump({}),now=jump({lift:4.6,crouch:.1})
 assert.ok(was.left<=1&&was.bent===0&&was.top>.9,'the default is untouched')
 assert.ok(now.left>=5&&now.left<=8,String(now.left));assert.ok(now.bent>.6);assert.ok(now.top>.5&&now.top<.72,String(now.top));assert.ok(now.air<.65)
})
test('a jump at a run leaves at once',()=>{const r=jump({lift:4.6,crouch:.1,run:true});assert.ok(r.left<=1);assert.equal(r.bent,0)})
