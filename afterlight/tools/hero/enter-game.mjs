// Call after DOMContentLoaded on each navigation or reload. Only upgrade
// probes serving a known old document can opt out of the menu requirement.
export async function enterGame(page,{allowLegacy=false,touch=false}={}){
  const params=new URL(page.url()).searchParams
  if(params.get('mode')==='lab'||['lead','create'].includes(params.get('view')))return null
  const menu=page.locator('#titleMenu')
  if(allowLegacy&&!await menu.count())return null
  await menu.waitFor({state:'visible',timeout:30000})
  // Save availability is asynchronous. Choose among enabled buttons in
  // one DOM snapshot, giving an explicit destination priority over a save.
  const result=await page.waitForFunction(visit=>{
    const menu=document.querySelector('#titleMenu')
    if(!menu||menu.hidden||menu.getAttribute('aria-busy')==='true')return false
    const visible=selector=>{
      const e=menu.querySelector('button'+selector)
      if(!e||!e.getClientRects().length||getComputedStyle(e).visibility!=='visible')return null
      return e
    }
    const enabled=e=>e&&!e.matches(':disabled,[aria-disabled="true"]')
    const destination=visit&&visible('#visitGame')
    if(destination)return enabled(destination)?'#visitGame':false
    if(enabled(visible('#continueGame')))return '#continueGame'
    return enabled(visible('#newGame'))?'#newGame':false
  },!!params.get('start'),{timeout:30000})
  const selector=await result.jsonValue()
  await result.dispose()
  const press=button=>touch?button.tap({timeout:30000}):button.click({timeout:30000})
  await press(menu.locator('button'+selector))
  // New Game opens a district chooser. Keep its default Roma selection.
  if(selector==='#newGame')await press(page.locator('button#startJourney'))
  return selector
}
