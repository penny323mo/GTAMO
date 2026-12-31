import test from 'node:test'
import assert from 'node:assert/strict'
import {swallows} from '../src/life/swallows.ts'
test('a vehicle is hidden only while the lens is in it, turned or not, and does not flicker at its skin',()=>{
 const car={x:10,y:0,z:5,yaw:Math.PI/2,kind:'car'},at=(x,y,z)=>({x,y,z})
 assert.ok(swallows(car,at(11.8,1.2,5),.2));assert.ok(!swallows(car,at(10,1.2,6.8),.2));assert.ok(!swallows(car,at(10,2.3,5),.2))
 const skin=at(10,1.2,5+.95+.3);assert.ok(!swallows(car,skin,.2));assert.ok(swallows(car,skin,.45),'stays hidden until clear')
 assert.ok(swallows({...car,kind:'bus'},at(10,2.8,5),.2))
})
