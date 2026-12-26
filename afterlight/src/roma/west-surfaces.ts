import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,SRGBColorSpace} from 'three'

/** Three tiny shared samplers. No facades, signs or photography are baked into them. */
export function westSurfaces(){
  const n=256
  const tex=(data:Uint8Array,srgb:boolean)=>{
    const result=new DataTexture(data,n,n)
    result.wrapS=result.wrapT=RepeatWrapping
    result.magFilter=LinearFilter;result.minFilter=LinearMipmapLinearFilter
    result.generateMipmaps=true;result.anisotropy=4
    if(srgb)result.colorSpace=SRGBColorSpace
    result.needsUpdate=true
    return result
  }
  const byte=(v:number)=>Math.round(Math.min(255,Math.max(0,v)))
  const hash=(i:number)=>{
    const a=Math.imul(i^0x4855fe55,0x379b6e9)
    return (Math.imul(a^(a>>>13),0x57f42f17)>>>0)/4294967296
  }
  const mineral=new Uint8Array(n*n*4),relief=mineral.slice(),glazing=mineral.slice()
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
    const tx=Math.floor(x/64),ty=Math.floor(y/32)
    const u=x/n*Math.PI*2,v=y/n*Math.PI*2
    const grain=hash(8193*y+x),cell=hash(791*tx+ty),fleck=hash(200993*Math.floor(x/3)+Math.floor(y/3))
    const edge=Math.min(x%64,y%32,64-x%64,32-y%32)
    const stain=Math.sin(3*u+Math.cos(v*4)+Math.cos(u*7+v*3))*.56+Math.cos(v-u*4)*.44
    const grit=grain<.095?33+62*fleck:0
    const value=209+cell*26+stain*12+grain*16+(fleck-.5)*30-grit-(edge<1?64:edge<2?9:0)
    mineral[k]=byte(value+3*cell);mineral[k+1]=byte(value);mineral[k+2]=byte(value-7*cell+4*stain)
    relief[k]=byte(146+15*fleck+23*grain-grit-(edge<1?104:edge<2?25:0))
    relief[k+1]=byte(161+31*cell+19*stain+39*grain+grit)
    // Small variations in the coating and rubber seals. Specular direction comes from the sky.
    const seal=Math.min(x%32,32-x%32)
    const temper=Math.sin(u*5+.29*Math.cos(7*v))*.53+Math.cos(3*u-v*2)*.47
    const dye=219+temper*19+16*hash(Math.floor(x/32)*571+88)+(seal===0?-77:seal===1?12:0)
    glazing[k]=byte(dye-11);glazing[k+1]=byte(dye-3);glazing[k+2]=byte(dye+8)
    mineral[k+3]=relief[k+3]=glazing[k+3]=255
  }
  const stone=tex(mineral,true),packed=tex(relief,false),glass=tex(glazing,true)
  return {stone,packed,glass,dispose(){stone.dispose();packed.dispose();glass.dispose()}}
}
export type WestSurfaces=ReturnType<typeof westSurfaces>
