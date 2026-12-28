import { defineConfig } from 'vite'
import metadata from './package.json' with {type:'json'}
import {rapierAsset} from './tools/rapier-asset.mjs'
export default defineConfig({
  plugins:[rapierAsset()],
  base:'./',
  define:{'import.meta.env.VITE_GAME_VERSION':JSON.stringify(metadata.version)},
  worker:{format:'es'},
  build:{target:'es2022',sourcemap:false},
  server:{host:'127.0.0.1',fs:{strict:true}},
  preview:{host:'127.0.0.1'},
})
