import { defineConfig } from 'vite'
import metadata from './package.json' with {type:'json'}
import {rapierAsset} from './tools/rapier-asset.mjs'
const env=process.env
const recovery=env.VERCEL==='1'
  ?env.VERCEL_ENV==='preview'&&env.VERCEL_TARGET_ENV==='preview'
  :!env.CI&&!env.VERCEL&&env.GTAMO_LOCAL_PREVIEW==='1'
export default defineConfig({
  plugins:[rapierAsset()],
  base:'./',
  define:{'import.meta.env.VITE_GAME_VERSION':JSON.stringify(metadata.version),
    'import.meta.env.GTAMO_RECOVERY':JSON.stringify(recovery)},
  worker:{format:'es'},
  build:{target:'es2022',sourcemap:false},
  server:{host:'127.0.0.1',fs:{strict:true}},
  preview:{host:'127.0.0.1'},
})
