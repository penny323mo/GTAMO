import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'
const art=await readFile('public/mark.svg','utf8')
const browser=await chromium.launch({channel:'chromium'})
try{
  const page=await browser.newPage({viewport:{width:512,height:512},deviceScaleFactor:1})
  for(const [name,n,scale] of [['touch',180,1],['lantern-192',192,1],['lantern-512',512,1],['lantern-mask',512,.76]]){
    await page.setContent('<style>body{margin:0} div{display:grid;place-content:center;background:#132235;width:'+n+'px;height:'+n+'px}svg{width:'+n*scale+'px;height:'+n*scale+'px}</style><div>'+art+'</div>')
    await page.locator('div').screenshot({path:'public/'+name+'.png'})
  }
}finally{await browser.close()}
