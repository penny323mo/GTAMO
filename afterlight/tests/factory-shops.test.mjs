import {test} from 'node:test'
import assert from 'node:assert/strict'
import {facadeStyle,normalize} from '../src/city/footprint.ts'
test('factories and warehouses let their ground floors; schools and hospitals do not',()=>{
 const style=(kind,zh='')=>{const b={id:5,kind,zh,height:24,points:[[0,0],[20,0],[20,20],[0,20]]};return facadeStyle(b,normalize(b)).civic}
 for(const k of ['industrial','warehouse','yes'])assert.equal(style(k),false,k)
 for(const k of ['school','hospital','university'])assert.equal(style(k),true,k)
 assert.equal(style('industrial','鏡湖醫院'),true)
})
