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

const {telemetry,histogram,interpolate}=await load('telemetry')
test('CSV rejects missing, duplicate and malformed measurements',()=>{
  const header='time_s,position_mm,angle_deg,action_raw_deg,target_mm,controller,source\n'
  const first='0,1,2,-1,0,PID,demo\n'
  for(const tail of [first,'1,,2,0,1','2,NaN,0,0,0'])assert.throws(()=>telemetry(header+first+tail,'bad'))
  const {data,label}=telemetry(header+first+'2,5,4,0,1,Manual,demo','trial')
  assert.match(label,/demo · Mixed/)
  assert.deepEqual(histogram(data),[[-1,50],[0,50]])
  assert.deepEqual(interpolate(data,1),{position:3,angle:3})
  assert.equal(interpolate(data,3),undefined)
})

const {training,curve}=await load('training')
test('Confidence intervals use distinct seeds at matching steps only',()=>{
  const text='run,step,seed,reward,params\na,1,1,1,"lr=1,b=2"\na,1,2,3,\n'
  const rows=training(text)
  assert.equal(rows[0].params,'lr=1,b=2')
  const result=curve(rows,'reward','a')
  assert.deepEqual(result.points,[[1,2]])
  assert.equal(result.band[1][1],14.706)
  assert.equal(curve(training(text+'a,2,2,4,'),'reward','a').band,undefined)
  assert.throws(()=>training(text+'a,1,1,3,'))
  assert.throws(()=>training(text+'a,3,1,NaN,'))
})

const {detect,orange,project}=await load('tracker')
test('HSV detector separates rows, rejects noise and supports wrapped hue',()=>{
  const pixels=new Uint8ClampedArray(4*8)
  for(const i of [2,3,4])pixels.set([255,120,0,255],i*4)
  const hit=detect(pixels,4,{...orange,min:2})
  assert.equal(hit.x,2.5)
  assert.equal(hit.score,2/3)
  assert.equal(pixels[8],255)
  assert.equal(detect(pixels,4,orange),undefined)
  assert.equal(detect(new Uint8ClampedArray([255,0,0,255]),1,{...orange,min:1,from:350,to:10}).area,1)
})
test('Two-point calibration is signed along the reference axis',()=>{
  const a={x:0,y:0},b={x:3,y:4}
  assert.equal(project(a,a,b,100),-50)
  assert.equal(project(b,a,b,100),50)
  assert.equal(project(a,b,b,100),undefined)
})

test('Replay aligns irregular observations without extrapolation',async()=>{
  const {align}=await load('telemetry')
  const reference=[{t:0,position:0,angle:0},{t:2,position:4,angle:2}]
  const observed=[{t:1,position:2,angle:3},{t:4,position:2,angle:3}]
  const rows=align(reference,observed,.5,2,-1)
  assert.equal(rows.length,1)
  assert.equal(rows[0].delta,0)
  assert.equal(rows[0].tilt,1.5)
  assert.equal(align(reference,observed,5,1,0).length,0)
})

test('Ambiguous column names cannot silently shadow measurements',()=>{
  assert.throws(()=>telemetry('time_s,position_mm,angle_deg,angle_deg\n0,0,1,2\n1,0,1,2','test','twin'),/Repeated/)
  assert.throws(()=>training('run,seed,step,reward,reward\na,1,0,1,2'),/Repeated/)
})

const {protocol,validate,benchmark,episode,reward,sensitivity}=await load('protocol')
test('Common random numbers and editable scenarios yield repeatable comparisons',()=>{
  const p={...protocol,count:3}
  const board=benchmark(p)
  assert.deepEqual(board,benchmark(p))
  assert.deepEqual(board[0].trials.map(r=>r.variation),board[1].trials.map(r=>r.variation))
  assert.ok(board[0].rms<=board[1].rms)
  const run=episode(p,'PID',17)
  assert.equal(run.samples[300].impulse,190)
  assert.equal(run.samples[301].impulse,0)
  assert.equal(run.samples[300].target,-60)
  assert.equal(run.samples.length,600)
  assert.equal(reward(run.samples[4],{tracking:0,tilt:0,motion:0}).total,0)
  assert.deepEqual(sensitivity(p,'delay').map(([x])=>x),[0,5,10,15,20])
})
test('Untrusted protocols cannot request excessive trials, bad parameters or overlapping events',()=>{
  for(const p of [{count:999},{seed:-1},{events:[]},{events:[protocol.events[0],protocol.events[0]]},{spread:{...protocol.spread,massRatio:1}}])
    assert.throws(()=>validate({...protocol,...p}))
})

