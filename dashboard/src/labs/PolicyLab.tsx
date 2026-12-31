import {useMemo,useState} from 'react'
import {agents,example,infer,network} from './policies'
import {Range,Import,DataTable,Tabs,exportJSON} from './tools'
import {display,Plot,saveFile} from './Plot'
import {usePlayback} from './playback'
const fixture='time_s,agent,observation,action,reward,to,message\n0,A,left,right,0,B,ready\n0,B,centre,hold,1,A,wait\n1,A,centre,hold,1,B,arrived\n1,B,right,left,0,A,ready\n2,A,centre,hold,1,,\n2,B,centre,hold,1,A,done'
function MultiAgent(){
  const [input,set]=useState({name:'Synthetic example',data:agents(fixture)})
  const [start,page]=useState(0)
  const {times,frames,names}=useMemo(()=>{
    const frames=new Map<number,typeof input.data>()
    for(const row of input.data){
      if(!frames.has(row.t))frames.set(row.t,[])
      frames.get(row.t)!.push(row)
    }
    return {times:[...frames.keys()],frames,names:[...new Set(input.data.map(r=>r.agent))]}
  },[input])
  const {index,playing,play,seek}=usePlayback(times)
  const rows=frames.get(times[index])!
  const lines=useMemo(()=>names.slice(start,start+6).map(name=>({
    name,points:input.data.filter(r=>r.agent===name).map(r=>[r.t,r.reward] as [number,number])
  })),[names,start,input])
  return <>
    <div className="labActions">
      <Import label="Agent CSV" parse={(text,name)=>{set({name,data:agents(text)});page(0)}}/>
      <button onClick={()=>saveFile('synthetic-agents.csv',fixture,'text/csv')}>Download example</button>
    </div>
    <section className="panel labStack">
      <h2>{input.name} · {rows.length} agents at {times[index]} s</h2>
      <button disabled={times.length<2} onClick={()=>play(!playing)}>{playing?'Pause':'Play'}</button>
      <Range name="Frame" max={times.length-1} value={index} set={seek}/>
      <DataTable columns={['Agent','Observation','Action','Reward','Communication']} rows={rows.map(r=>[r.agent,r.observation,r.action,r.reward,r.message?(r.to||'Broadcast')+' ← '+r.message:'—'])}/>
      {names.length>6&&<label>Chart group<select value={start} onChange={e=>page(+e.target.value)}>{Array.from({length:Math.ceil(names.length/6)},(_,i)=><option value={i*6} key={i}>{i+1}</option>)}</select></label>}
    </section>
    <Plot title="Agent reward" cursor={times[index]} lines={lines}/>
  </>
}
const views=['Policy Inspector','Neural Network Viewer','MARL Inspector'] as const
export function PolicyLab(){
  const [mode,select]=useState<typeof views[number]>(views[0])
  const [input,set]=useState({name:'Hand-set example · no training',net:example})
  const [x,move]=useState(-48),[v,speed]=useState(0)
  const [layer,inspect]=useState(0),[node,focus]=useState(0)
  const {net}=input
  const {values,degrees}=infer(net,x,v)
  const map=useMemo(()=>Array.from({length:21*31},(_,i)=>infer(net,(i%31-15)*10,(10-Math.floor(i/31))*50).degrees),[net])
  return <>
    <div className="labRow"><h1>Policy Lab</h1><span className="jCode">Offline inspection</span></div>
    <Tabs active={mode} items={views} select={select}/>
    {mode==='MARL Inspector'?<MultiAgent/>:<>
      <div className="labActions">
        <Import label="Dense weights" accept=".json" parse={(s,name)=>{set({name,net:network(JSON.parse(s))});inspect(0);focus(0)}}/>
        <button onClick={()=>exportJSON('example-network',example)}>Export example JSON</button>
      </div>
      <div className="labGrid">
        <section className="panel labStack">
          <h2>{input.name}</h2><p>Inputs use position / 150 and velocity / 500. Every layer uses tanh. Output scales to ±8°.</p>
          <Range name="Position (mm)" value={x} min={-150} max={150} set={move}/>
          <Range name="Velocity (mm/s)" value={v} min={-500} max={500} set={speed}/>
          <div className="labStats"><div>Policy output<strong>{display(degrees,'°')}</strong></div></div>
          {mode===views[1]&&<>
            <label>Layer<select value={layer} onChange={e=>{inspect(+e.target.value);focus(0)}}>{net.map((_,i)=><option key={i} value={i}>{i+1}</option>)}</select></label>
            <label>Neuron<select value={node} onChange={e=>focus(+e.target.value)}>{net[layer].bias.map((_,i)=><option key={i} value={i}>{i+1}</option>)}</select></label>
            <small>Bias {display(net[layer].bias[node])} · Activation {display(values[layer+1][node])}</small>
            <DataTable columns={['Input','Activation','Weight','Product']} rows={net[layer].weights[node].map((w,j)=>[j+1,display(values[layer][j]),display(w),display(w*values[layer][j])])}/>
          </>}
        </section>
        {mode===views[0]?<section className="panel labStack"><h2>Action map</h2>
          <svg className="heat" viewBox="0 0 620 420" aria-label="Select position and velocity" onClick={e=>{
            const b=e.currentTarget.getBoundingClientRect()
            move((Math.min(30,Math.floor(31*(e.clientX-b.left)/b.width))-15)*10)
            speed((10-Math.min(20,Math.floor(21*(e.clientY-b.top)/b.height)))*50)
          }}>
            {map.map((d,i)=><rect key={i} width="19" height="19" x={i%31*20} y={Math.floor(i/31)*20} fill={d<0?'#64ddc1':'#efb86a'} opacity={.1+.9*Math.abs(d)/8}><title>{display(d,'°')}</title></rect>)}
            <circle cx={310+x*2} cy={210-v*.4} r="10" stroke="white" fill="none" strokeWidth="3"/>
          </svg>
          <small>Left to right −150 to 150 mm · bottom to top −500 to 500 mm/s. Mint is negative tilt, gold is positive. Click to inspect.</small>
        </section>:<section className="panel labStack"><h2>Layer {layer+1} · connections</h2>
          <svg className="heat" viewBox="0 0 460 480">
            {net[layer].weights.map((weights,i)=>weights.map((w,j)=><line key={i+'-'+j} x1={80} y1={480*(j+.5)/weights.length} x2={380} y2={480*(i+.5)/net[layer].bias.length} stroke={w<0?'#79d9be':'#efbe73'} strokeWidth={Math.min(4,Math.abs(w)+.3)} opacity={node===i?.9:.1}/>))}
            {values.slice(layer,layer+2).map((a,k)=>a.map((value,i)=><g key={k+'-'+i} transform={'translate('+(80+300*k)+' '+480*(i+.5)/a.length+')'} onClick={()=>{if(k)focus(i)}}>
              <circle r={6} fill={value<0?'#79d9be':'#efbe73'} stroke={k&&node===i?'white':'none'}/>
              <text fill="white" fontSize="12" x={k?14:-64} y={4}>{value.toFixed(3)}</text></g>))}
          </svg><small>Line width reflects magnitude. Mint indicates negative weights and gold positive weights.</small>
        </section>}
      </div>
    </>}
  </>
}
