import { defineConfig } from 'vite'
import metadata from './package.json' with {type:'json'}
import {rapierAsset} from './tools/rapier-asset.mjs'
import stamp from './release-time.json' with {type:'json'}
const updated=Date.parse(stamp.updatedAt)
const localTime=new Date(updated+8*3600000).toISOString().slice(0,16).replaceAll('-','/').replace('T',' ')
const env=process.env
const pages=env.GTAMO_PAGES_RELEASE==='1'&&!env.GTAMO_LOCAL_PREVIEW&&
  !env.VERCEL&&!env.VERCEL_ENV&&!env.VERCEL_TARGET_ENV
const recovery=env.VERCEL==='1'
  ?env.VERCEL_ENV==='preview'&&env.VERCEL_TARGET_ENV==='preview'
  :!env.CI&&!env.VERCEL&&env.GTAMO_LOCAL_PREVIEW==='1'
export default defineConfig({
  plugins:[rapierAsset()],
  base:'./',
  define:{'import.meta.env.VITE_GAME_VERSION':JSON.stringify(metadata.version),
    'import.meta.env.VITE_UPDATE_ISO':JSON.stringify(stamp.updatedAt),
    'import.meta.env.VITE_UPDATE_MACAO':JSON.stringify(localTime),
    'import.meta.env.GTAMO_PAGES':JSON.stringify(pages),
    'import.meta.env.GTAMO_RECOVERY':JSON.stringify(recovery)},
  worker:{format:'es'},
  build:{target:'es2022',sourcemap:false},
  server:{host:'127.0.0.1',fs:{strict:true}},
  preview:{host:'127.0.0.1'},
})
