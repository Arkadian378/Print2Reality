import test from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'

async function load(file){
  const bundle=buildSync({entryPoints:['src/labs/'+file+'.ts'],bundle:true,format:'esm',write:false})
  return import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
}
const {response,rmse}=await load('analysis')
test('Response separates holds, impulses and tracking',()=>{
  const data=[10,4,-3,1,1,0].map((position,t)=>({position,t,target:0}))
  assert.equal(response(data).overshoot,3)
  assert.equal(response(data).settling,3)
  assert.equal(response(data.slice(0,4)).settling,undefined)
  assert.equal(response(data.map(d=>({...d,target:d.t}))).overshoot,undefined)
  assert.equal(response([...data,{...data[5],t:6,impulse:240}]).settling,undefined)
  assert.equal(rmse([3,-3]),3)
  assert.equal(rmse([]),undefined)
})
