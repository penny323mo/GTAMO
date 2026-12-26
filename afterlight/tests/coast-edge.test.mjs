import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {createCoastDistrict} from '../src/roma/coast-district.ts'
import {shore} from '../src/roma/coast-survey.ts'

test('quay east of the causeway has a clear promenade and a sloping rock toe on the sea side',()=>{
 const scene=createCoastDistrict([])
 try{
  scene.update(new Vector3(-152,1.7,260),0,0)
  scene.updateMatrixWorld(true)
  const shoreMesh=scene.getObjectByName('coast:seawall')
  const q=new Raycaster(new Vector3(),new Vector3(0,-1,0))
  const hits=[]
  let wet=0,dry=0,total=0
  for(let i=3;i<7;i++){
    const [a,b]=shore[i],[c,d]=shore[i+1]
    for(let x=Math.max(a,-178);x<c;x+=.67){
      const z=b+(d-b)*(x-a)/(c-a)
      function height(offset){
        q.ray.origin.set(x,3,z+offset)
        return q.intersectObject(shoreMesh,true)[0]?.point.y??-2
      }
      for(const v of [-4,-3.2,-1.75,-.81]){
        const y=height(v)
        if(y>.036)hits.push([x,y,z+v])
      }
      if(height(1.5)>-.82)dry++
      const toe=height(3.57)
      if(toe<-.16&&toe>-1.62)wet++
      total++
    }
  }
  assert.equal(hits.length,0,'stones intruding on pavement '+JSON.stringify(hits.slice(0,2)))
  assert.ok(dry/total>.68&&wet/total>.39,JSON.stringify({dry,wet,total}))
 }finally{scene.dispose()}
})