test('PDF offsets and LaTeX table capture the same reproducible board',async()=>{
  const {report,latex}=await load('report')
  const board=benchmark(protocol)
  const pdf=report(protocol,board)
  assert.ok(pdf.startsWith('%PDF-1.4'))
  assert.ok(pdf.slice(+pdf.split('startxref\n')[1].split('\n')[0]).startsWith('xref\n'))
  assert.ok(latex(protocol,board).includes(board[0].rms.toFixed(3)))
  assert.ok(pdf.includes(board[0].rms.toFixed(3)))
})

test('Dense inference and multi-agent replay reject inconsistent dimensions and duplicate agents',async()=>{
  const {network,infer,example,agents}=await load('policies')
  assert.equal(infer(network(example),0,0).degrees,0)
  assert.ok(infer(example,-100,0).degrees>0)
  assert.throws(()=>network([{weights:[[1]],bias:[1]}]))
  const csv='time_s,agent,observation,action,reward,to,message\n0,A,left,right,1,B,ready'
  assert.equal(agents(csv)[0].to,'B')
  assert.throws(()=>agents(csv+'\n0,A,right,left,0,,'))
})

test('Identification recovers known demo coefficients and excludes impulses',async()=>{
  const {identify,line,health}=await load('measurements')
  const {protocol,episode}=await load('protocol')
  const run=episode(protocol,'PID',27)
  const fit=identify(run.samples)
  assert.ok(Math.abs(fit.gain-7007)<1e-6)
  assert.ok(Math.abs(fit.drag-run.variation.drag/run.variation.massRatio)<1e-6)
  assert.throws(()=>identify([]))
  assert.deepEqual(line(3,5,10,20),{scale:5,offset:-5})
  assert.throws(()=>line(1,1,1,2))
  assert.throws(()=>health('time_s,current_a\n1,0\n1,3'))
  assert.equal(health('time_s,current_a\n1,0')[0].points[0][1],0)
})

test('Budget separates quotes, reuse and recorded spending',async()=>{
  const {budget,ledgerCSV,validateRow}=await load('registers')
  const row={component:'Motor',quote_eur:'4',quantity:'3',reuse_quantity:'1',shipping_eur:'2'}
  assert.throws(()=>validateRow('Budget Planner',{...row,quantity:'0'}))
  assert.equal(budget([row],[]).actual,undefined)
  assert.deepEqual(budget([row],[{quantity:'2',unit_price_eur:'3',shipping_eur:'1'}]),{total:14,reused:4,planned:10,actual:7})
  assert.equal(ledgerCSV(['name'],[{name:'=3'}]),'name\n"\'=3"')
})

test('Motion estimates convert to mN and include both end bins',async()=>{
  const {vectors,density}=await load('motion')
  const rows=[{t:0,velocity:0,position:-150,angle:0},{t:1,velocity:200,position:150,angle:0}]
  assert.equal(vectors(rows,1,5).force,1)
  assert.equal(density(rows).at(-1),1)
  assert.equal(density(rows)[0],1)
})

test('Cinematic timeline respects cut boundaries and interpolates headings',async()=>{
  const {sequence,validateCuts,shotAt}=await load('cuts')
  assert.equal(shotAt(validateCuts(sequence),.38).shot,'Blueprint')
  assert.equal(shotAt(sequence,.67).shot,'Video')
  assert.ok(Math.abs(shotAt(sequence,.19).heading-47*Math.PI/180)<1e-8)
  assert.throws(()=>validateCuts([sequence[0],sequence[0]]))
})

test('Seeds explore the drag interval and failure detection tolerates a single target step',()=>{
  const results=benchmark({...protocol,count:40})
  const drags=results[0].trials.map(t=>t.variation.drag)
  assert.ok(Math.max(...drags)-Math.min(...drags)>.11)
  const p={...protocol,events:[protocol.events[0],{tick:599,target:120,impulse:0}]}
  assert.equal(episode(p,'PID',42).first,-1)
  assert.equal(episode({...p,threshold:1},'PID',42).first,14)
})

test('Nonuniform motion estimates preserve a quadratic at both edges and flag missing information',async()=>{
  const {vectors}=await load('motion')
  const rows=[0,.03,.19,.4,1].map(t=>({t,position:1+3*t-7*t*t,angle:0}))
  for(const [i,{t}] of rows.entries()){
    const v=vectors(rows,i,10)
    assert.ok(Math.abs(v.velocity-(3-14*t))<1e-10)
    assert.ok(Math.abs(v.acceleration+14)<1e-10)
    assert.ok(Math.abs(v.force+.14)<1e-10)
    const measured=rows.map(r=>({...r,velocity:5*r.t*r.t}))
    assert.ok(Math.abs(vectors(measured,i,10).acceleration-10*t)<1e-10)
  }
  assert.equal(vectors(rows.slice(0,2),1,10).force,undefined)
})

