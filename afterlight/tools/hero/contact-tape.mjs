import assert from 'node:assert/strict'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {join} from 'node:path'

const digest=b=>createHash('sha256').update(b).digest('hex')

export function timeline({frames,shots,punches}){
 assert.equal(frames.length,shots.length)
 assert.equal(punches.length,5)
 assert.equal(new Set(punches.map(p=>p.id)).size,1)
 const result=frames.map((f,i)=>{
  const {frame,age,ms,width,height}=shots[i]
  assert.equal(frame,frames[0].frame+i);assert.equal(frame,f.frame)
  assert.equal(age,f.age);assert.ok(Number.isFinite(ms)&&Number.isFinite(age))
  assert.ok(width>0&&height>0&&width===shots[0].width&&height===shots[0].height)
  return {frame,age,ms:Math.round(ms-shots[0].ms)}
 })
 for(let i=1;i<result.length;i++){
  assert.ok(result[i].ms>result[i-1].ms&&result[i].age>=result[i-1].age)
 }
 for(const [i,p] of punches.entries()){
  const index=p.frame-result[0].frame
  const f=frames[index],s=f.streetPlay
  assert.equal(p.chain,i+1)
  assert.equal(s.pose,'strike');assert.equal(s.stage,'active')
  assert.equal(s.impact.kind,'strike')
  assert.equal(s.impact.id,p.id);assert.equal(s.impact.chain,p.chain)
  assert.ok(Number.isFinite(p.gap)&&p.gap>=0&&p.gap<.06)
  assert.equal(f.contact.surface.gap,p.gap)
  if(i)assert.ok(p.frame>punches[i-1].frame)
  result[index].chain=p.chain;result[index].gap=p.gap
 }
 assert.ok(frames.some(f=>f.frame>punches.at(-1).frame&&f.streetPlay.other?.pose==='down'))
 return result
}

export function verifyTiming(rows,seconds){
 assert.equal(seconds.length,rows.length)
 for(const [i,row] of rows.entries())assert.ok(Math.abs(seconds[i]*1000-row.ms)<.001)
}

// Copy the rendered canvas during the diagnostic mutation callback, before
// presentation clears its drawing buffer. Never mutate the source.
export function startTape(){
 const el=document.querySelector('#diagnostics'),source=document.querySelector('#world')
 const dst=document.createElement('canvas'),ctx=dst.getContext('2d',{alpha:false})
 const shots=[],images=[]
 let error
 const capture=()=>{
  if(!el.textContent||error)return
  try{
   const t=JSON.parse(el.textContent)
   if(!t.streetPlay||shots.at(-1)?.frame===t.frame)return
   if(shots.length>=640)throw Error('capture exceeded the combo interval')
   const {width,height}=source
   if(!shots.length){dst.width=width;dst.height=height}
   shots.push({age:t.age,frame:t.frame,width,height,ms:performance.now()})
   ctx.drawImage(source,0,0)
   images.push(new Promise(resolve=>dst.toBlob(resolve,'image/jpeg',.97)))
  }catch(e){error=String(e)}
 }
 const observer=new MutationObserver(capture)
 observer.observe(el,{childList:true})
 return {
  stop(){
   observer.disconnect()
   if(error)throw Error(error)
   return shots
  },
  async read(start){
   return Promise.all(images.slice(start,start+6).map(async b=>{
    const blob=await b
    if(!blob||blob.type!=='image/jpeg')throw Error('missing canvas bytes')
    return new Promise((resolve,reject)=>{
     const file=new FileReader()
     file.onload=()=>resolve(file.result.split(',')[1]);file.onerror=reject
     file.readAsDataURL(blob)
    })
   }))
  }
 }
}

export async function archiveTape(handle,shots,frames,report,out){
 const rows=timeline({shots,frames,punches:report.punches})
 const folder=join(out,'canvas')
 await mkdir(folder)
 const list=['ffconcat version 1.0']
 for(let i=0;i<rows.length;i+=6){
  const photos=await handle.evaluate((t,n)=>t.read(n),i)
  assert.equal(photos.length,Math.min(6,rows.length-i))
  for(const [offset,b64] of photos.entries()){
   const index=i+offset,row=rows[index],next=rows[index+1],buf=Buffer.from(b64,'base64')
   assert.ok(buf.byteLength>12000&&buf.readUInt16BE(0)===0xffd8,'empty or invalid scene')
   row.sha256=digest(buf)
   const name=String(row.frame).padStart(5,'0')+'.jpg'
   await writeFile(join(folder,name),buf,{flag:'wx'})
   list.push('file '+name,'option framerate 1000')
   if(next)list.push('duration '+((next.ms-row.ms)/1000).toFixed(3))
  }
 }
 await handle.dispose()
 await writeFile(join(folder,'draws.ffconcat'),list.join('\n')+'\n',{flag:'wx'})
 return {rows,width:shots[0].width,height:shots[0].height}
}

export async function encodeTape(scene,report,out){
 const {rows,width,height}=scene
 const file=join(out,'scene.mp4'),list=join(out,'canvas','draws.ffconcat')
 // Use the timestamp of each source draw, including slow draws. Only pad
 // odd dimensions for H.264. Do not interpolate or force a frame rate.
 execFileSync('ffmpeg',['-hide_banner','-nostdin','-loglevel','error','-n','-f','concat','-safe','0','-i',list,
   '-threads','2','-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2','-fps_mode','passthrough','-enc_time_base','1:1000',
   '-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-crf','14','-movflags','+faststart','-video_track_timescale','1000',file])
 const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_frames',
   '-show_entries','frame=pts_time,width,height','-of','json',file]))
 verifyTiming(rows,probe.frames.map(f=>Number(f.pts_time)))
 assert.ok(probe.frames.every(f=>f.width===width+width%2&&f.height===height+height%2))
 const contacts=rows.filter(q=>q.chain)
 assert.equal(new Set(contacts.map(q=>q.sha256)).size,5)
 const meta={description:'Every world canvas draw, without the HTML overlay. Instrumented capture, not a performance test.',
   build:report.build,manifest:report.manifest,engine:report.engine,physicalDevice:false,
   script:digest(await readFile(new URL(import.meta.url))),trace:report.trace,
   fullPage:report.recordings.journey.sha256,mp4:digest(await readFile(file)),width,height,draws:rows}
 const text=JSON.stringify(meta,null,2)+'\n'
 await writeFile(join(out,'scene.json'),text,{flag:'wx'})
 report.scene={file:'scene.mp4',mp4:meta.mp4,ledger:digest(text),width,height,decoded:rows.length,contacts}
 console.log('CANVAS_INTERVAL',report.engine,width,height,rows.length,rows.at(-1).ms,contacts.map(q=>q.frame))
}
