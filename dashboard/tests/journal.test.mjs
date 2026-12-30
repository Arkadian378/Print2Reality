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
