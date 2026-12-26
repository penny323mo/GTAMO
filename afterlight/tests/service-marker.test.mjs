import test from 'node:test'
import assert from 'node:assert/strict'
import { createServiceMarker } from '../src/ui/service-marker.ts'

// No canvas, browser or global document is installed. Count actual host writes
// to catch a live region that would be reset every frame.
function fixture(t) {
  let changes = 0
  const doc = { createElement: name => node(name), createElementNS: (ns,name) => node(name,ns) }
  function node(name,ns = '') {
    let value = '', hidden = false
    return {
      name,ns,ownerDocument:doc,attributes:{},style:{},children:[],parent:null,
      set textContent(v){value = v; changes++}, get textContent(){return value+this.children.map(c=>c.textContent).join('')},
      set hidden(v){hidden = v;changes++},get hidden(){return hidden},
      setAttribute(k,v){this.attributes[k] = String(v);changes++},
      append(...children){for (const child of children) {child.parent=this;this.children.push(child);changes++}},
      remove(){if(this.parent){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;changes++}}
    }
  }
  const host = node('section'), sibling = node('button')
  host.append(sibling)
  const marker = createServiceMarker(host)
  t.after(()=>marker.dispose())
  return { host, sibling, marker, root:marker.root, writes:()=>changes }
}
const active = Object.freeze({status:'ready',inBay:true,price:42})

test('a requested mobile quote is bilingual, noninteractive and contained by its HUD slot', t => {
  const {root,marker,host,sibling,writes} = fixture(t)
  assert.ok(root.hidden)
  assert.equal(root.className,'service-quote')
  assert.deepEqual(host.children,[sibling,root])
  assert.equal(root.attributes.role,'status')
  assert.equal(root.attributes['aria-atomic'],'true')
  assert.equal(root.style.pointerEvents,'none')
  assert.ok(parseFloat(root.style.width) <= 196 && parseFloat(root.style.height) <= 40)
  assert.equal(root.style.maxWidth,'100%')
  assert.equal(root.style.position,undefined)
  marker.update(false,active)
  assert.ok(root.hidden)
  marker.update(true,active)
  assert.equal(root.hidden,false)
  const [icon,title,cost] = root.children
  assert.equal(icon.ns,'http://www.w3.org/2000/svg')
  assert.equal(icon.attributes['aria-hidden'],'true')
  assert.ok(icon.children.length >= 3 && icon.children.every(p=>p.name==='path' && p.attributes.d))
  assert.deepEqual(title.children.map(n=>[n.lang,n.textContent]),[['zh-Hant','流動維修'],['pt','Assistência móvel']])
  assert.equal(cost.textContent,'MOP 42')
  assert.deepEqual([icon,title,cost].map(n=>n.attributes.class??n.className),
    ['service-quote__icon','service-quote__title','service-quote__cost'])
  const before = writes()
  for (let i=0; i<240; i++) marker.update(true,{...active})
  assert.equal(writes(),before,'unchanged frames must not trigger repeated announcements')
  marker.update(true,{...active,status:'funds',price:120})
  assert.equal(title.children[0].textContent,'餘額不足')
  assert.equal(title.children[1].textContent,'Saldo insuficiente')
  assert.equal(cost.textContent,'MOP 120')
  marker.update(false)
  assert.ok(root.hidden)
  marker.dispose();marker.dispose();marker.update(true,active)
  assert.deepEqual(host.children,[sibling])
  assert.ok(root.hidden)
})

test('no quote when passing, moving, clean, on foot, invalid, cancelled or disposed', t => {
  const {marker,root} = fixture(t)
  const invalid = [null,undefined,{...active,inBay:false},...[0,-1,.1,NaN,Infinity,'42',Number.MAX_SAFE_INTEGER+1].map(price=>({...active,price})),
    ...['foot','invalid','unsupported','far','moving','clean','stale'].map(status=>({...active,status}))]
  for (const state of invalid) {
    marker.update(true,active)
    assert.equal(root.hidden,false)
    marker.update(true,state)
    assert.equal(root.hidden,true)
  }
  marker.update(false,active)
  assert.ok(root.hidden)
  marker.update(true,active)
  marker.dispose()
  assert.equal(root.hidden,true)
  assert.equal(root.parent,null)
})

test('the longest quote has a separate currency column and space for both languages', t => {
  const {marker,root} = fixture(t)
  const [icon,title,cost] = root.children
  for (const status of ['funds','ready']) {
    marker.update(true,{...active,status,price:120})
    assert.deepEqual(cost.children.map(n=>n.textContent.trim()),['MOP','120'])
    assert.ok(title.children[1].textContent.length > 10)
    const padding = parseFloat(root.style.padding.split(' ')[1])
    const price = parseFloat(root.style.gridTemplateColumns.split(' ').at(-1))
    const width = parseFloat(root.style.width), height = parseFloat(root.style.height)
    const words = width - 2*(padding+1+parseFloat(root.style.gap)) - parseFloat(icon.style.width) - price
    assert.ok(price >= 34 && words >= 98)
    assert.ok(width <= 184 && height <= 40)
  }
})
