import {test} from 'node:test'
import assert from 'node:assert/strict'
import {TrafficCar} from '../src/life/traffic.ts'
const car=turn=>Object.assign(Object.create(TrafficCar.prototype),{x:0,y:0,z:0,yaw:0,kind:'car',offset:10,shift:0,lane:{loop:false,metres:100,place(p){p.yaw=(p.offset-10)*turn;p.x=0;p.z=p.offset-10}}})
test('a turning car sees that its flank would come over somebody standing beside it',()=>{
 const beside={x:-1.35,z:-1.9,y:0}
 assert.ok(car(1).sweeps(beside,.3,[],1/60)||car(-1).sweeps(beside,.3,[],1/60))
 assert.ok(!car(0).sweeps(beside,.3,[],1/60),'straight on it passes by')
 assert.ok(!car(1).sweeps({x:-4,z:0,y:0},.3,[],1/60),'well clear')
 assert.ok(!car(1).sweeps({...beside,y:6},.3,[],1/60),'on a deck above')
 assert.ok(!car(0).sweeps({x:0,z:-2,y:0},.3,[],1/60),'it may drive off somebody already under it')
})
