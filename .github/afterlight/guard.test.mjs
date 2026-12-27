import assert from 'node:assert/strict'
import {test} from 'node:test'
import {resolveRequest} from './guard.mjs'

const sha='a'.repeat(40),head='b'.repeat(40)
const repo={full_name:'penny323mo/GTAMO',id:1512046549,private:true,default_branch:'main'}
const dispatch={event:'workflow_dispatch',repo:repo.full_name,id:String(repo.id),private:'true',
  branch:'main',ref:'refs/heads/main',sha,kind:'ci',quota:'true',expected:sha,pr:''}
const request={...dispatch,expected:head,pr:'7'}
const metadata={number:7,state:'open',base:{repo,ref:'main'},head:{repo,sha:head}}
function mock({origin=repo,pull=metadata,tip=sha,requests=[]}={}){
  return async path=>{
    requests.push(path)
    if(path==='')return origin
    if(path==='/pulls/7')return pull
    if(path==='/branches/main')return {commit:{sha:tip}}
    throw Error('Unexpected request '+path)
  }
}
test('pins the reviewed default commit or the exact same-repository PR head',async()=>{
  const requests=[]
  assert.equal(await resolveRequest(dispatch,mock({requests})),sha)
  assert.deepEqual(requests,['','/branches/main'])
  requests.length=0
  assert.equal(await resolveRequest(request,mock({requests})),head)
  assert.deepEqual(requests,['','/branches/main','/pulls/7'])
})
test('rejects fork, renamed or missing fork, closed PR, stale head, wrong base, invalid number and malformed SHA',async()=>{
  for(const pull of [{...metadata,state:'closed'},{...metadata,number:8},
    {...metadata,base:{...metadata.base,ref:'other'}},{...metadata,head:{sha:head,repo:null}},
    {...metadata,head:{sha:head,repo:{...repo,id:614}}},
    {...metadata,head:{sha:head,repo:{...repo,full_name:'stranger/GTAMO'}}},
    {...metadata,head:{sha:head,repo:{...repo,private:false}}},{...metadata,head:{repo,sha}},
    {...metadata,base:{repo:{...repo,id:614},ref:'main'}},{...metadata,base:{repo:{...repo,private:false},ref:'main'}}])
    await assert.rejects(resolveRequest(request,mock({pull})))
  for(const pr of ['0','007','7/../pages','7\n','7;echo injection'])await assert.rejects(resolveRequest({...request,pr},mock()))
  for(const expected of ['main',head+'\n','01234'])await assert.rejects(resolveRequest({...request,expected},mock()))
})
test('requires trusted manual dispatch with confirmed allowance and default branch SHA',async()=>{
  for(const change of [{event:'pull_request_target'},{event:'push'},{quota:'false'},{sha:'invalid'},{ref:'refs/heads/test'},
    {ref:'refs/tags/main'},{repo:'owner/OTHER'},{id:'0'},{expected:head},{kind:'publish'},
    {private:'false'},{repo:'other/GTAMO'},{id:'1512046548'},{quota:''},{quota:'TRUE'},{kind:'pages'},{expected:sha.toUpperCase()}])
    await assert.rejects(resolveRequest({...dispatch,...change},mock()))
  await assert.rejects(resolveRequest(dispatch,mock({tip:head})))
  await assert.rejects(resolveRequest(request,mock({tip:head})))
})
test('rejects unexpected live repository, identity, visibility or branch changes and read errors',async()=>{
  for(const change of [{full_name:'another/GTAMO'},{id:14},{private:false},{default_branch:'trunk'}])
    await assert.rejects(resolveRequest(dispatch,mock({origin:{...repo,...change}})))
  await assert.rejects(resolveRequest(dispatch,async()=>{throw Error('HTTP 404')}))
})
test('no publishing mode, even with valid deployment inputs',async()=>{
  const requests=[]
  const publication={...dispatch,kind:'pages',publish:'true',build:'0123456789abcdefabcd'}
  await assert.rejects(resolveRequest(publication,mock({requests})))
  assert.deepEqual(requests,[])
})
