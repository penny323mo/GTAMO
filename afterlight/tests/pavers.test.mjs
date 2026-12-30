import {test} from 'node:test'
import assert from 'node:assert/strict'
import {greyPavers} from '../src/roma/paving.ts'

test('city pavers are lighter than the road, bonded, and tile without a seam',()=>{
 const {color,normal,arm}=greyPavers(),{data,width:n}=color.image,at=(x,y)=>data[4*(((y%n+n)%n)*n+(x%n+n)%n)+1]
 let sum=0;for(let i=1;i<data.length;i+=4)sum+=data[i]
 const mean=sum/(n*n);assert.ok(mean>105&&mean<150,'mean '+mean)
 // Joints: half a unit apart in neighbouring courses, and present on both edges.
 const unit=n/8,column=(x,row)=>{let s=0;for(let y=12;y<unit-12;y++)s+=at(x,row*unit+y);return s/(unit-24)}
 for(let row=0;row<8;row++){
  const shift=row&1?unit/2:0
  for(let c=0;c<8;c++)assert.ok(column(c*unit+shift,row)<column(c*unit+shift+unit/2,row)-18)
 }
 for(const t of [color,normal,arm])assert.ok(t.userData.sharedSurface,'kept when a district is released')
 let step=0,inner=0;for(let x=0;x<n;x++){step+=Math.abs(at(x,0)-at(x,-1));inner+=Math.abs(at(x,unit)-at(x,unit-1))}
 assert.ok(step<inner*1.6,'visible seam')
})
