// WebKit Features for Safari 27.1, viewport sizes in CSS pixels.
export const duo=[
 ['outer-upright',382,580,618],
 ['outer-wide',594,368,406],
 ['inner-upright',669,867,902],
 ['inner-wide',951,585,620],
 ['split',385,571,609],
].flatMap(([name,width,small,large])=>[small,large].map((height,i)=>({id:name+(i?'-large':''),width,height})))
