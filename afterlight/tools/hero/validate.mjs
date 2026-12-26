import {readFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
const validator=createRequire(resolve('codec/package.json'))('gltf-validator')
const raw=new Uint8Array(await readFile(process.argv[2]))
const out=await validator.validateBytes(raw,{maxIssues:15})
console.log(JSON.stringify(out,null,2))
if(out.issues.numErrors>0)process.exitCode=1
