// Optional evidence encoding only. Preserve the cadence of the 120 Hz source at 60 fps.
import {readFile,stat} from 'node:fs/promises'
import {once} from 'node:events'
import {spawn,execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const key=process.argv[2]
assert.match(key||'',/^[a-z0-9-]+$/)
const dir='evidence/hero/'+key
const files=['walk','run'].flatMap(a=>Array.from({length:120},(_,j)=>dir+'/frames/'+a+'-'+(120+2*j)+'.png'))
for(const file of files)assert.ok((await stat(file)).isFile())
const url=dir+'/gait-60fps.mp4'
const proc=spawn('ffmpeg',['-loglevel','error','-n','-f','image2pipe','-framerate','60','-c:v','png','-i','pipe:0',
  '-an','-c:v','libx264','-threads','2','-preset','fast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',url],{stdio:['pipe','inherit','inherit']})
const exited=once(proc,'close')
for(const file of files)if(!proc.stdin.write(await readFile(file)))await once(proc.stdin,'drain')
proc.stdin.end()
const [exit]=await exited
assert.equal(exit,0)
const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=width,height,avg_frame_rate,duration,nb_frames','-of','json',url]))
assert.equal(probe.streams.length,1)
const stream=probe.streams[0]
assert.equal(stream.width,1200);assert.equal(stream.height,840)
assert.equal(stream.avg_frame_rate,'60/1');assert.equal(+stream.nb_frames,240);assert.equal(+stream.duration,4)
console.log(JSON.stringify(stream))
