import {DoubleSide,MeshStandardMaterial,NoColorSpace} from 'three'
import {texture,rand} from './geometry.ts'

export function asphaltMaterial(){
  const noise=rand(30361)
  const map=texture(512,(c,n)=>{
    const image=c.createImageData(n,n)
    for(let i=0;i<image.data.length;i+=4){
      const a=65+Math.floor((noise()+noise()-1)*34)+(noise()<.01?27:0)
      image.data[i]=a;image.data[i+1]=a+4;image.data[i+2]=a+9;image.data[i+3]=255
    }
    c.putImageData(image,0,0)
    for(let i=0;i<90;i++){
      c.fillStyle='rgba(24,24,23,0.035)'
      c.beginPath();c.ellipse(noise()*n,noise()*n,noise()*45+10,noise()*18,noise()*.46,0,Math.PI*2);c.fill()
    }
  })
  const rough=texture(256,(c,n)=>{
    c.fillStyle='#eee'; c.fillRect(0,0,n,n)
    for(let i=0;i<34;i++){
      const x=n*noise(),z=n*noise(),r=8+noise()*45
      const g=c.createRadialGradient(x,z,0,x,z,r)
      g.addColorStop(0,'rgba(35,35,35,.9)');g.addColorStop(1,'rgba(35,35,35,0)')
      c.fillStyle=g;c.fillRect(x-r,z-r,2*r,2*r)
    }
  })
  rough.colorSpace=NoColorSpace
  return new MeshStandardMaterial({map,roughnessMap:rough,roughness:.81,bumpMap:map,bumpScale:.009,metalness:.025,side:DoubleSide})
}

export function pavementMaterial(){
  const roll=rand(1229)
  const map=texture(512,(c,n)=>{
    c.fillStyle='#615f5f';c.fillRect(0,0,n,n)
    const k=24
    for(let j=0;j<k;j++)for(let i=-1;i<k;i++){
      const dy=j-Math.sin(i*Math.PI/6)*2
      const stripe=((dy+24)%12)<2.2
      const a=(stripe?77:181)+Math.floor(roll()*28)
      const b=n/k
      c.fillStyle='rgb('+a+','+(a-4)+','+(a-9)+')'
      c.fillRect((i+(j%2)*.5)*b+1,j*b+.75,b-1.8,b-1.5)
    }
  })
  return new MeshStandardMaterial({map,bumpMap:map,bumpScale:.013,roughness:.86,side:DoubleSide})
}
