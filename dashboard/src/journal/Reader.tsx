import {MeshView} from './MeshView'
import {WorkbookView} from './WorkbookView'
import {useURL} from './media'
import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,Download,FileText,Paperclip,X} from 'lucide-react'
import {dateLabel} from './Timeline'
import type {Note} from './library'
import {csvRows} from './csv'

type Files=Map<string,File>
const image=/\.(png|jpeg|jpg|webp|gif)$/i
function Inline({text}:{text:string}){
  return <>{text.split(/(\*\*.+?\*\*)/g).map((part,i)=>i%2?<strong key={i}>{part.slice(2,-2)}</strong>:part)}</>
}

export function Table({rows}:{rows:string[][]}){
  if(!rows.length)return null
  return <div className="jTable" tabIndex={0}><table>
    <thead><tr>{rows[0].map((cell,i)=><th key={i}>{cell}</th>)}</tr></thead>
    <tbody>{rows.slice(1).map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}><Inline text={cell}/></td>)}</tr>)}</tbody>
  </table></div>
}

function Markdown({text}:{text:string}){
  // Render text only. Never fetch embedded resources or interpret notebook HTML.
  return <>{text.replaceAll('\r','').split(/\n\s*\n/).map((block,i)=>{
    const lines=block.split('\n')
    if(lines[1]?.match(/^\|\s*:?-+/))return <Table key={i} rows={lines.filter((_,k)=>k!==1).map(s=>s.split('|').slice(1,-1).map(c=>c.trim()))}/>
    if(/^#{1,3} /.test(block))return <h3 key={i}>{block.replace(/^#+ /,'')}</h3>
    if(block.startsWith('> '))return <blockquote key={i}>{block.slice(2)}</blockquote>
    return <p key={i}><Inline text={block}/></p>
  })}</>
}

function Attachment({file}:{file:File}){
  const url=useURL(file)
  const [text,set]=useState('')
  const name=file.name
  useEffect(()=>{
    let active=true
    if(/\.(md|txt|json|csv)$/i.test(name))file.text().then(
      value=>{if(active)set(value)},()=>{if(active)set('Unable to read this file. Reopen the notebook.')})
    return ()=>{active=false}
  },[file,name])
  if(!url)return null
  return <>
    <a className="jDownload" href={url} download={name}><Download/> Save {name}</a>
    {/\.stl$/i.test(name)?<MeshView file={file}/>:
      /\.xlsx$/i.test(name)?<WorkbookView file={file}/>:
      image.test(name)?<img src={url} alt={name}/>:
      /\.(mp4|webm|mov)$/i.test(name)?<video controls src={url}/>:
      /\.pdf$/i.test(name)&&file.type==='application/pdf'?<iframe title={name} src={url}/>:
      /\.csv$/i.test(name)?<Table rows={csvRows(text)}/>:
      /\.md$/i.test(name)?<Markdown text={text}/>:
      /\.(json|txt)$/i.test(name)?<pre>{text}</pre>:
      <p>Save the original to view this format in its native application.</p>}
  </>
}

function Tile({path,file,show}:{path:string,file?:File,show:()=>void}){
  const url=useURL(image.test(path)?file:undefined)
  return <button disabled={!file} onClick={show}>
    {url?<img alt="" loading="lazy" src={url}/>:<FileText/>}
    <span>{path.split('/').pop()}<small>{file?Math.ceil(file.size/1024)+' KB':'Unavailable'}</small></span>
  </button>
}

function Compare({paths,files}:{paths:string[],files:Files}){
  const [left,first]=useState(paths[0])
  const [right,second]=useState(paths[1])
  const [split,move]=useState(50)
  const before=useURL(files.get(left)),after=useURL(files.get(right))
  return <section className="jCompare">
    <div className="jActions">{[left,right].map((path,i)=>
      <select key={i} aria-label={i?'Right revision':'Left revision'} value={path} onChange={e=>(i?second:first)(e.target.value)}>
        {paths.map(p=><option key={p} value={p}>{p}</option>)}
      </select>)}
    </div>
    <div className="jDiff">
      {after&&<img src={after} alt={right}/>}
      {before&&<img src={before} alt={left} style={{clipPath:'inset(0 '+(100-split)+'% 0 0)'}}/>}
      <span style={{left:split+'%'}}/>
      <input aria-label="Reveal left revision" type="range" min="0" max="100" value={split} onChange={e=>move(Number(e.target.value))}/>
    </div>
    <small>Drag the divider or use the arrow keys to compare images.</small>
  </section>
}

export function ArchiveView({notes,files,show}:{notes:Note[],files:Files,show:(path:string)=>void}){
  const [query,search]=useState('')
  const paths=[...new Set(notes.flatMap(n=>n.attachments))]
  const revisions=paths.filter(p=>files.has(p)&&image.test(p)&&!p.endsWith('.gif'))
  const [compare,toggle]=useState(false)
  const matches=paths.filter(p=>p.toLowerCase().includes(query.toLowerCase()))
  return <section className="panel">
    <div className="jFilters"><h2><Paperclip/> Project archive</h2>
      <label><input type="search" placeholder="Find an attachment" value={query} onChange={e=>search(e.target.value)}/></label>
      {revisions.length>1&&<button aria-pressed={compare} onClick={()=>toggle(!compare)}>{compare?'Close comparison':'Compare revisions'}</button>}
      <small>{matches.length} files</small></div>
    {compare&&revisions.length>1&&<Compare paths={revisions} files={files}/>}
    {!matches.length&&<p>{paths.length?'No matching files.':'No attachments in this project. Open a notebook with linked files to browse them here.'}</p>}
    <div className="jTiles">{matches.map(path=><Tile key={path} path={path} file={files.get(path)} show={()=>show(path)}/>)}</div>
  </section>
}

export function Reader({entry,files,close}:{entry:Note|string,files:Files,close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  const [path,show]=useState(typeof entry==='string'?entry:'')
  const note=typeof entry==='string'?undefined:entry
  const file=files.get(path)
  const title=file?.name??note?.title??'File unavailable'
  useEffect(()=>{ref.current?.showModal()},[])
  useEffect(()=>{ref.current?.scrollTo(0,0)},[path])
  return <dialog className="jReader" ref={ref} aria-label={title} onClose={close}>
    <div className="row">{path&&note?<button onClick={()=>show('')}><ArrowLeft/> Entry</button>:
      <span className="jCode">{note?dateLabel(note.date)+'　/　'+note.kind:'Archive'}</span>}
      <button className="square" aria-label="Close reader" onClick={()=>ref.current?.close()}><X/></button></div>
    <h2>{title}</h2>
    {file?<Attachment file={file}/>:note&&<>
      <div className="jTiles">{note.attachments.map(a=><Tile key={a} path={a} file={files.get(a)} show={()=>show(a)}/>)}</div>
      <Markdown text={note.body}/>
    </>}
  </dialog>
}
