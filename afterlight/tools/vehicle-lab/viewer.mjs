// Stand-alone replay. All run data is generated locally by run.mjs.
export function viewer(){
 return '<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
 '<title>GTAmo · 車輛動態測試場</title><style>'+style+'</style></head><body>'+
 '<header><h1><b>GTAmo</b>　車輛動態測試場</h1><small>固定 60 Hz　／　四車同步重播</small></header>'+
 '<nav><select id="event" aria-label="場景"></select><button id="toggle">播放</button><input type="range" id="seek" aria-label="重播時間" min="0" value="0"><output id="time"></output><button id="rate">1×</button></nav>'+
 '<main></main><footer>所有軌跡均來自模擬時序，白色小點標示每秒位置。角度、輪轉、速度與橫向加速度由每格取樣。未支援項目保留基線以供對照。<br>封閉路線及參數屬遊戲實驗，未作實車或 iPhone 真機驗收。</footer>'+
 '<script src="samples.js"></script><script>('+replay.toString()+')()</script></body></html>'
}

const style=`
*{box-sizing:border-box}body{margin:0;color:#e6edf4;background:#0a1119;font:14px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums;max-width:1540px;margin-inline:auto;padding:16px max(env(safe-area-inset-right),18px) max(env(safe-area-inset-bottom),14px) max(env(safe-area-inset-left),18px)}
header,nav,.line{display:flex;align-items:center;justify-content:space-between;gap:12px}h1{font-weight:600;font-size:18px;margin:0}h1 b{font-size:24px;letter-spacing:-1px;font-style:italic;color:#ffbd76}small,footer,.detail{font-size:12px;color:#a8b8ca}
nav{background:#101d2a;margin:12px 0;padding:11px;border-radius:10px;position:sticky;top:4px;z-index:1;flex-wrap:wrap}
button,select{font:inherit;font-weight:600;color:#ebf5ff;background:#213447;border:1px solid #365169;border-radius:8px;min-height:40px;padding:6px 13px;cursor:pointer}
button#toggle{background:#85e7cc;color:#10261e;min-width:70px;border-color:#85e7cc}input{flex:1;accent-color:#83e6c8;min-width:80px}output{min-width:110px;text-align:center}
main{display:grid;grid-template-columns:1fr 1fr;gap:12px}article{background:#101d2a;border:1px solid #253749;border-radius:12px;padding:12px;min-width:0}
h2{font-size:15px;font-weight:600;line-height:1.1;margin:0}.tag{font-weight:800;display:inline-block;padding:4px 7px;border-radius:4px;margin-right:8px;background:var(--t);color:#0f1620}
.flag{font-size:11px;color:#a8b8ca}.flag[data-warn=true]{color:#ffad84}canvas{display:block;width:100%;height:clamp(135px,23vh,340px);border-radius:6px;background:#0a1520;margin:9px 0}
.speed{font-weight:700;font-size:18px;color:var(--t)}.detail{margin-top:3px;line-height:1.7}footer{margin-top:16px;max-width:77ch}
@media(max-width:690px){body{padding-inline:10px}header small{display:none}h1{font-size:16px}main{grid-template-columns:1fr}nav{gap:7px}select{flex:1;max-width:100%}input{order:5;flex-basis:100%}button,select{padding:6px 9px}output{min-width:85px;font-size:12px}canvas{height:180px}.line{gap:4px}.detail{font-size:11px}}
`
function replay(){
 const $=s=>document.querySelector(s),{cases,series,rows,car}=globalThis.vehicleLab
 const select=$('#event'),seek=$('#seek'),button=$('#toggle'),rate=$('#rate'),time=$('#time')
 const names=['現有控制器','Rapier 射線車輪','四輪平面動態','手機混合動態'],colors=['#ffc274','#87c1ff','#e5a5ff','#79ebc3']
 const views=['A','B','C','D'].map((id,i)=>{
  const a=document.createElement('article')
  a.style.setProperty('--t',colors[i])
  a.innerHTML='<div class="line"><h2><span class="tag">'+id+'</span>'+names[i]+'</h2><span class="flag"></span></div><canvas></canvas><div class="line"><span class="speed"></span><span class="live"></span></div><div class="detail"></div>'
  $('main').append(a)
  return {id,el:a,canvas:a.querySelector('canvas'),color:colors[i]}
 })
 for(const c of cases){
  select.add(new Option(String(c.item).padStart(2,'0')+'　'+c.title+(c.kmh?' · '+c.kmh+' km/h':''),c.key))
 }
 let event,bounds,playing=false,start=0,scale=1,cursor=0,origin=0
 function load(){
  event=cases.find(e=>e.key===select.value)
  seek.max=event.ticks-1
  let xmin=0,xmax=0,zmin=0,zmax=0
  for(const v of views){
   v.data=series[event.key][v.id]
   const r=rows.find(r=>r.id===v.id&&r.key===event.key),s=r.stats
   const flag=v.el.querySelector('.flag')
   flag.textContent=r.status==='unsupported'?'基線未支援':r.status==='miss'?r.missed.join(' '):'已量度'
   flag.dataset.warn=r.status!=='measured'
   const fields=[['到 50',s.to50S,'s'],['煞距',s.stopM,'m'],['轉彎半徑',s.turnRadiusM,'m'],['倒車退出',event.name==='wall'?s.awayM:null,'m'],['出彎誤差',s.headingErrorDeg,'°'],['輪胎滑移峰值',s.peakSlipDeg,'°'],['側傾峰值',s.peakRollDeg,'°'],['衝量',s.peakImpactNs,'N·s'],['入位餘量',s.slotMarginM,'m']]
   v.el.querySelector('.detail').textContent=fields.filter(f=>f[1]!=null).map(([n,x,u])=>n+' '+x.toFixed(2)+' '+u).join('　')
   for(const [,x,z] of v.data){xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);zmin=Math.min(zmin,z);zmax=Math.max(zmax,z)}
  }
  bounds={x:(xmin+xmax)/2,z:(zmin+zmax)/2,w:xmax-xmin+8,h:zmax-zmin+8}
  set(Math.floor(event.ticks*.48));pause()
 }
 function draw(v){
  const p=v.data[cursor],c=v.canvas,ctx=c.getContext('2d'),w=c.clientWidth,h=c.clientHeight,d=Math.min(2,devicePixelRatio)
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}
  ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
  // The road travels left-to-right. Use a common metric scale in all four panes.
  const sx=Math.min((w-16)/bounds.h,(h-12)/bounds.w)
  const X=z=>w/2+(z-bounds.z)*sx,Y=x=>h/2-(x-bounds.x)*sx
  ctx.strokeStyle='#1c2a36';ctx.lineWidth=1;ctx.beginPath()
  const step=sx<5?10:5
  for(let i=-150;i<=180;i+=step){ctx.moveTo(X(i),0);ctx.lineTo(X(i),h);ctx.moveTo(0,Y(i));ctx.lineTo(w,Y(i))}
  ctx.stroke()
  const box=(b,color,fill=true)=>{
   ctx.save();ctx.translate(X(b.z),Y(b.x??0));ctx.rotate(-(b.yaw??0));ctx.strokeStyle=ctx.fillStyle=color
   const a=(b.length??b.depth??1)*sx,f=(b.width??120)*sx
   if(fill)ctx.fillRect(-a/2,-f/2,a,f);else ctx.strokeRect(-a/2,-f/2,a,f)
   ctx.restore()
  }
  if(event.wall)box(event.wall,'#b36958')
  if(event.peer)box({...event.peer,width:car.width,length:car.length},'#976d68',false)
  if(event.slot)box(event.slot,'#b3ddaf',false)
  if(event.lane)for(const x of event.lane)box({x,z:0,width:.1,length:80},'#d7a370')
  if(event.hill)for(const [a,b] of [[5,25],[30,50],[55,55.6]])box({z:(a+b)/2,width:80,length:b-a},'#39506a44')
  ctx.beginPath();ctx.moveTo(X(0),Y(0))
  for(const [,x,z] of v.data)ctx.lineTo(X(z),Y(x))
  ctx.strokeStyle='#354959';ctx.lineWidth=2;ctx.stroke()
  ctx.beginPath();ctx.moveTo(X(0),Y(0))
  for(let i=0;i<=cursor;i++){const [,x,z]=v.data[i];ctx.lineTo(X(z),Y(x))}
  ctx.strokeStyle=v.color;ctx.lineWidth=2.4;ctx.stroke()
  for(let i=59;i<v.data.length;i+=60){const [,x,z]=v.data[i];ctx.beginPath();ctx.fillStyle='#d4deeb';ctx.arc(X(z),Y(x),1.6,0,Math.PI*2);ctx.fill()}
  const [,x,z,speed,yaw,steer,spin,,roll,,,ay,r]=p
  ctx.save();ctx.translate(X(z),Y(x));ctx.rotate(-yaw*Math.PI/180)
  ctx.scale(sx,sx)
  ctx.fillStyle=v.color;ctx.fillRect(-car.length/2,-car.width/2,car.length,car.width)
  ctx.fillStyle='#234055';ctx.fillRect(-1.38,-.72,2.48,1.44)
  ctx.fillStyle='#b9d0da';ctx.fillRect(-.8,-.69,1.38,1.38)
  ctx.fillStyle='#fffbea';ctx.fillRect(1.94,-.8,.18,.39);ctx.fillRect(1.94,.41,.18,.39)
  for(const f of [car.front,car.rear])for(const l of [-car.halfTrack,car.halfTrack]){
   ctx.save();ctx.translate(f,l);if(f>0)ctx.rotate(-steer*Math.PI/180)
   ctx.fillStyle='#04080d';ctx.fillRect(-.35,-.15,.7,.30)
   ctx.fillStyle='#fff';ctx.fillRect(Math.sin(spin)*.23,-.12,.075,.24);ctx.restore()
  }
  ctx.restore()
  ctx.fillStyle='#9bb1c4';ctx.font='11px system-ui';ctx.textAlign='left'
  ctx.fillText('方向盤 '+p[7].toFixed(1)+'°　車輪 '+(spin/(2*Math.PI)).toFixed(1)+' 圈',9,16)
  ctx.textAlign='right';ctx.fillStyle=p[17]?'#ff9168':v.color
  ctx.fillText(p[17]?'接觸':p[16]?'手煞':p[15]?'煞車':p[13]<0?'倒車':p[13]>0?'油門 '+(p[13]*100).toFixed(0)+'%':'滑行',w-9,16)
  v.el.querySelector('.speed').textContent=speed.toFixed(1)+' km/h'
  v.el.querySelector('.live').textContent='偏航 '+r.toFixed(1)+'°/s　側向 '+ay.toFixed(1)+' m/s²'
 }
 function set(n){
  cursor=Math.max(0,Math.min(event.ticks-1,n))
  seek.value=cursor
  time.textContent=((cursor+1)/60).toFixed(2)+' / '+(event.ticks/60).toFixed(1)+' s'
  views.forEach(draw)
 }
 function pause(){playing=false;button.textContent='播放'}
 function tick(now){
  if(!playing)return
  set(origin+Math.floor((now-start)*.06*scale))
  if(cursor>=event.ticks-1)pause();else requestAnimationFrame(tick)
 }
 function play(){origin=cursor>=event.ticks-1?0:cursor;start=performance.now();playing=true;button.textContent='暫停';requestAnimationFrame(tick)}
 button.onclick=()=>playing?pause():play()
 rate.onclick=()=>{scale=scale===1?.25:1;rate.textContent=scale+'×';start=performance.now();origin=cursor}
 seek.oninput=()=>{pause();set(+seek.value)}
 select.onchange=load
 window.addEventListener('resize',()=>set(cursor))
 select.value='slalom-50';load()
}
