// This runs only from the reviewed default-branch workflow checkout.
// No PR code or npm lifecycle hook is executed by this job.
import assert from 'node:assert/strict'
import {appendFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

export async function resolveRequest(r,get){
  assert.equal(r.event,'workflow_dispatch')
  assert.equal(r.quota,'true')
  assert.equal(r.kind,'ci')
  assert.equal(r.repo,'penny323mo/GTAMO')
  assert.equal(r.id,'1512046549')
  assert.equal(r.private,'true')
  assert.ok(r.branch);assert.equal(r.ref,'refs/heads/'+r.branch)
  assert.match(r.sha,/^[0-9a-f]{40}$/)
  assert.match(r.expected,/^[0-9a-f]{40}$/)
  const project=await get('')
  assert.equal(project.full_name,r.repo)
  assert.equal(String(project.id),r.id)
  assert.equal(project.private,true)
  assert.equal(project.default_branch,r.branch)
  const current=await get('/branches/'+encodeURIComponent(r.branch))
  assert.equal(current.commit.sha,r.sha,'Default branch advanced since dispatch')
  if(r.pr){
    assert.match(r.pr,/^[1-9][0-9]{0,9}$/)
    const pull=await get('/pulls/'+r.pr)
    assert.equal(String(pull.number),r.pr);assert.equal(pull.state,'open')
    for(const side of [pull.base,pull.head]){
      assert.equal(side?.repo?.full_name,r.repo,'Only same-repository PRs are allowed')
      assert.equal(String(side.repo.id),r.id)
      assert.equal(side.repo.private,true)
    }
    assert.equal(pull.base.ref,r.branch)
    assert.equal(pull.head.sha,r.expected,'PR head changed since review')
    return r.expected
  }
  assert.equal(r.expected,r.sha,'Pin the reviewed default-branch SHA')
  return r.sha
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const env=process.env
  const opts={kind:process.argv[2],event:env.GITHUB_EVENT_NAME,repo:env.GITHUB_REPOSITORY,id:env.GITHUB_REPOSITORY_ID,
    branch:env.DEFAULT_BRANCH,ref:env.GITHUB_REF,sha:env.GITHUB_SHA,quota:env.QUOTA_OK,expected:env.EXPECTED_SHA,
    pr:env.PR_NUMBER,private:env.REPO_PRIVATE}
  assert.equal(env.GITHUB_API_URL,'https://api.github.com')
  assert.equal(env.REPO_PRIVATE,'true')
  assert.ok(env.GH_TOKEN&&env.GITHUB_OUTPUT)
  const sha=await resolveRequest(opts,async suffix=>{
    const response=await fetch('https://api.github.com/repos/'+opts.repo+suffix,{
      headers:{Authorization:'Bearer '+env.GH_TOKEN,Accept:'application/vnd.github+json'},
      redirect:'error',signal:AbortSignal.timeout(15000),
    })
    if(!response.ok)throw Error('GitHub read-only guard returned HTTP '+response.status)
    return response.json()
  })
  await appendFile(env.GITHUB_OUTPUT,'sha='+sha+'\n')
}
