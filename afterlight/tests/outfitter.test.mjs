import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Outfitter,outfits,price} from '../src/life/outfitter.ts'
import {dyeFor,garments,paintOf} from '../src/actors/dye.ts'

function shop(cash=500,row={}){
 const s={cash,worn:[],notes:[],curtain:[],forgot:0,police:{stars:0,seen:false,forget(){s.forgot++;this.stars=0}}}
 const o=new Outfitter({cash:()=>s.cash,pay:n=>{s.cash-=n},doors:()=>[{x:0,z:0,front:{trade:'clothes',shut:false}},{x:30,z:0,front:{trade:'noodles',shut:false}},{x:60,z:0,front:{trade:'clothes',shut:true}}],
  wear:d=>s.worn.push(d),police:s.police,note:t=>s.notes.push(t),curtain:v=>s.curtain.push(v),store:{getItem:k=>row[k]??null,setItem:(k,v)=>{row[k]=v}}})
 return {s,o,row}
}
test('a clothes shop that is open sells the next outfit, once, and it is still worn next time',()=>{
 const {s,o,row}=shop();assert.ok(!o.offer({x:30,z:0}));assert.ok(!o.offer({x:60,z:0}))
 const a=o.offer({x:1,z:.5});assert.ok(a.prompt.includes('$'+price));assert.ok(a.run());assert.ok(!o.offer({x:1,z:0}),'not twice at once');for(let i=0;i<70;i++)o.step(1/60)
 assert.equal(s.cash,500-price);assert.deepEqual(s.worn,[outfits[1].dye]);assert.deepEqual(s.curtain,[true,false])
 const again=shop(0,row);assert.equal(again.o.worn,1);assert.deepEqual(again.s.worn,[outfits[1].dye])
})
test('what is owned costs nothing to put back on, and nothing is sold on credit',()=>{
 const {s,o}=shop(price*6);for(let k=0;k<7;k++){assert.ok(o.offer({x:0,z:0}).run());o.step(1)}
 assert.equal(o.worn,0);assert.equal(s.cash,0);assert.ok(o.offer({x:0,z:0}).run());o.step(1);assert.equal(o.worn,1);assert.equal(s.cash,0)
 const poor=shop(10);assert.equal(poor.o.offer({x:0,z:0}).run(),false);poor.o.step(2);assert.equal(poor.o.worn,0);assert.equal(poor.s.cash,10)
})
test('other clothes shake off a search, but not under an officer\'s eyes',()=>{
 const {s,o}=shop();s.police.stars=2;s.police.seen=true;assert.equal(o.offer({x:0,z:0}).run(),false);assert.equal(s.cash,500)
 s.police.seen=false;o.offer({x:0,z:0}).run();o.step(1);assert.equal(s.forgot,1)
 const t=shop();t.s.police.stars=1;t.o.offer({x:0,z:0}).run();t.s.police.seen=true;t.o.step(1);assert.equal(t.s.forgot,0)
})
test('a broken note of what was worn does no harm',()=>{const {o}=shop(0,{'gtamo-outfit':'{"worn":99,"owned":[1,"x",40]}'});assert.equal(o.worn,0)})
test('the hero\'s jacket can be dyed though it is as red as skin',()=>{
 const g={index:[0,1,2],uv:[.1,.1,.2,.1,.1,.2],joint:Array(12).fill(0),weight:[255,0,0,0,255,0,0,0,255,0,0,0]}
 assert.deepEqual([...garments('male-10',g,['Spine'])],[1.25,1.25,1.25]);assert.deepEqual([...garments('suit',g,['Spine'])],[1,1,1]);assert.ok(paintOf('male-10',outfits[1].dye).top.w>0);assert.equal(dyeFor('male-10',1),undefined,'nobody else is dressed by chance')
})
