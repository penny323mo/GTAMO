import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

// Standard Ubuntu and macOS include Ruby and Psych. Quoting "on" keeps YAML 1.1 and 1.2 aligned.
const input=readFileSync(new URL('../workflows/gtamo-ci.yml',import.meta.url),'utf8')
const ci=JSON.parse(execFileSync('ruby',['-ryaml','-rjson','-e','print JSON.generate(YAML.safe_load(STDIN.read))'],{input,encoding:'utf8'}))
const checkout='actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1'
const setup='actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce'

test('only manual dispatch with explicit allowance and reviewed SHA on the private default ref',()=>{
  assert.equal(ci.name,'GTAmo manual CI')
  assert.deepEqual(Object.keys(ci.on),['workflow_dispatch'])
  assert.deepEqual(ci.permissions,{})
  const {inputs}=ci.on.workflow_dispatch
  assert.deepEqual(Object.keys(inputs),['quota_ok','expected_sha','pr_number'])
  assert.equal(inputs.quota_ok.default,false)
  assert.equal(inputs.quota_ok.type,'boolean')
  assert.equal(inputs.quota_ok.required,true)
  assert.equal(inputs.expected_sha.type,'string')
  assert.equal(inputs.expected_sha.required,true)
  assert.equal(inputs.pr_number.default,'')
  assert.equal(ci.jobs.select.if.trim(),[
    'inputs.quota_ok && github.event.repository.private',
    "github.repository == 'penny323mo/GTAMO' && github.event.repository.id == 1512046549",
    "github.ref == format('refs/heads/{0}', github.event.repository.default_branch)"
  ].join(' && '))
})
test('only read-only jobs, pinned actions, no credentials, automatic caching or third-party steps',()=>{
  assert.doesNotMatch(input,/\b(?:secrets|pull_request_target|configure-pages|deploy-pages|upload-artifact|upload-pages-artifact|id-token|write|continue-on-error)\b/)
  assert.deepEqual(Object.keys(ci.jobs),['select','check'])
  const {select,check}=ci.jobs
  assert.deepEqual(select.permissions,{contents:'read','pull-requests':'read'})
  assert.deepEqual(check.permissions,{contents:'read'})
  for(const job of Object.values(ci.jobs)){
    assert.equal(job['runs-on'],'ubuntu-24.04')
    assert.ok(job['timeout-minutes']>0&&job['timeout-minutes']<=10)
    assert.equal(job.environment,undefined)
    assert.equal(job.env,undefined)
    for(const step of job.steps){
      if(step.uses)assert.ok([checkout,setup].includes(step.uses))
      if(step.uses===checkout)assert.equal(step.with['persist-credentials'],false)
      if(step.uses===setup)assert.equal(step.with['package-manager-cache'],false)
      assert.ok(!step.run?.includes('${{'),'Never interpolate external values into shell source')
      assert.equal(step.if,undefined)
    }
  }
  assert.equal(ci.env,undefined)
})
test('PR lookup is isolated from the untrusted test job and pins both checkouts',()=>{
  const {select,check}=ci.jobs
  assert.equal(select.steps.length,2)
  assert.equal(select.steps[0].uses,checkout)
  assert.deepEqual(select.steps[0].with,{ref:'${{ github.sha }}','persist-credentials':false})
  assert.equal(select.steps[1].run,'node .github/afterlight/guard.mjs ci')
  assert.equal(select.steps[1].id,'guard')
  assert.deepEqual(select.steps[1].env,{
    GH_TOKEN:'${{ github.token }}',DEFAULT_BRANCH:'${{ github.event.repository.default_branch }}',
    REPO_PRIVATE:'${{ github.event.repository.private }}',QUOTA_OK:'${{ inputs.quota_ok }}',
    EXPECTED_SHA:'${{ inputs.expected_sha }}',PR_NUMBER:'${{ inputs.pr_number }}'
  })
  assert.deepEqual(select.outputs,{sha:'${{ steps.guard.outputs.sha }}'})
  assert.equal(check.needs,'select')
  assert.equal(check.steps[0].uses,checkout)
  assert.deepEqual(check.steps[0].with,{ref:'${{ needs.select.outputs.sha }}','persist-credentials':false})
  assert.equal(check.steps[1].uses,setup)
  assert.deepEqual(check.steps[1].with,{'node-version':'26.7.0','package-manager-cache':false})
  for(const step of check.steps)assert.equal(step.env,undefined)
})
test('runs complete policy, input, project and sealed-release checks without publishing',()=>{
  const steps=ci.jobs.check.steps
  assert.equal(steps.length,6)
  assert.deepEqual(steps.slice(2).map(s=>[s['working-directory'],s.run.trim()]),[
    [undefined,'node --test .github/afterlight/*.test.mjs\nnode .github/afterlight/release.mjs inputs'],
    ['afterlight','npm ci --ignore-scripts --no-audit --no-fund'],
    ['afterlight','npm run ci'],
    [undefined,'node .github/afterlight/release.mjs verify']
  ])
})
