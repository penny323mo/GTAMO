import { defineConfig } from 'vite'
import metadata from './package.json' with {type:'json'}
export default defineConfig({
  base:'./',
  define:{'import.meta.env.VITE_GAME_VERSION':JSON.stringify(metadata.version)},
  worker:{format:'es'},
  build:{target:'es2022',sourcemap:false},
  server:{host:'127.0.0.1',fs:{strict:true}},
  preview:{host:'127.0.0.1'},
})
