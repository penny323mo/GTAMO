import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {streetProfile} from '../src/gameplay-profile.ts'

test('the Pages release boots the street setup without a query or saved appearance change',()=>{
 const params=new URLSearchParams()
 const page=streetProfile(params,false,true)
 const rack={figure:'natural',motion:'N',pace:'recorded',vehicle:'rack',strike:'cmu',response:'brace',vault:'step'}
 assert.deepEqual(streetProfile(new URLSearchParams('vehicle=rack'),false,true),rack)
 assert.deepEqual(streetProfile(new URLSearchParams('vehicle=inertia'),false,true),{...rack,vehicle:'inertia'})
 assert.deepEqual(page,{...rack,vehicle:'touring'})
 assert.equal(params.size,0)
 assert.deepEqual(streetProfile(new URLSearchParams('figure=ink&motion=A&vehicle=prior&pace=direct&strike=prior&response=prior&vault=prior'),false,true),
  {figure:'ink',motion:'A',pace:'direct',vehicle:'prior',strike:'prior',response:'prior',vault:'prior'})
 assert.deepEqual(streetProfile(params,false,false),{figure:'ink',motion:null,pace:null,vehicle:null,strike:null,response:null,vault:null})
})

test('Pages uses its own explicit release flag and cannot be combined with a cloud or local recovery build',()=>{
 const read=vars=>{
  const p=spawnSync(process.execPath,['--input-type=module','-e',
   "import c from './vite.config.ts';console.log(c.define['import.meta.env.GTAMO_PAGES'])"],
   {encoding:'utf8',env:{PATH:process.env.PATH,TMPDIR:process.env.TMPDIR,...vars}})
  assert.equal(p.status,0,p.stderr)
  return p.stdout.trim()
 }
 assert.equal(read({}),'false')
 const flag={GTAMO_PAGES_RELEASE:'1'}
 assert.equal(read(flag),'true')
 for(const other of [{VERCEL:'1'},{VERCEL_ENV:'production'},{VERCEL_TARGET_ENV:'preview'},{GTAMO_LOCAL_PREVIEW:'1'}])
   assert.equal(read({...flag,...other}),'false')
})
