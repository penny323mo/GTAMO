// Never infer release authority from a branch name, default deploy target or project age.
const {VERCEL,VERCEL_ENV,VERCEL_TARGET_ENV}=process.env
if(VERCEL!=='1'||VERCEL_ENV!=='preview'||VERCEL_TARGET_ENV!=='preview'){
  console.error('Preview required. This project has no production build authorisation.')
  process.exitCode=1
}
