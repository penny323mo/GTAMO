import test from 'node:test'
import assert from 'node:assert/strict'
import {doorways,porches} from '../src/city/porches.ts'
const wall=(width,seed,o)=>({width,seed,street:true,y:0,top:18,...o})
test('a house on the street has a door every score of metres, and a narrow back has none',()=>{
 assert.equal(doorways(wall(12,3),4).length,1);assert.ok(doorways(wall(62,3),18).length>=2)
 assert.equal(doorways(wall(6,3,{street:false}),2).length,0);assert.equal(doorways(wall(12,3,{street:false}),4).length,1);assert.equal(doorways(wall(3,3),1).length,0);assert.equal(doorways(wall(12,3,{y:8}),4).length,0)
})
test('doors keep to the wall and leave the pavement clear',()=>{
 for(let seed=1;seed<80;seed++)for(const [w,c] of [[5,1],[9,3],[24,7],[48,14]]){
  const count=d=>{let n=0;porches(wall(w,seed),c,{box(x,y,z,W,h,D){n++;assert.ok(Math.abs(x)+W/2<=w/2+.12,[w,x,W].join());assert.ok(z+D/2<.75&&y-h/2>-.01&&y+h/2<3.2,[y,z,h,D].join())}},d);return n}
  const a=count(0),b=count(1),far=count(2);assert.ok(a>b&&b>far&&far>=1&&a<190)
 }
})
