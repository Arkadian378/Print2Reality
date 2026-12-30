import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'

const bundle=await build({entryPoints:['src/journal/library.ts'],bundle:true,format:'esm',write:false})
const {readLibrary,matching,collect,reconcileFiles}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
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

const analysisBundle=await build({entryPoints:['src/journal/experiments.ts'],bundle:true,format:'esm',write:false})
const {samples,atTime,experiments}=await import('data:text/javascript;base64,'+Buffer.from(analysisBundle.outputFiles[0].contents).toString('base64'))
test('Ignore experiment templates and retain recorded source',async()=>{
  const files=new Map([['trials/template.json',file('{"id":null}')],
    ['trials/test.json',file('{"id":"test","project":"fixture","source":"demo"}')]])
  const studies=await experiments(files,['trials'])
  assert.equal(studies.length,1)
  assert.equal(studies[0].record.source,'demo')
})
test('Synchronize only on monotonic seconds, including irregular recordings',()=>{
  const {time,signals}=samples('source,time_s,error_mm\ndemo,2,4\ndemo,2.1,3\ndemo,2.8,-1')
  assert.deepEqual(signals,[{key:'error_mm',values:[4,3,-1]}])
  assert.equal(atTime(time.values,2.7),1)
  assert.equal(atTime(time.values,2.8),2)
  assert.equal(samples('time_s,x\n2,1\n1,2').time,undefined)
})

test('Directory handles skip unrelated files and directories',async()=>{
  const index={getFile:async()=>file(JSON.stringify(catalog))}
  const dir={
    async getFileHandle(){return index},
    async *values(){
      yield {kind:'file',name:'other.pdf',getFile(){assert.fail('unrelated file')}}
      yield {kind:'directory',name:'unrelated',values(){assert.fail('unrelated folder')}}
      yield {kind:'file',name:'plan.pdf',getFile:async()=>file('linked')}
    }
  }
  assert.deepEqual([...(await collect(dir)).keys()],['journal.json','plan.pdf'])
})

test('Reject invalid projects before rendering the notebook',async()=>{
  const invalid=JSON.stringify({...catalog,projects:[{id:'sample',phases:[]}]})
  await assert.rejects(readLibrary(new Map([['journal.json',file(invalid)]])),/Invalid project/)
})

const connection=await build({entryPoints:['src/journal/connection.ts'],bundle:true,format:'esm',write:false})
const {allowed}=await import('data:text/javascript;base64,'+Buffer.from(connection.outputFiles[0].contents).toString('base64'))
test('Folder restore checks read access silently and only prompts on explicit reconnect',async()=>{
  let prompts=0
  const dir={queryPermission:async()=> 'prompt',requestPermission:async({mode})=>{
    prompts++
    assert.equal(mode,'read')
    return 'granted'
  }}
  assert.equal(await allowed(dir),false)
  assert.equal(prompts,0)
  assert.equal(await allowed(dir,true),true)
  dir.queryPermission=async()=> 'denied'
  assert.equal(await allowed(dir,true),false)
  dir.queryPermission=async()=> 'granted'
  assert.equal(await allowed(dir),true)
  assert.equal(prompts,1)
})

test('Refresh detects changed, added, removed and renamed files independently of order',()=>{
  const f=(body,stamp=1)=>new File([body],'entry',{lastModified:stamp})
  const a=['a',f('a')],b=['b',f('b')]
  const previous=new Map([a,b])
  const diff=rows=>reconcileFiles(previous,new Map(rows))!==previous
  const next=reconcileFiles(previous,new Map([['a',f('a')],['b',f('new')]]))
  assert.equal(next.get('a'),a[1])
  assert.notEqual(next.get('b'),b[1])
  assert.equal(diff([b,a]),false)
  for(const rows of [[a],[a,b,['c',f('c')]],[a,['c',f('b')]],[a,['b',f('bb')]],[a,['b',f('c',2)]]]){
    assert.equal(diff(rows),true)
  }
})

test('Latest explicit milestone decisions win and never modify the default roadmap',async()=>{
  const entries={'entries/1.md':{phase:0,phaseState:'Complete'},'entries/2.md':{phase:0,phaseState:'In review'},'entries/3.md':{phase:0}}
  const files=new Map([['journal.json',file(JSON.stringify({...catalog,entries}))]])
  for(const path of Object.keys(entries))files.set(path,file('# 2020-05-01 · Decision'))
  assert.equal((await readLibrary(files)).projects[0].phases[0].state,'In review')
  files.delete('entries/2.md')
  assert.equal((await readLibrary(files)).projects[0].phases[0].state,'Complete')
  files.delete('entries/1.md')
  assert.equal((await readLibrary(files)).projects[0].phases[0].state,'In review')
})

const searchBundle=await build({entryPoints:['src/journal/search.ts'],bundle:true,format:'esm',write:false})
const {searchLibrary}=await import('data:text/javascript;base64,'+Buffer.from(searchBundle.outputFiles[0].contents).toString('base64'))
test('Search crosses projects, folds accents and opens the exact project resource',async()=>{
  const project={id:'fixture',name:'Fixture',intro:'Test device',subject:'Bench',serial:'P2',phases:[{title:'Measure',goal:'Check',check:'Fit'}]}
  const index={...catalog,projects:[project],folders:{...catalog.folders,fixture:{project:'fixture'}}}
  const book=await readLibrary(new Map([['journal.json',file(JSON.stringify(index))],['fixture/n.md',file('Anomalía')],
    ['entries/1.md',file('Camera')],['plan.pdf',file('')]]))
  assert.equal(searchLibrary(book,'fixture anomalia')[0].entry.path,'fixture/n.md')
  assert.equal(searchLibrary(book,'rolllab plan.pdf')[0].entry,'plan.pdf')
  assert.equal(searchLibrary(book,'fixture measure')[0].phase,0)
  assert.deepEqual(searchLibrary(book,'fixture camera'),[])
})

const sheetBundle=await build({entryPoints:['src/journal/workbook.ts'],bundle:true,format:'esm',write:false})
const {columnIndex,columnName,workbook}=await import('data:text/javascript;base64,'+Buffer.from(sheetBundle.outputFiles[0].contents).toString('base64'))
test('Keep spreadsheet coordinates aligned across sparse and multi-letter columns',()=>{
  for(const col of [0,5,25,26,63,701,16383])assert.equal(columnIndex(columnName(col)+'14'),col)
  assert.equal(columnIndex('AB3'),27)
  assert.equal(columnIndex('!'),-1)
})
test('Reject invalid workbooks without loading external data',async()=>{
  await assert.rejects(workbook(file('not a workbook')))
})

const meshBundle=await build({entryPoints:['src/journal/mesh.ts'],bundle:true,format:'esm',write:false})
const {parseMesh}=await import('data:text/javascript;base64,'+Buffer.from(meshBundle.outputFiles[0].contents).toString('base64'))
test('STL preview reports original bounds for ASCII and binary before fitting the view',()=>{
  const text=new TextEncoder().encode('solid test\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 3 0 0\nvertex 0 4 0\nendloop\nendfacet\nendsolid test')
  const binary=new ArrayBuffer(134)
  const view=new DataView(binary)
  view.setUint32(80,1,true)
  view.setFloat32(108,3,true)
  view.setFloat32(124,4,true)
  for(const input of [text.buffer,binary]){
    const mesh=parseMesh(input)
    assert.equal(mesh.triangles,1)
    assert.deepEqual(mesh.size,[3,4,0])
    mesh.geometry.dispose()
  }
  assert.throws(()=>parseMesh(binary.slice(0,120)),/Invalid header/)
})
