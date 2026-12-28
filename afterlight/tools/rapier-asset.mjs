import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'

// Reviewed compat release. Recheck its initializer and both binaries on upgrade.
const moduleHash='02dc6a4e2fffc013bab08fbb44fa68f501d8303615e9afe4c7d89ad4eedda0d0'
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
function check(value,message){
  if(!value)throw Error('Rapier 0.21.0 asset: '+message)
}

// Keep the compat API in dev and Node. For the production bundle, hand the
// shipped initializer a Vite asset URL so browsers can stream the same WASM.
export function rapierAsset(){
  let binary
  return {
    name:'gtamo-rapier-asset',apply:'build',enforce:'pre',
    transform(code,id){
      if(!id.endsWith('/@dimforge/rapier3d-compat/dist/rapier.mjs'))return null
      const dir=dirname(id)
      const pkg=JSON.parse(readFileSync(join(dir,'../package.json'),'utf8'))
      check(pkg.name==='@dimforge/rapier3d-compat'&&pkg.version==='0.21.0','unexpected package')
      check(digest(code)===moduleHash,'unexpected ESM wrapper or embedded WASM')
      const matches=[...code.matchAll(/module_or_path:oC\.toByteArray\("([\w+/=]+)"\)\.buffer/g)]
      check(matches.length===1,'missing or ambiguous inline initializer')
      binary=readFileSync(join(dir,'rapier_wasm3d_bg.wasm'))
      check(binary.equals(Buffer.from(matches[0][1],'base64')),'binary differs from the embedded module')
      const js=code.replace(matches[0][0],'module_or_path:rapierUrl')
      return {code:"import rapierUrl from './rapier_wasm3d_bg.wasm?url';\n"+js,map:null}
    },
    generateBundle(_,bundle){
      check(binary,'module transform was bypassed')
      const files=Object.values(bundle)
      const assets=files.filter(f=>f.type==='asset'&&/^assets\/rapier_wasm3d_bg-[\w-]+\.wasm$/.test(f.fileName))
      check(assets.length===1&&binary.equals(assets[0].source),'missing, duplicate or altered WASM output')
      const scripts=files.filter(f=>f.type==='chunk')
      const prefix=binary.subarray(0,90).toString('base64')
      check(!scripts.some(f=>f.code.includes(prefix)),'inline copy survived')
      check(scripts.some(f=>f.code.includes(assets[0].fileName.slice('assets/'.length))),'missing asset URL')
    }
  }
}
