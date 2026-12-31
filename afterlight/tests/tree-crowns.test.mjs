import test from 'node:test'
import assert from 'node:assert/strict'
import {foliageMap,streetTree} from '../src/city/street-trees.ts'
const hues=map=>{const d=map.image.data,out=[];for(let i=0;i<d.length;i+=4)if(d[i+3])out.push(d[i]/d[i+1]);out.sort((a,b)=>a-b);return out[Math.floor(out.length*.95)]-out[Math.floor(out.length*.05)]}
test('the finished game mixes old dark leaves with pale new ones on a finer sheet',()=>{
 const plain=foliageMap(),fine=foliageMap(true);assert.equal(plain.image.width,256);assert.equal(fine.image.width,512)
 assert.ok(hues(fine)>hues(plain)*1.5,hues(fine)+' '+hues(plain))
 const d=fine.image.data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i])n++;const cover=n/(512*512);assert.ok(cover>.4&&cover<.92,'cover '+cover)
})
test('a street tree has a round head, not a flat umbrella',()=>{
 for(const near of [true,false])for(const v of [0,1]){const g=streetTree(near,v).leaves;g.computeBoundingBox();const b=g.boundingBox;assert.ok(b.max.y-b.min.y>(b.max.x-b.min.x)*.6,'height '+(b.max.y-b.min.y)+' width '+(b.max.x-b.min.x))}
})
