import assert from 'node:assert/strict'
import {test} from 'node:test'
import {soften,sprayMaps,treeModel} from '../src/roma/furnish-trees.ts'

const coverage=m=>{const d=m.mask.image.data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>100)n++;return n/(d.length/4)}
/** Runs of leaf along the rows of the mask, as a share of one spray's width. */
const leaf=m=>{const {data,width,height}=m.mask.image;const runs=[];for(let j=0;j<height;j+=3){let r=0;for(let i=0;i<width;i++){if(data[(j*width+i)*4+3]>100)r++;else if(r){runs.push(r/(width/3));r=0}}}return runs.reduce((a,b)=>a+b,0)/runs.length}
test('the finished crowns carry smaller leaves without going bald or solid',()=>{
 const old=sprayMaps(),fine=sprayMaps(true);assert.ok(leaf(fine)<leaf(old)*.7,leaf(fine)+' '+leaf(old))
 const a=coverage(old),b=coverage(fine);assert.ok(b>a*.8&&b<a*1.25,a+' '+b)
})
test('softened crowns are lit from outside in: neighbouring cards agree and every normal is a unit',()=>{
 for(const v of [0,1,2]){
  const t=treeModel(v,false),parts=[t.inner,t.sprays,t.outer]
  const spread=()=>{const n=t.inner.getAttribute('normal');let s=0;for(let i=0;i+4<n.count;i+=4)s+=Math.abs(n.getX(i)*n.getX(i+4)+n.getY(i)*n.getY(i+4)+n.getZ(i)*n.getZ(i+4)-1);return s/(n.count/4)}
  const before=spread();soften(parts);assert.ok(spread()<before*.65,before+' '+spread())
  for(const g of parts){const n=g.getAttribute('normal');for(let i=0;i<n.count;i++)assert.ok(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-3)}
  for(const g of Object.values(t))g.dispose()
 }
})
