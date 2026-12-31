import {useState} from 'react'
import {version} from 'react'
import {REVISION} from 'three'
import {benchmark,type Protocol,validate} from './protocol'
import {latex,report} from './report'
import {saveFile} from './Plot'
import {Import,exportJSON,useLocal} from './tools'

type Snapshot={id:string,parent:string,revision:string,checkpoint:string,name:string,protocol:Protocol}
const repo='Arkadian378/Print2Reality'
const url='https://github.com/'+repo
const sha=/^[0-9a-f]{7,40}$/i
function Releases({choose}:{choose:(s:string)=>void}){
  const [items,set]=useState<{title:string,commit?:string,href:string}[]>([])
  const [status,notify]=useState('')
  async function fetchHistory(){
    notify('Reading GitHub…')
    try{
      const data=await Promise.all(['commits','releases'].map(async path=>{
        const res=await fetch('https://api.github.com/repos/'+repo+'/'+path+'?per_page=15',{credentials:'omit',referrerPolicy:'no-referrer'})
        if(!res.ok)throw Error()
        return res.json()
      }))
      set([...data[1].map((r:{tag_name:string})=>({title:'Release · '+r.tag_name,href:url+'/releases/tag/'+encodeURIComponent(r.tag_name)})),
        ...data[0].map((c:{sha:string,commit:{message:string}})=>({title:c.commit.message.split('\n')[0],commit:c.sha,href:url+'/commit/'+c.sha}))])
      notify(data[1].length?'':'No published releases returned.')
    }catch{notify('GitHub unavailable. Enter a revision manually or follow the links.')}
  }
  return <section className="panel labStack"><h2>GitHub · {repo}</h2>
    <p>Fetch public history on demand. Select a commit only if it matches the build you ran.</p>
    <div className="labActions"><button onClick={fetchHistory}>Load public history</button>
      <a target="_blank" rel="noreferrer" href={url+'/commits/main'}>Commits</a>
      <a target="_blank" rel="noreferrer" href={url+'/releases'}>Releases</a></div>
    <small>{status}</small>
    {items.map(item=><div key={item.href} className="labActions">
      {item.commit&&<button onClick={()=>choose(item.commit!)}>{item.commit.slice(0,8)}</button>}
      <a href={item.href} target="_blank" rel="noreferrer">{item.title}</a></div>)}
  </section>
}

export function Provenance({p,edit}:{p:Protocol,edit:(v:Protocol)=>void}){
  const [history,save,error]=useLocal<Snapshot[]>('lineage.v1',[])
  const [parent,branch]=useState('')
  const [revision,choose]=useState('')
  const [name,title]=useState('')
  const [checkpoint,tag]=useState('')
  const [result,notify]=useState('')
  const valid=!revision||sha.test(revision)
  function snapshot():Snapshot{
    return {id:String(Date.now()),parent,name:name.trim()||'Trial '+(history.length+1),revision,checkpoint,protocol:p}
  }
  function restore(item:Snapshot){
    edit(validate(item.protocol));branch(item.id);choose(item.revision);tag(item.checkpoint);title(item.name+' · fork')
  }
  function tree(id:string,depth=0):React.ReactNode{
    return history.filter(s=>s.parent===id).map(s=><div key={s.id} style={{paddingLeft:depth&&depth<6?16:0,borderLeft:depth?'1px solid #65513b':''}}>
      <button aria-pressed={parent===s.id} onClick={()=>restore(s)}>{depth?'↳ ':''}{s.name} · seed {s.protocol.seed}</button>
      <small>{s.revision.slice(0,8)} {s.checkpoint}</small>{tree(s.id,depth+1)}
    </div>)
  }
  return <div className="labGrid"><div className="labStack">
    <section className="panel labStack">
      <h2>Reproducibility Center</h2>
      <label>Name<input value={name} onChange={e=>title(e.target.value)}/></label>
      <label>Git revision<input value={revision} onChange={e=>choose(e.target.value.trim())}/></label>
      <label>Checkpoint reference<input value={checkpoint} onChange={e=>tag(e.target.value)}/></label>
      <small>Demo · 50 Hz · React {version} · Three.js r{REVISION}. Checkpoints are references only. Verify the revision separately.</small>
      {!valid&&<p role="alert">Use a 7–40 character hexadecimal revision.</p>}
      <div className="labActions">
        <button disabled={!valid} onClick={()=>{const s=snapshot();save([...history,s]);branch(s.id);title('')}}>Save snapshot</button>
        <button disabled={!valid} onClick={()=>exportJSON('reproduction',{...snapshot(),model:'rolllab-demo-v2',hz:50,dependencies:{react:version,three:REVISION},board:benchmark(p)})}>Export manifest</button>
      </div>
      <Import label="Reproduce manifest" accept=".json" parse={text=>{
        const m=JSON.parse(text)
        if(m.model!=='rolllab-demo-v2'||m.hz!==50)throw Error('Unsupported model or frequency.')
        const next=validate(m.protocol)
        const same=JSON.stringify(benchmark(next))===JSON.stringify(m.board)
        edit(next);branch('');choose(String(m.revision??''));tag(String(m.checkpoint??''));title(String(m.name??''))
        notify(same?'Last import matched every recorded trial.':'Last import produced different results.')
      }}/>
      {result&&<p>{result}</p>}
      {error&&<p role="alert">{error}</p>}
    </section>
    <section className="panel labStack"><h2>Experiment Lineage</h2>
      <small>Select a snapshot to load its protocol and start a branch. Save the current version first.</small>
      <button aria-pressed={!parent} onClick={()=>branch('')}>Start independent branch</button>
      {tree('')}
    </section>
    </div><div className="labStack">
      <section className="panel labStack"><h2>Paper Export</h2>
        <div className="labActions">
          <button onClick={()=>saveFile('rolllab-report.pdf',report(p,benchmark(p)),'application/pdf')}>Experiment report · PDF</button>
          <button onClick={()=>saveFile('rolllab-table.tex',latex(p,benchmark(p)),'text/plain')}>LaTeX table</button>
          <button onClick={()=>saveFile('trials.csv',['demo_profile,seed,rmse_mm,mean_reward,first_failure_s',...benchmark(p).flatMap(b=>b.trials.map(t=>[b.controller,t.seed,t.rms,t.score,t.first<0?'':t.first/50].join(',')))].join('\n'),'text/csv')}>Trial statistics</button>
        </div>
        <small>Exports use the active protocol. Each research chart also supports SVG.</small>
      </section>
      <Releases choose={choose}/>
    </div>
  </div>
}
