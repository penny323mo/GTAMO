/** Lake View's own curtains, slab vents and scattered warm interiors.
 * Two small deterministic maps. No font, photograph, or network dependency. */
import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping,SRGBColorSpace} from 'three'
import {random} from './furnish-form.ts'

function texture(bytes:Uint8Array,w:number,h:number){
  const map=new DataTexture(bytes,w,h)
  map.wrapS=map.wrapT=RepeatWrapping
  map.colorSpace=SRGBColorSpace
  map.generateMipmaps=true
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter
  map.anisotropy=2
  map.needsUpdate=true
  return map
}
export function lakeViewGlass(){
  const w=1024,h=384,day=new Uint8Array(w*h*4),night=new Uint8Array(w*h*4)
  const next=random(346900296)
  // Each group of four panes shares a curtain, sill and room light. The
  // sill is below the physical fin. Keep vents unlit even above lit rooms.
  for(let row=0;row<8;row++)for(let bay=0;bay<8;bay++){
    const warm=next()>.77,blind=next(),shade=.77+next()*.35
    const side=next()>.5,vent=(bay+row*3)%5<3
    const open=next()<.3,shine=.51+.46*next()
    for(let n=0;n<4;n++){
      const px=bay*128+n*32
      const tint=shade*(.94+.12*next()),back=side?n:3-n
      const curtain=blind>.68||back<blind*2.8
      const fan=vent&&n===2
      for(let j=0;j<48;j++)for(let i=0;i<32;i++){
        const x=px+i,y=row*48+j,k=(x+y*w)*4
        const frame=i===0||j===47,flap=open&&n===1&&j<31
        const rib=curtain&&i%7<3?-.07:0
        const stripe=fan&&j<14&&j%3===1
        const ref=.94+.064*Math.sin(x*.018)+.084*Math.cos(x*.029+row*.17)
        const value=(curtain?1.14+rib:.95)*tint*ref*(flap?.68:1)
        let r=121*value,g=139*value,b=149*value
        if(j<14){
          const level=vent?(stripe?.76:.46):.87
          r=83*level;g=114*level;b=143*level
        }else if(j===14||j===15||j===45||frame||flap&&j===30){
          r=36;g=48;b=65
        }else if(i===1||j===16){
          r=138;g=160;b=172
        }
        if(frame){r*=.47;g*=.47;b*=.47}
        day[k]=r;day[k+1]=g;day[k+2]=b;day[k+3]=255
        const light=warm&&!frame&&j>15&&j<45?shine*(curtain?.64+rib:1)*(.5+.5*Math.sin((j-16)*.102)):0
        night[k]=light*255;night[k+1]=light*(side?197:224);night[k+2]=light*(side?127:191);night[k+3]=255
      }
    }
  }
  return {map:texture(day,w,h),emissiveMap:texture(night,w,h)}
}
