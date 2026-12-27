// Optional real-time screen evidence. Playwright records the complete page
// lifetime, including the loading screen. No simulated clock or scene writes.
import {join} from 'node:path'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const run=promisify(execFile)
export function recording(dir,width=669,height=867){
  return process.env.RECORD==='1'?{recordVideo:{dir,size:{width:width+width%2,height:height+height%2}}}:{}
}
export async function closePage(p,dir,stem,events){
  const stream=p.video()
  await p.context().close()
  if(!stream)return
  const src=await stream.path(),dst=join(dir,stem+'.mp4')
  const ffprobe=async file=>{
    const {stdout}=await run('ffprobe',['-loglevel','error','-show_entries',
      'stream=width,height,codec_name,codec_type,r_frame_rate:format=duration','-of','json',file])
    return JSON.parse(stdout)
  }
  const original=await ffprobe(src)
  await run('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-n','-i',src,
    '-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-crf','16','-preset','veryfast','-movflags','+faststart',dst])
  const mp4=await ffprobe(dst)
  assert.equal(original.streams.length,1)
  assert.ok(Math.abs(+original.format.duration-Number(mp4.format.duration))<.095)
  const digest=async path=>createHash('sha256').update(await readFile(path)).digest('hex')
  events.recordings??={}
  events.recordings[stem]={original,mp4,uncut:true,sourceSha256:await digest(src),sha256:await digest(dst)}
}
