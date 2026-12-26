import {
 Color,DataTexture,DoubleSide,LinearFilter,LinearMipmapLinearFilter,
 MeshStandardMaterial,RepeatWrapping,SRGBColorSpace,
} from 'three'
import {clamp} from '../world/types.ts'

const day=new Color(0x69817b),nightBlue=new Color(0x162338)
const side=256,mask=side-1
type Field={normals:Uint8Array;water:Uint8Array}
let samples:Field|undefined
function waveField(){
 const waves=new Float32Array(side*side)
 const water=new Uint8Array(side*side*4),normals=new Uint8Array(water.length)
 // Whole harmonics preserve continuity through the texture seam. A
 // crosswind distorts the longer ripples without moving the map origin.
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const x=i*Math.PI*2/side,z=j*Math.PI*2/side,k=j*side+i
   const a=Math.sin(5*x-2*z)+.42*Math.sin(9*x+3*z)+.241*Math.sin(13*x-9*z)
   const b=Math.sin(4*z+2*x+a)+.32*Math.cos(11*z+7*x+.37*a)
   const c=Math.cos(9*z-2*x+2.1*a)+.46*Math.sin(16*z+7*x+2*b)
   const chop=Math.sin(22*z+3*x+2.6*a-2*c)+.532*Math.sin(37*z-4*x+4*b+.51*a)
   waves[k]=b+.74*c+.38*chop+.138*Math.cos(61*z+5*x+chop+3*a)
   const s=clamp(174+9*b+7*c+3*chop,123,219)
   water[k*4]=s+8;water[k*4+1]=s+2;water[k*4+2]=s-5;water[k*4+3]=255
 }
 for(let j=0;j<side;j++)for(let i=0;i<side;i++){
   const x=(waves[side*j+((i+1)&mask)]-waves[side*j+((i-1)&mask)])*.74
   const z=(waves[side*((j+1)&mask)+i]-waves[side*((j-1)&mask)+i])*.51
   const norm=1/Math.hypot(x,z,1),k=(j*side+i)*4
   normals[k]=127.5+127.5*x*norm;normals[k+1]=127.5+127.5*z*norm;normals[k+2]=127.5+127.5*norm;normals[k+3]=255
 }
 return {normals,water}
}
function texture(data:Uint8Array,frequency:number){
 const m=new DataTexture(data,side,side)
 m.magFilter=LinearFilter;m.minFilter=LinearMipmapLinearFilter
 m.generateMipmaps=true;m.anisotropy=4
 m.wrapS=m.wrapT=RepeatWrapping;m.repeat.set(frequency,frequency)
 m.needsUpdate=true
 return m
}
export function estuary(){
 const field=samples??=waveField()
 // One sea UV unit spans ten metres. The two spectra occupy different
 // directions, metres per repeat and time scales, breaking the old grid.
 const normalMap=texture(field.normals,.591),map=texture(field.water,.0961)
 normalMap.repeat.y=.787;normalMap.rotation=-.263
 map.repeat.y=.142;map.rotation=.582
 map.colorSpace=SRGBColorSpace
 const material=new MeshStandardMaterial({color:day,normalMap,map,
    roughness:.267,metalness:.17,envMapIntensity:.92,side:DoubleSide})
 material.name='外港 · wind and cross swell'
 return {material,update(time:number,night:number,wet:number){
   normalMap.offset.set((time*.019)%1,(time*.0301)%1)
   map.offset.set((time*.00327)%1,(-time*.00562)%1)
   material.color.copy(day).lerp(nightBlue,night)
   material.normalScale.set(.37+.27*wet,.44+.36*wet)
   material.roughness=.281-.056*wet
   material.envMapIntensity=.81-.22*night+.14*wet
 }}
}
