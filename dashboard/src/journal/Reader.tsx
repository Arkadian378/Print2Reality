import {useEffect,useRef} from 'react'
import {X} from 'lucide-react'
import {dateLabel} from './Timeline'
import type {Note} from './library'

export function Reader({note,close}:{note:Note,close:()=>void}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{ref.current?.showModal()},[])
  return <dialog className="jReader" ref={ref} aria-label={note.title} onClose={close}>
    <div className="row"><span className="jCode">{dateLabel(note.date)}　/　{note.kind}</span>
      <button className="square" aria-label="Close reader" onClick={()=>ref.current?.close()}><X/></button></div>
    <h2>{note.title}</h2>
    {note.body.split(/\n\n+/).map((text,i)=><p key={i}>{text}</p>)}
  </dialog>
}