test('Plot reduction preserves narrow spikes, time order and endpoints',async()=>{
  const {envelope}=await load('analysis')
  const points=Array.from({length:150000},(_,i)=>[i,i===703?99:i===704?-17:0])
  const reduced=envelope(points)
  assert.ok(reduced.length<=1602)
  assert.deepEqual(reduced.filter(([,v])=>v),[[703,99],[704,-17]])
  assert.equal(reduced[0],points[0])
  assert.equal(reduced.at(-1),points.at(-1))
  assert.ok(reduced.every(([x],i)=>!i||x>reduced[i-1][0]))
})

test('Branch replay preserves queued commands, noise and the frozen prefix, then adds a single kick',async()=>{
  const {branch}=await load('protocol')
  const p={...protocol,spread:{...protocol.spread,delay:20}}
  const original=episode(p,'PID',42)
  assert.ok(original.variation.delay>0)
  const {drag,massRatio}=original.variation
  const edit={after:299,controller:'PID',gains:p.gains,drag,massRatio,impulse:0}
  const rerun=changes=>episode(p,'PID',42,{changes}).samples
  assert.deepEqual(rerun(branch([],edit)),original.samples)
  const changes=branch([],{...edit,impulse:100,controller:'SAC',drag:.5,massRatio:1.6})
  const samples=rerun(changes)
  assert.deepEqual(samples.slice(0,300),original.samples.slice(0,300))
  assert.equal(samples[300].impulse,290)
  assert.equal(samples[301].impulse,0)
  assert.equal(samples[300].controller,'SAC')
  const child=branch(changes,{...edit,after:430})
  assert.deepEqual(rerun(child).slice(0,431),samples.slice(0,431))
  assert.deepEqual(branch(child,edit),[edit])
  assert.equal(changes.length,1)
  assert.throws(()=>branch([],{...edit,after:599}))
})

test('Policy Battle controls the scenario, handles ties and compares dense feedback fairly',async()=>{
  const {duel,verdict}=await load('duel')
  const left=duel(protocol,42,'PID','SAC'),right=duel(protocol,42,'SAC','PID')
  assert.deepEqual(left.a,right.b)
  assert.deepEqual(left.a.variation,left.b.variation)
  assert.equal(left.result.delta,-right.result.delta)
  const tie=duel(protocol,42,'PPO','PPO')
  assert.deepEqual(verdict([left.result,right.result,tie.result]),{delta:0,wins:1,losses:1,ties:1})
  const zero={name:'zero',net:[{weights:[[0,0]],bias:[0]}]}
  const custom=duel(protocol,42,zero,'PID')
  assert.deepEqual(custom.b,left.a)
  assert.ok(custom.a.samples.every(s=>s.action===0))
  const {network}=await load('policies')
  assert.throws(()=>network([{weights:[[1e300,1]],bias:[0]}]))
})

test('Co-Design fixes only the selected dimensions and ranks full paired trials',async()=>{
  const {candidates,previewDesign,assess,rank}=await load('design')
  const grid=candidates('delay','kp')
  const p={...protocol,count:3}
  assert.equal(grid.length,25)
  const d=grid[12]
  const a=previewDesign(p,42,d),b=episode(p,'PID',42)
  assert.deepEqual(a.variation,{...b.variation,delay:4})
  assert.deepEqual(a.samples,episode(p,'PID',42,{parameters:{delay:4}}).samples)
  const rows=grid.map(cell=>assess(p,cell))
  assert.equal(rows[12].rms,[42,43,44].reduce((sum,seed)=>sum+previewDesign(p,seed,d).rms,0)/3)
  for(const key of ['failed','rms','effort']){
    const sorted=rank(rows,key)
    assert.equal(sorted[0][key],Math.min(...rows.map(r=>r[key])))
    assert.equal(rows[sorted[0].index].rms,sorted[0].rms)
  }
  assert.equal(candidates('massRatio','ki')[0].setting,0)
})

test('Timeline imports validate lineage, protocol bounds and numeric inputs before replay',async()=>{
  const {restoreTimelines,root}=await load('timelines')
  const change={after:104,impulse:130,drag:.1,massRatio:1,gains:protocol.gains,controller:'PID'}
  const file={model:'rolllab-demo-v2',protocol,seed:42,paths:[root,{parent:0,changes:[change]},
    {parent:1,changes:[change,{...change,after:200}]}]}
  const loadFile=()=>restoreTimelines(JSON.stringify(file))
  assert.deepEqual(loadFile().paths,file.paths)
  file.paths[2].changes[0]={...change,impulse:0}
  assert.throws(loadFile)
  file.paths.pop()
  file.paths[1].parent=1
  assert.throws(loadFile)
  file.paths[1].parent=0
  file.paths[1].changes[0].impulse='130'
  assert.throws(loadFile)
  file.paths.pop()
  file.seed=-1
  assert.throws(loadFile)
})
