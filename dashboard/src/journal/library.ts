import {experiments,type Study} from './experiments'
import type {Ledger} from './records'
import {projects,type Project} from './projects'

export type Note={
  path:string, title:string, date:string, body:string, kind:string, phase?:number,
  project:string, attachments:string[], research:boolean
}
export type Library={
  studies:Study[], ledgers:Ledger[], projects:Project[], notes:Note[], files:Map<string,File>, missing:string[]
}
export const empty:Library={studies:[],ledgers:[],projects,notes:[],files:new Map(),missing:[]}
type Catalog={
  experiments?:string[]
  ledgers?:Ledger[]
  projects?:Project[]
  folders:Record<string,{project:string,research?:boolean}>
  entries?:Record<string,Partial<Note>>
}

export function parseNote(path:string,source:string,folder:Catalog['folders'][string],meta:Partial<Note>={}):Note {
  const lines=source.trim().split(/\r?\n/)
  const heading=lines[0].match(/^#\s+(?:(\d{4}-\d\d-\d\d)\s*[·—-]?\s*)?(.+)$/)
  if(heading)lines.shift()
  const research=meta.research??folder.research??false
  return {
    path,research,project:meta.project??folder.project,phase:meta.phase,
    title:meta.title??heading?.[2]??path.split('/').pop()!,
    date:meta.date??heading?.[1]??'',body:lines.join('\n').trim(),
    kind:meta.kind??(research?'Research':'Development'),attachments:meta.attachments??[]
  }
}

export function matching(notes:Note[],query:string,kind:string,phase:string){
  const words=query.toLowerCase().trim().split(/\s+/)
  return notes.filter(n=>{
    const text=[n.title,n.date,n.kind,n.body,...n.attachments].join(' ').toLowerCase()
    return (!kind||kind===n.kind)&&(!phase||String(n.phase)===phase)&&words.every(w=>text.includes(w))
  })
}

export type Folder=FileSystemDirectoryHandle & {values():AsyncIterableIterator<FileSystemHandle>}
export async function collect(folder:Folder){
  const files=new Map<string,File>()
  async function visit(dir:Folder,prefix:string){
    for await(const item of dir.values()){
      if(item.name.startsWith('.')||item.name==='node_modules')continue
      if(item.kind==='directory')await visit(item as Folder,prefix+item.name+'/')
      else files.set(prefix+item.name,await (item as FileSystemFileHandle).getFile())
    }
  }
  await folder.getFileHandle('journal.json')
  await visit(folder,'')
  return files
}

export async function readLibrary(files:Map<string,File>):Promise<Library>{
  const index=files.get('journal.json')
  if(!index)throw Error('Missing catalog')
  const catalog:Catalog=JSON.parse(await index.text())
  const book=new Map(projects.map(p=>[p.id,p]))
  for(const p of catalog.projects??[]){
    if(!p.id||!p.name||!p.phases?.length||p.phases.some(phase=>!phase.title||phase.requires?.some(i=>!p.phases[i])))throw Error('Invalid project')
    book.set(p.id,p)
  }
  const notes:Note[]=[]
  const missing=new Set<string>()
  for(const [path,file] of files){
    const folder=catalog.folders[path.slice(0,path.lastIndexOf('/'))]
    if(!folder||!path.endsWith('.md'))continue
    const note=parseNote(path,await file.text(),folder,catalog.entries?.[path])
    if(!book.has(note.project))throw Error('Unknown project')
    for(const a of note.attachments)if(!files.has(a))missing.add(a)
    notes.push(note)
  }
  notes.sort((a,b)=>b.date.localeCompare(a.date)||b.path.localeCompare(a.path,undefined,{numeric:true}))
  return {studies:await experiments(files,catalog.experiments??[]),ledgers:catalog.ledgers??[],projects:[...book.values()],notes,files,missing:[...missing]}
}
