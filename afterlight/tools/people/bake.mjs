/** Convert Microsoft Rocketbox avatars and clips (MIT) to the game's format.
 *   node tools/people/bake.mjs <source> <basisu> <chromium-helper.mjs>
   PEOPLE limits the run to some of the ids in cast.json; CLIPS_ONLY and
 *   NO_CLIPS leave out the figures or the walking clips.
 * <source>/av holds <Name>__<file>, <source>/an holds <kind>__<clip>.fbx. */
import {execFileSync} from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import {MeshoptSimplifier} from 'meshoptimizer'
import {pack} from './pack.mjs'
const [source,basisu,helper]=process.argv.slice(2).map(p=>path.resolve(p))
const {page}=await import(helper)
const out=path.resolve('public/assets'),work=path.join(source,'work');fs.mkdirSync(work,{recursive:true})
const cast=JSON.parse(fs.readFileSync(new URL('./cast.json',import.meta.url),'utf8')),names=process.env.PEOPLE?.split(',')??Object.keys(cast)
const {p}=await page(fs.readFileSync(new URL('./convert.js',import.meta.url),'utf8'))
await p.waitForFunction('window.ready',{timeout:20000})
const typed={f:Float32Array,b:Uint8Array,i:Int16Array,u:Uint16Array}
await MeshoptSimplifier.ready
if(!process.env.CLIPS_ONLY)await Promise.all([0,1,2].map(async lane=>{for(let n=lane;n<names.length;n+=3){
  const id=names[n],{body,...look}=cast[id]
  const r=await p.evaluate(a=>convert(...a),[body,look])
  const position=Float32Array.from(r.position),index=Uint32Array.from(r.index)
  // Shared vertices: only the submitted triangles change with distance.
  const far=(target,error)=>Uint16Array.from(MeshoptSimplifier.simplify(index,position,3,Math.floor(target/3)*3,error)[0])
  const mid=far(index.length*.38,.012),low=far(index.length*.13,.04)
  fs.writeFileSync(path.join(out,'person-'+id+'.bin'),pack({name:id,sex:/Female/.test(body)?'f':'m',bones:r.bones,height:r.height},{
    position,normal:Int8Array.from(r.normal),uv:Float32Array.from(r.uv),
    joint:Uint8Array.from(r.joint),weight:Uint8Array.from(r.weight),index:Uint16Array.from(index),mid,low}))
  for(const kind of ['color','normal']){
    const png=path.join(work,id+'-'+kind+'.png');fs.writeFileSync(png,Buffer.from(r[kind+'Map'],'base64'))
    const flags=kind==='color'?['-q','255','-comp_level','3']:['-normal_map','-mip_renorm','-uastc','-uastc_level','2','-uastc_rdo_l','1.2','-uastc_rdo_m']
    execFileSync(basisu,['-file',png,'-output_file',path.join(out,'person-'+id+'-'+kind+'.ktx2'),'-max_threads','2','-ktx2','-mipmap',...flags],{maxBuffer:1<<20})
  }
  const size=f=>(fs.statSync(path.join(out,'person-'+id+f)).size/1024|0)+'K'
  console.log(id,position.length/3+'v',index.length/3,mid.length/3,low.length/3,'tris',size('.bin'),size('-color.ktx2'),size('-normal.ktx2'))
}}))
if(process.env.NO_CLIPS)process.exit(0)
const loops=['walk_neutral','walk_neutral_01','walk_neutral_02','run_neutral','run_fast_01'],stills=['idle_neutral_01','idle_breathe_01','idle_look_around_01']
const once=['walk_start','walk_stop','run_start','run_stop','walk_to_run','run_to_walk']
const files=fs.readdirSync(source+'/an'),meta=[],data=[]
for(const sex of 'mf')for(const clip of [...loops,...stills,...once]){
  const file=files.find(f=>f.endsWith('__'+sex+'_'+clip+'.fbx'));if(!file)throw Error('Missing '+clip)
  const r=await p.evaluate(a=>clipOf(...a),[file,loops.includes(clip)?'loop':stills.includes(clip)?'still':'once'])
  meta.push({id:sex+'_'+clip,frames:r.frames,seconds:r.seconds,travel:r.travel,at:data.length});for(const v of r.data)data.push(v)
  console.log(sex,clip,r.frames,r.seconds.toFixed(2),'travel',r.travel.toFixed(2),r.note)
}
const m=await p.evaluate(()=>layout())
fs.writeFileSync(path.join(out,'people-motion.bin'),pack({...m,clips:meta},{data:Int16Array.from(data)}))
console.log('motion',fs.statSync(path.join(out,'people-motion.bin')).size/1024|0,'K');process.exit(0)
