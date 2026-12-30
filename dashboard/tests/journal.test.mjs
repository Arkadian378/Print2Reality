import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'

const bundle=await build({entryPoints:['src/journal/library.ts'],bundle:true,format:'esm',write:false})
const {readLibrary,matching}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const catalog={folders:{entries:{project:'rolllab'},studies:{project:'rolllab',research:true}},
  entries:{'entries/1.md':{phase:0,attachments:['plan.pdf']}}}
const file=body=>new File([body],'note')

test('Load only catalogued notes, keeping order, categories, links and project scope',async()=>{
  const {notes,missing}=await readLibrary(new Map([
    ['journal.json',file(JSON.stringify(catalog))],
    ['entries/1.md',file('# 2020-05-01 · Design\r\n\r\nCompare lenses')],
    ['studies/2.md',file('# 2020-05-02 · Sensor\nMeasure delay')],
    ['another/file.md',file('out of scope')]
  ]))
  assert.equal(notes.length,2)
  assert.equal(notes[0].research,true)
  assert.equal(notes[1].title,'Design')
  assert.deepEqual(missing,['plan.pdf'])
  assert.deepEqual(matching(notes,'PLAN lenses','Development','0'),[notes[1]])
  assert.deepEqual(matching(notes,'delay','','0'),[])
})

test('An unrelated directory does not open as a notebook',async()=>{
  await assert.rejects(readLibrary(new Map()),/Missing catalog/)
})

const registers=await build({entryPoints:['src/journal/records.ts'],bundle:true,format:'esm',write:false})
const {records,spent}=await import('data:text/javascript;base64,'+Buffer.from(registers.outputFiles[0].contents).toString('base64'))
test('Project registers preserve quoted CSV, filter rows and ignore empty templates',async()=>{
  const files=new Map([['parts/r.csv',file('project,component,notes\r\nrolllab,"bracket, left","x\ny"\r\nother,cable,ok\n')],
    ['prints/table.csv',file('part,mass_g\n')]])
  const data=await records(files,[{folder:'parts',register:'Costs'},{folder:'prints',register:'Manufacturing'}],'rolllab')
  assert.deepEqual(data.Costs,[{project:'rolllab',component:'bracket, left',notes:'x\ny'}])
  assert.deepEqual(data.Manufacturing,[])
})
test('Keep reused parts, compute, delivery and incomplete prices distinct',()=>{
  const row={quantity:'3',unit_price_eur:'2.20',shipping_eur:'1.40'}
  assert.equal(spent(row),8)
  assert.equal(spent({...row,reused:'yes'}),1.4)
  assert.equal(spent({compute_eur:'4'}),4)
  assert.ok(Number.isNaN(spent({quantity:'2'})))
})
