import {useLocal} from './tools'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createScene} from '../scene'
import {MeshView} from '../journal/MeshView'
import type {Library} from '../journal/library'
import {saveFile} from './Plot'

const parts=[
  ['Base','The plinth establishes the reference plane for the pivot and drive.'],
  ['Pivot','The yoke supports the bearing at the centre of rotation.'],
  ['Drive & linkage','The crank and connecting rod turn shaft rotation into beam tilt.'],
  ['Controller','The housing represents the command interface.'],
  ['Beam & rails','The rail pair guides translation. End stops bound the travel.'],
  ['Ball','The rolling mass is the final element in this illustration.']
]
type Scene=ReturnType<typeof createScene>
function Assembly({part,pick,amount}:{part:number,pick:(id:number)=>void,amount:number}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const model=useRef<ReturnType<Scene['assembly']>|null>(null)
  const start=useRef([0,0])
  const [flat,fallback]=useState(false)
  useLayoutEffect(()=>{
    let rig:Scene
    try{rig=createScene(canvas.current!)}
    catch{fallback(true);return}
    rig.show({angle:0,position:0,target:0})
    model.current=rig.assembly()
    return ()=>{model.current?.dispose();model.current=null;rig.dispose()}
  },[])
  useLayoutEffect(()=>model.current?.explode(amount,part),[amount,part])
  if(flat)return <div className="labStack"><small>WebGL unavailable · assembly diagram</small>
    {[5,4,1,2,3,0].map(i=><button style={{marginBlock:amount*5}} key={i} aria-pressed={i===part} onClick={()=>pick(i)}>{parts[i][0]}</button>)}
  </div>
  return <div className="labStage" style={{minHeight:390}}><canvas ref={canvas} aria-label="Drag to orbit or click an assembly"
    onPointerDown={e=>{start.current=[e.clientX,e.clientY]}}
    onClick={e=>{
      if(Math.hypot(start.current[0]-e.clientX,start.current[1]-e.clientY)>5)return
      const r=e.currentTarget.getBoundingClientRect()
      const id=model.current?.pick(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height)
      if(id!==undefined)pick(id)
    }}/></div>
}

function Revision({label,meshes}:{label:string,meshes:File[]}){
  const [file,set]=useState<File>()
  return <section className="panel labStack">
    <h2>{label} · {file?.name??'STL'}</h2>
    <input type="file" aria-label={label} accept=".stl" onChange={e=>set(e.target.files?.[0])}/>
    {!!meshes.length&&<select aria-label={label+' notebook mesh'} value={meshes.indexOf(file!)} onChange={e=>set(meshes[+e.target.value])}>
      <option value="-1">Choose notebook mesh</option>
      {meshes.map((f,i)=><option key={i} value={i}>{f.name}</option>)}
    </select>}
    {file&&<MeshView key={file.name+file.lastModified} file={file}/>}
  </section>
}

const inventoryKey='rolllab.inventory.v1'
function inventory(){
  try{
    const data=JSON.parse(localStorage.getItem(inventoryKey)??'[]')
    if(Array.isArray(data)&&data.length===parts.length&&data.every(n=>Number.isSafeInteger(n)&&n>=0))return data as number[]
  }catch{/* Local storage may be disabled. */}
  return parts.map(()=>0)
}
export function Engineering({book}:{book:Library}){
  const [checks,record,issue]=useLocal<number[]>('assembly.v1',[])
  const [part,pick]=useState(0)
  const [amount,explode]=useState(.65)
  const [tour,play]=useState(false)
  const [stock,set]=useState(inventory)
  const [error,warn]=useState(false)
  const meshes=[...book.files.values()].filter(f=>/\.stl$/i.test(f.name))
  useEffect(()=>{
    if(!tour)return
    let frame=0
    const start=performance.now()
    function advance(now:number){
      const step=Math.min(parts.length,(now-start)/2300)
      pick(Math.min(parts.length-1,Math.floor(step)))
      explode(1-step/parts.length)
      if(step===parts.length)play(false)
      else frame=requestAnimationFrame(advance)
    }
    frame=requestAnimationFrame(advance)
    return ()=>cancelAnimationFrame(frame)
  },[tour])
  function choose(i:number){play(false);pick(i)}
  return <>
    <div className="labRow"><h1>Engineering Lab</h1><span className="jCode">Illustrative assembly / No fabrication dimensions</span></div>
    <div className="labGrid">
      <section className="panel labStack">
        <Assembly part={part} pick={choose} amount={amount}/>
        <label>Exploded view<output>{Math.round(amount*100)}%</output>
          <input type="range" min="0" max="1" step=".01" value={amount} onChange={e=>{play(false);explode(+e.target.value)}}/></label>
        <button onClick={()=>play(!tour)}>{tour?'Stop tour':'Play assembly tour'}</button>
      </section>
      <section className="panel labStack">
        <h2>Assembly inventory</h2>
        <small>One of each group in the illustration. Enter reusable units on hand. Counts stay in this browser.</small>
        {parts.map(([name],i)=><div className="labRow" key={name}>
          <button aria-pressed={part===i} onClick={()=>choose(i)}>0{i+1} · {name}</button>
          <input aria-label={name+' on hand'} type="number" min="0" value={stock[i]} onChange={e=>{
            const n=+e.target.value
            if(!Number.isSafeInteger(n)||n<0)return
            const next=stock.map((v,j)=>j===i?n:v)
            set(next)
            try{localStorage.setItem(inventoryKey,JSON.stringify(next));warn(false)}catch{warn(true)}
          }}/>
        </div>)}
        {error&&<p role="alert">Counts are temporary. Local storage unavailable.</p>}
        <button onClick={()=>saveFile('illustrative-assembly.csv',['group,illustrated_count,on_hand',...parts.map(([name],i)=>[name,1,stock[i]].join(','))].join('\n'),'text/csv')}>Export parts list</button>
        <h2>{parts[part][0]}</h2><p>{parts[part][1]}</p>
      </section>
    </div>
    <section className="panel labStack"><h2>Assembly Assistant · illustration walkthrough</h2>
      <progress value={checks.length} max={parts.length}/>
      <div className="labActions">
        <button disabled={!part} onClick={()=>choose(part-1)}>Previous group</button>
        <button onClick={()=>record(checks.includes(part)?checks.filter(n=>n!==part):[...checks,part])}>{checks.includes(part)?'Mark unreviewed':'Mark reviewed'}</button>
        <button disabled={part===parts.length-1} onClick={()=>choose(part+1)}>Next group</button>
      </div>
      <p>Step {part+1} · Inspect {parts[part][0].toLowerCase()} in the highlighted area above. {parts[part][1]}</p>
      <small>{issue||checks.length+' of 6 reviewed · Concept only. Physical procedures pending design validation.'}</small>
    </section>
    <section className="panel labStack"><h2>Conceptual signal path</h2>
      <div className="labActions">{['Camera','Host · vision & control','USB · controller','Drive','Beam & ball'].map((name,i)=>
        <span key={name} className="jCode">{i>0?'→ ':''}{name}</span>)}</div>
      <small>Feedback via camera. Board, power rails, pin assignments and physical wiring await hardware selection.</small>
    </section>
    <h2>Compare revisions</h2>
    <small>Independent camera fit · compare the dimensions in file units below each mesh.</small>
    <div className="labGrid"><Revision label="Revision A" meshes={meshes}/><Revision label="Revision B" meshes={meshes}/></div>
  </>
}
