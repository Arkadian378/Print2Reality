import {useLayoutEffect,useRef,useState} from 'react'
import type {Library} from '../journal/library'
import {gallery} from './galleryScene'
import {progress} from '../journal/projects'

export function Gallery({book,open}:{book:Library,open:(id:string)=>void}){
  const [index,pick]=useState(-1)
  const [flat,fallback]=useState(false)
  const view=useRef<ReturnType<typeof gallery>|null>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    if(flat)return
    try{view.current=gallery(canvas.current!,book,pick)}
    catch{fallback(true)}
    return ()=>{view.current?.dispose();view.current=null}
  },[book,flat])
  useLayoutEffect(()=>view.current?.focus(index),[index,book])
  const p=book.projects[index]
  return <>
    <div className="labRow"><h1>Virtual Laboratory</h1>
      <button onClick={()=>{pick(-1);view.current?.focus(-1)}}>Room overview</button></div>
    {!flat?<section className="panel" style={{padding:0}}>
      <canvas ref={canvas} aria-label="Project room. Drag to orbit and select a bench." style={{width:'100%',height:'clamp(340px,56vh,720px)',display:'block',touchAction:'none',cursor:'grab'}}/>
    </section>:<p>WebGL unavailable. Select a station below.</p>}
    <small>Orbit, zoom or select a bench. RollLab has an illustrative model. Geometric markers represent concepts. Selecting a project loads its latest linked STL when available.</small>
    <div className="labActions">{book.projects.map((project,i)=><button key={project.id} aria-pressed={i===index} onClick={()=>pick(i)}>{project.name}</button>)}</div>
    {p?<section className="panel labStack"><span className="jCode">{p.serial} · {progress(p.phases).done}/{p.phases.length} complete</span>
      <h2>{p.name} · {p.subject}</h2><p>{p.intro}</p>
      <div className="labActions"><button onClick={()=>open(p.id)}>Open project journal</button>
        {p.id==='rolllab'&&<a href="#workbench">Enter workbench</a>}</div>
    </section>:<p>Open your notebook from Home to include the rest of your projects.</p>}
  </>
}
