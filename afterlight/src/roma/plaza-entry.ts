import {DoubleSide,Mesh,MeshStandardMaterial} from 'three'
import type {Obstacle} from '../sim/physics.ts'
import {Form,type V} from './furnish-form.ts'
import {barrier} from './plaza-deck.ts'

const black=0x262a28,edge=0x3d4340,base=0x747873
const centre=-185.45,hinge=142.09

/** Gate leaves are open onto the pavement. A clear passage remains between
 * the leaves and between the hinge posts and the first blue balusters. */
export function entrance(glass:Form,colliders:Obstacle[]){
 const f=new Form()
 for(const side of [-1,1]){
   const x=centre+side*3.112
   const gauge=(d:number)=>x+side*d
   f.casting(x,hinge,[[-.03,.46,.46,.03],[.126,.457,.457,.027],[.193,.358,.36,.024]],base)
   f.block(x,.222,hinge,.367,.09,.367,edge)
   for(const i of [-.128,.128])for(const j of [-.128,.128]){
     f.block(x+i,1.29,hinge+j,.065,2.096,.065,black)
     f.block(x+i,1.904,hinge+j,.088,.071,.088,edge)
   }
   for(const y of [.304,.756,1.47,2.274])f.block(x,y,hinge,.306,.053,.305,black)
   f.block(x,2.33,hinge,.373,.08,.37,edge,.412,.412)
   f.column(x,hinge,[[2.369,.156],[2.424,.117],[2.469,.132]],black,10)
   glass.column(x,hinge,[[2.457,.118],[2.628,.137],[2.692,.113]],0xebe5d4,10)
   for(let i=0;i<6;i++){
     const a=i*Math.PI/3,u=Math.sin(a),v=Math.cos(a)
     f.pipe([x+u*.129,2.45,hinge+v*.129],[x+u*.133,2.695,hinge+v*.133],.012,.012,black,4,false)
   }
   f.column(x,hinge,[[2.689,.144],[2.722,.163],[2.791,.041],[2.849,.021]],edge,10)
   colliders.push({x,z:hinge,width:.382,depth:.382,height:2.85,yaw:0})
   const at=(t:number,h:number):V=>[gauge(-.143+.182*t),h,hinge+.229+2.21*t]
   const top=(t:number)=>1.98-.63*Math.sin(t*Math.PI*.5)+.043*t
   for(let i=0;i<=14;i++){
     const t=i/14,[a,,b]=at(t,0),h=top(t),r=i%7===0?.061:.028
     f.block(a,(h+.124)/2,b,r,h-.124,r,black)
     if(i<14){
       const q=(i+1)/14
       for(const dy of [0,-.119])f.pipe(at(t,h+dy),at(q,top(q)+dy),.027,.027,edge,5,false)
     }
     if(i%2===1)for(const y of [.288,h-.159]){
       f.block(a,y,b,.052,.072,.052,edge)
       f.block(a,y+.047,b,.067,.023,.067,0x60635a)
     }
   }
   for(const h of [.146,.255,.461])f.pipe(at(0,h),at(1,h),.023,.023,edge,6)
   for(const y of [.258,1.67])f.block(gauge(-.133),y,hinge+.17,.097,.117,.183,edge)
   colliders.push(barrier([gauge(-.143),hinge+.213],[gauge(.039),hinge+2.45],.09,.114,1.69))
   const outside=gauge(11.66)
   f.block(gauge(5.83),.089,hinge,11.66,.198,.36,base)
   f.block(gauge(5.83),.168,hinge,11.66,.079,.421,0xa09a8b)
   for(const h of [.282,.894,1.013])f.block(gauge(5.83),h,hinge,11.66,.039,.045,edge)
   for(let i=1;i<=77;i++){
     const a=gauge(i*.151)
     f.block(a,.633,hinge,.022,.861,.024,black)
     if(i%11===0){
       f.block(a,.656,hinge,.079,.91,.08,black)
       f.column(a,hinge,[[1.082,.068],[1.124,.068],[1.177,.031]],edge,6)
     }
   }
   colliders.push(barrier([x,hinge],[outside,hinge],.315,0,1.1))
   // Notices retain an ordinary metal back and plain ceramic faces. No fabricated opening hours.
   const px=gauge(1.248)
   f.block(px,.798,hinge+.126,.047,1.537,.064,edge)
   f.block(px,1.476,hinge+.162,.593,.676,.065,0x4a524a)
   f.block(px,1.476,hinge+.198,.527,.605,.017,0xdedfd3)
   f.block(px,1.686,hinge+.212,.392,.034,.016,0x3b6455)
   f.block(px,1.457,hinge+.214,.081,.344,.018,0x84988a)
   f.block(px,1.433,hinge+.215,.328,.046,.019,0x829685)
 }
 const mesh=new Mesh(f.geometry(),new MeshStandardMaterial({vertexColors:true,metalness:.351,roughness:.58,side:DoubleSide}))
 mesh.name='park · open gates';mesh.castShadow=mesh.receiveShadow=true
 return mesh
}
