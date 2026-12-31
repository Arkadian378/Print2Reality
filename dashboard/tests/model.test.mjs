import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {transformSync} from 'esbuild'

const source=readFileSync(new URL('../src/model.ts',import.meta.url),'utf8')
const {code}=transformSync(source,{loader:'ts',format:'esm'})
const {preview,initial,hz,limit,tasks,controllers,csv}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))

test('Preview is reproducible and includes both ends of a 12 s window',()=>{
  const {samples}=preview()
  assert.equal(samples.length,12*hz+1)
  assert.equal(samples[0].t,0)
  assert.equal(samples.at(-1).t,12)
  assert.deepEqual(samples,preview().samples)
})
test('All profiles stay inside the travel and actuator limits',()=>{
  for(const controller of controllers) for(const task of tasks) for(const sign of [-1,1]){
    const settings={controller,task,target:120*sign,manual:-8*sign}
    const {samples,source}=preview(settings,20)
    samples.push(source.step(settings,240*sign))
    for(const s of samples){
      assert.ok(Math.abs(s.position)<=limit)
      assert.ok(Math.abs(s.angle)<=8)
      assert.ok(s.reward>=0 && s.reward<=1)
      assert.ok(Number.isFinite(s.velocity))
    }
  }
})
test('PID rejects an impulse on a static reference',()=>{
  const settings={...initial,task:'Hold position',target:60}
  const {source}=preview(settings,8)
  const disturbed=source.step(settings,-240)
  assert.ok(disturbed.velocity<-200)
  let s
  for(let i=0;i<8*hz;i++) s=source.step(settings)
  assert.ok(Math.abs(s.position-60)<1)
})
test('CSV preserves the source, requested command, state and impulse',()=>{
  const {source}=preview()
  const s=source.step(initial,240)
  const [header,row]=csv([s]).split('\n').map(line=>line.split(','))
  assert.equal(row.length,header.length)
  assert.equal(row[0],'demo')
  assert.equal(Number(row[header.indexOf('action_raw_deg')]),s.action)
  assert.equal(Number(row[header.indexOf('angle_deg')]),s.angle)
  assert.equal(Number(row.at(-1)),240)
})
test('PID terms reconstruct the raw demand and accept zero gains',()=>{
  const {samples}=preview()
  for(const {terms:{p,i,d},action} of samples)assert.equal(p+i+d,action)
  const {samples:zero}=preview({...initial,gains:{kp:0,ki:0,kd:0}})
  assert.ok(zero.every(s=>s.action===0))
  assert.equal(preview({...initial,controller:'Manual'}).samples[0].terms,undefined)
})

test('Forked controller memory and queued commands evolve independently',()=>{
  const {source}=preview({...initial,task:'Hold position',target:0},3)
  const copy=source.fork({drag:.32,massRatio:1})
  const settings={...initial,task:'Hold position',target:0}
  const expected=Array.from({length:40},()=>source.step(settings))
  assert.deepEqual(Array.from({length:40},()=>copy.step(settings)),expected)
})
