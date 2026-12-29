// Only a verified launch adds #latest. Named release pins, game
// parameters, shared routes and sign-in callbacks retain their own URL.
let installedEntry:string|undefined
export function keepLatestAddress(){
  if(location.hash!=='#latest'||location.search||!/^\/(?:GTAMO-play\/)?play\/[a-f0-9]{20}\/$/.test(location.pathname))return
  const entry=location.href,pin=new URL('./',entry)
  const manifest=document.querySelector<HTMLLinkElement>('link[rel="manifest"]')
  if(manifest)manifest.href=new URL('../manifest.webmanifest',pin).href
  // Relative assets keep their immutable base after the address changes.
  const base=document.createElement('base')
  base.href=pin.href
  document.head.prepend(base)
  try{
    history.replaceState(history.state,'',new URL('../../latest/',pin))
    installedEntry=entry
  }catch{
    base.remove()
  }
}

export function titleAddress(){
  // The online launcher is outside the offline worker's scope.
  return new URL(installedEntry&&!navigator.onLine?installedEntry:location.href)
}
