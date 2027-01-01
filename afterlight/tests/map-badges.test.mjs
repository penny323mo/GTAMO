import {test} from 'node:test'
import assert from 'node:assert/strict'
import {badge,titles} from '../src/ui/map-badges.ts'
test('every kind of place has a name and a badge of its own that stays small',()=>{
 const seen=new Set
 for(const kind of Object.keys(titles)){
  const log=[],at=(x,y)=>{assert.ok(Math.abs(x)<=6&&Math.abs(y)<=6);log.push([x,y])}
  const g={beginPath(){},closePath(){},fill(){log.push(this.fillStyle)},stroke(){},arc:(x,y,r)=>{at(r,r)},fillRect:(x,y,w,h)=>{at(x,y);at(x+w,y+h)},moveTo:at,lineTo:at,fillStyle:'',strokeStyle:'',lineWidth:0}
  badge(g,kind);assert.ok(titles[kind]);seen.add(JSON.stringify(log))
 }
 assert.equal(seen.size,4)
})
