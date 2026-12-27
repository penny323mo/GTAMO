// From the app root: node tools/hero/check-icon.mjs [sealed-dist] [source-public]
// Pixel checks on the sunset, skyline and road. No browser or physical device claimed.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync as read} from 'node:fs'
import {join} from 'node:path'
import {crc32,inflateSync} from 'node:zlib'

const [dist='dist',source='public']=process.argv.slice(2),sha=b=>createHash('sha256').update(b).digest('hex')
const version=read(join(dist,'version.json')),{build,game,files}=JSON.parse(version),hashes={}
assert.equal(game,'GTAmo')
assert.match(build,/^[0-9a-f]{20}$/)
function sealed(name,original=true){
  const data=read(join(dist,name))
  assert.equal(hashes[name]=sha(data),files[name],name+' seal')
  if(original)assert.equal(sha(read(join(source,name))),hashes[name],name+' source')
  return data
}
const head=sealed('index.html',false).toString().split('</head>')[0].replace(/<!--[\s\S]*?-->/g,'')
for(const link of ['rel="apple-touch-icon" sizes="180x180" href="./touch.png"','rel="icon" href="./mark.svg" type="image/svg+xml"','rel="manifest" href="./manifest.webmanifest"']){
  const rel=link.split(' ')[0]
  assert.deepEqual(head.match(/<link\b[^>]*>/gi).filter(t=>t.includes(rel)),['<link '+link+'>'])
}
assert.ok(head.includes('<meta name="apple-mobile-web-app-title" content="GTAmo">'))
const manifest=JSON.parse(sealed('manifest.webmanifest'))
assert.deepEqual([manifest.name,manifest.short_name,manifest.start_url,manifest.scope],[game,game,'./','./'])
assert.deepEqual(manifest.icons.map(i=>[i.src,i.sizes,i.type,i.purpose??'any']).sort(),[
  ['lantern-192.png','192x192','image/png','any'],['lantern-512.png','512x512','image/png','any'],
  ['lantern-mask.png','512x512','image/png','maskable']])
const svg=sealed('mark.svg').toString()
assert.match(svg,/^<svg [^>]*viewBox="0 0 512 512"[^>]*>\s*<title>GTAmo<\/title>/)
assert.ok(svg.includes('<path fill="#0b1020" d="M0 0h512v512H0z"/>')&&svg.includes('fill="url(#tail)"'))

// Only accept the generator's opaque RGB8, non-interlaced PNG encoding.
function decode(name,n){
  const b=sealed(name),chunks=[],stride=n*3
  assert.equal(b.toString('hex',0,8),'89504e470d0a1a0a')
  let i=8,type
  while(i<b.length){
    const size=b.readUInt32BE(i),end=i+8+size
    type=b.toString('ascii',i+4,i+8)
    assert.ok(end+4<=b.length&&type!=='tRNS',name+' chunk '+type)
    assert.equal(crc32(b.subarray(i+4,end)),b.readUInt32BE(end),name+' CRC')
    const data=b.subarray(i+8,end)
    if(i===8){
      assert.equal(type,'IHDR')
      assert.deepEqual([data.readUInt32BE(0),data.readUInt32BE(4),...data.subarray(8)],[n,n,8,2,0,0,0])
    }else if(type==='IDAT')chunks.push(data)
    else assert.ok(type==='IEND'&&size===0&&end+4===b.length,name+' unexpected '+type)
    i=end+4
  }
  assert.equal(type,'IEND')
  const len=(stride+1)*n,raw=inflateSync(Buffer.concat(chunks),{maxOutputLength:len}),rgb=Buffer.alloc(stride*n)
  assert.equal(raw.length,len)
  for(let y=0,j=0,p=0;y<n;y++){
    const f=raw[j++]
    assert.ok(f<=4)
    for(let x=0;x<stride;x++,p++){
      const a=x<3?0:rgb[p-3],b=y?rgb[p-stride]:0,c=y&&x>=3?rgb[p-stride-3]:0
      const da=Math.abs(b-c),db=Math.abs(a-c),dc=Math.abs(a+b-2*c)
      const paeth=da<=db&&da<=dc?a:db<=dc?b:c
      rgb[p]=raw[j++]+(f===0?0:f===1?a:f===2?b:f===3?(a+b)>>1:paeth)
    }
  }
  return rgb
}
// Foreground excludes the diffuse halo. Round the square at 22.5% and test
// the inscribed circle separately, plus the smaller 40% maskable safe radius.
const linear=Array.from({length:256},(_,i)=>i<=10?i/3294.6:((i/255+.055)/1.055)**2.4)
const warm=(rgb,p)=>rgb[p]>=150&&rgb[p]-rgb[p+2]>=65
const master=decode('lantern-512.png',512)
function measure(name,n,scale=1){
  const rgb=name==='lantern-512.png'?master:decode(name,n)
  const coord=k=>Math.floor(n*((k/512-.5)*scale+.5))
  function luminance(x,y){
    const p=3*(coord(y)*n+coord(x))
    return .2126*linear[rgb[p]]+.7152*linear[rgb[p+1]]+.0722*linear[rgb[p+2]]
  }
  const dark=Math.max(luminance(153,224),luminance(216,217),luminance(310,212),luminance(357,254))
  const sky=Math.min(luminance(190,211),luminance(330,200))
  const contrast=(light)=>(light+.05)/(dark+.05)
  const skyRatio=contrast(sky),roadRatio=contrast(luminance(190,444))
  let ink=0,roundLoss=0,circleLoss=0,intersection=0,union=0,maxRadius=0,sun=0,road=0
  for(let y=0,p=0;y<n;y++)for(let x=0;x<n;x++,p+=3){
    const dx=(x+.5)/n-.5,dy=(y+.5)/n-.5,u=Math.floor(512*(dx/scale+.5)),v=Math.floor(512*(dy/scale+.5))
    const ref=u>=0&&v>=0&&u<512&&v<512&&warm(master,3*(v*512+u)),hit=warm(rgb,p)
    if(hit||ref)union++
    if(!hit)continue
    if(ref)intersection++
    ink++
    if(v<220&&rgb[p+1]>=155)sun++
    if(v>=320&&rgb[p+1]<120)road++
    const r=Math.hypot(dx,dy)
    maxRadius=Math.max(maxRadius,r)
    if(r>.5)circleLoss++
    if(Math.hypot(Math.max(0,Math.abs(dx)-.275),Math.max(0,Math.abs(dy)-.275))>.225)roundLoss++
  }
  const area=(n*scale)**2,iou=intersection/union
  assert.ok(!roundLoss&&!circleLoss&&(scale===1||maxRadius<=.4),name+' unsafe crop')
  assert.ok(skyRatio>7&&roadRatio>4,name+' indistinct skyline or road')
  assert.ok(ink/area>.15&&ink/area<.42&&sun/area>.05&&road/area>.02,name+' sunset or road missing')
  assert.ok(iou>.94,name+' silhouette changed')
  return {name,n,rgb8:true,skyRatio:+skyRatio.toFixed(2),roadRatio:+roadRatio.toFixed(2),
    ink,sun,road,roundLoss,circleLoss,maxRadius:+maxRadius.toFixed(4),iou:+iou.toFixed(4)}
}
const icons=[measure('touch.png',180),measure('lantern-192.png',192),measure('lantern-512.png',512),measure('lantern-mask.png',512,.76)]
console.log(JSON.stringify({build,version:sha(version),hashes,icons,physicalDevice:false},null,2))
