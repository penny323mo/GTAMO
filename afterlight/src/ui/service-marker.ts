type Quote = Readonly<{ inBay: boolean, status: string, price: number }>

function toolbox(doc: Document) {
  const ns = 'http://www.w3.org/2000/svg'
  const icon = doc.createElementNS(ns,'svg')
  icon.setAttribute('class','service-quote__icon')
  icon.setAttribute('aria-hidden','true')
  icon.setAttribute('focusable','false')
  icon.setAttribute('viewBox','0 0 32 32')
  Object.assign(icon.style,{width:'22px',height:'22px',fill:'none',stroke:'none'})
  const mark = (d: string, fill: string) => {
    const path = doc.createElementNS(ns,'path')
    path.setAttribute('d',d)
    path.setAttribute('fill',fill)
    icon.append(path)
  }
  // Brass handle, enamel tool chest, clasp and open-ended spanner in relief.
  mark('M9 10V6Q9 3 12 3H20Q23 3 23 6V10H20V6H12V10Z','#ffce89')
  mark('M2 15H30V25Q30 28 27 28H5Q2 28 2 25Z','#59c1a8')
  mark('M1 14V11Q1 8 4 8H28Q31 8 31 11V14Z','#9cecd2')
  mark('M5 12H8V17H5ZM24 12H27V17H24Z','#ffce89')
  mark('M8 24L15 20Q15 16 20 16L18 19L20 21L23 19Q23 24 17 23L10 27Z','#102436')
  return icon
}

/** Append to a positioned HUD slot. The caller owns request, confirmation and payment. */
export function createServiceMarker(host: HTMLElement) {
  const doc = host.ownerDocument
  const root = doc.createElement('span')
  root.className = 'service-quote'
  root.hidden = true
  root.setAttribute('role','status')
  root.setAttribute('aria-atomic','true')
  Object.assign(root.style,{
    display:'none', pointerEvents:'none', boxSizing:'border-box', width:'184px', maxWidth:'100%', height:'40px',
    gridTemplateColumns:'22px minmax(0,1fr) 36px', alignItems:'center', gap:'5px',
    border:'1px solid #79c9b779', borderRadius:'10px', padding:'4px 6px',
    background:'#102333f5', color:'#fff9eb', textShadow:'none', textAlign:'left',
    fontVariantNumeric:'tabular-nums', letterSpacing:'normal', whiteSpace:'nowrap',
  })
  const title = doc.createElement('span'), zh = doc.createElement('span'), pt = doc.createElement('span')
  title.className = 'service-quote__title'
  Object.assign(title.style,{display:'grid',minWidth:'0',overflow:'hidden'})
  zh.lang = 'zh-Hant'
  pt.lang = 'pt'
  Object.assign(zh.style,{fontSize:'13px',fontWeight:'650',lineHeight:'16px'})
  Object.assign(pt.style,{font:'500 10px/13px system-ui,sans-serif',color:'#b8d3d4'})
  title.append(zh,pt)
  const cost = doc.createElement('span')
  cost.className = 'service-quote__cost'
  const currency = doc.createElement('span'), amount = doc.createElement('span')
  currency.textContent = 'MOP '
  currency.style.font = '650 10px/12px system-ui,sans-serif'
  amount.style.font = '700 15px/17px system-ui,sans-serif'
  Object.assign(cost.style,{display:'grid',textAlign:'center',borderLeft:'1px solid #8cadad65'})
  cost.append(currency,amount)
  root.append(toolbox(doc),title,cost)
  host.append(root)

  let disposed = false, lastPrice = 0, lastStatus = ''
  const update = (requested: boolean, quote?: Quote | null) => {
    if (disposed) return
    if (requested !== true || quote?.inBay !== true || !Number.isSafeInteger(quote.price) || quote.price <= 0 ||
        (quote.status !== 'ready' && quote.status !== 'funds')) {
      if (!root.hidden) {
        root.hidden = true
        root.style.display = 'none'
      }
      return
    }
    if (lastStatus !== quote.status) {
      const funds = quote.status === 'funds'
      zh.textContent = funds ? '餘額不足' : '流動維修'
      pt.textContent = funds ? 'Saldo insuficiente' : 'Assistência móvel'
      cost.style.color = funds ? '#ffce89' : '#9cecd2'
      lastStatus = quote.status
    }
    if (lastPrice !== quote.price) {
      amount.textContent = String(quote.price)
      lastPrice = quote.price
    }
    if (root.hidden) {
      root.style.display = 'grid'
      root.hidden = false
    }
  }
  const dispose = () => {
    if (disposed) return
    update(false)
    disposed = true
    root.remove()
  }
  return {root,update,dispose}
}
