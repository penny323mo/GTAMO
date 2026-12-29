import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {gameplayProfile} from '../src/gameplay-profile.ts'

const plain=new URLSearchParams()
test('an unadorned recovery visit uses the candidate, including restored sessions',()=>{
 const candidate=gameplayProfile(plain,true)
 assert.deepEqual(candidate,{figure:'natural',motion:'F',pace:'recorded',vehicle:'compliant'})
 assert.deepEqual(gameplayProfile(plain,false),{figure:'ink',motion:null,pace:null,vehicle:null})
 assert.deepEqual(gameplayProfile(new URLSearchParams('figure=casual&motion=E&pace=direct&vehicle=sprung'),true),
   {figure:'casual',motion:'E',pace:'direct',vehicle:'sprung'})
 assert.throws(()=>gameplayProfile(new URLSearchParams('figure=missing'),true))
})
test('compile-time defaults cannot silently activate on the public channel',()=>{
 const read=env=>{
   const cmd=spawnSync(process.execPath,['--input-type=module','-e',
     "import c from './vite.config.ts';console.log(c.define['import.meta.env.GTAMO_RECOVERY'])"],
     {env:{PATH:process.env.PATH,TMPDIR:process.env.TMPDIR,...env},encoding:'utf8'})
   assert.equal(cmd.status,0,cmd.stderr)
   return cmd.stdout.trim()
 }
 const preview={VERCEL:'1',VERCEL_ENV:'preview',VERCEL_TARGET_ENV:'preview'}
 assert.equal(read({}),'false')
 assert.equal(read({GTAMO_LOCAL_PREVIEW:'1'}),'true')
 assert.equal(read({CI:'true',GTAMO_LOCAL_PREVIEW:'1'}),'false')
 assert.equal(read(preview),'true')
 assert.equal(read({...preview,VERCEL_ENV:'production',GTAMO_LOCAL_PREVIEW:'1'}),'false')
 assert.equal(read({...preview,VERCEL_TARGET_ENV:'production'}),'false')
})
