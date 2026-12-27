// Metres, in the same frame as the NAPE extract. The two endpoints are
// OSM way 417921689. Short stone landings overlap the bank coping.
export const westEnd=152.16,eastEnd=159.62,halfWalk=1.2
export const bridgeAxis=(x:number)=>73.61-(x-152.52)*.05/6.75
export function bridgeTop(x:number){
 const t=Math.max(0,Math.min(1,(x-westEnd)/(eastEnd-westEnd)))
 return .028+.056*Math.sin(t*Math.PI)**2
}
export const xianKerb=(z:number)=>141.25+.0042*z
export const tileEdge=(z:number)=>150.035+.00305*z
export const westRim=(z:number)=>z<0?152.31+.33*(z+3.8)/71.27:152.4+.33*(z-1.87)/86.31
export const eastRim=(z:number)=>z<0?158.56+.32*(z+3.8)/71.26:158.6+.31*(z-1.88)/75.27
export const firstRow=-25,lastRow=89
// The old transverse crossing and the marked zebra are separate openings.
export function tileHeight(x:number,z:number){
 const slope=Math.max(0,1-(x-xianKerb(z))/(tileEdge(z)-xianKerb(z)))
 const lower=Math.min(1,Math.max(0,(Math.abs(z-65.79)-1.8)/1.25))
 return .014+.048*slope*lower
}
export function xianDeck(x:number,z:number):number|undefined{
 if(!(x>=141.1&&x<=161.65&&z>=firstRow&&z<=lastRow))return
 if(x>=westEnd&&x<=eastEnd&&Math.abs(z-bridgeAxis(x))<=halfWalk)return bridgeTop(x)
 if(x>=152.22&&x<=158.7&&z>=-3.72&&z<=1.8)return .037
 if(x>=xianKerb(z)&&x<=tileEdge(z))return tileHeight(x,z)
 if(x>tileEdge(z)&&x<=westRim(z)&&z<88.18)return z<2.2?.014:.006
 if(x>=eastRim(z)&&x<=161.26&&z>=8.33&&z<=77.15)return .015
}
