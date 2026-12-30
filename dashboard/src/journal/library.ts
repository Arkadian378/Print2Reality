import {experiments,type Study} from './experiments'
import type {Ledger} from './records'
import {projects,type Project} from './projects'

export type Note={
  path:string, title:string, date:string, body:string, kind:string, phase?:number,
  phaseState?:string, project:string, attachments:string[], research:boolean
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
    path,research,phaseState:meta.phaseState,project:meta.project??folder.project,phase:meta.phase,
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
  const index=await (await folder.getFileHandle('journal.json')).getFile()
  files.set('journal.json',index)
  const catalog:Catalog=JSON.parse(await index.text())
  const attachments=new Set(Object.values(catalog.entries??{}).flatMap(n=>n.attachments??[]))
  const ledgers=(catalog.ledgers??[]).map(l=>l.folder+'/')
  const trials=(catalog.experiments??[]).map(f=>f+'/')
  const roots=[...Object.keys(catalog.folders).map(f=>f+'/'),...ledgers,...trials,...attachments]
  async function visit(dir:Folder,prefix:string){
    for await(const item of dir.values()){
      if(item.name.startsWith('.')||item.name==='node_modules')continue
      const path=prefix+item.name
      if(item.kind==='directory'){
        const sub=path+'/'
        if(roots.some(r=>r.startsWith(sub))||[...ledgers,...trials].some(r=>sub.startsWith(r)))await visit(item as Folder,sub)
      }else if(attachments.has(path)||
        (Object.hasOwn(catalog.folders,prefix.slice(0,-1))&&path.endsWith('.md'))||
        (ledgers.some(r=>path.startsWith(r))&&path.endsWith('.csv'))||
        (trials.some(r=>path.startsWith(r))&&/\.(json|csv|mp4|mov|webm)$/i.test(path))){
        files.set(path,await (item as FileSystemFileHandle).getFile())
      }
    }
  }
  await visit(folder,'')
  return files
}

export async function readLibrary(files:Map<string,File>):Promise<Library>{
  const index=files.get('journal.json')
  if(!index)throw Error('Missing catalog')
  const catalog:Catalog=JSON.parse(await index.text())
  if(!catalog.folders||typeof catalog.folders!=='object'||Array.isArray(catalog.folders))throw Error('Missing folders')
  const book=new Map(projects.map(p=>[p.id,p]))
  for(const p of catalog.projects??[]){
    if(![p.id,p.name,p.serial,p.subject,p.intro].every(v=>typeof v==='string'&&v)||
      !p.phases?.length||p.phases.some(phase=>
        ![phase.title,phase.goal,phase.check,phase.state??''].every(v=>typeof v==='string')||
        phase.requires?.some(i=>!Number.isInteger(i)||!p.phases[i])))throw Error('Invalid project')
    book.set(p.id,p)
  }
  const notes:Note[]=[]
  const missing=new Set<string>()
  for(const [path,file] of files){
    const folder=catalog.folders[path.slice(0,path.lastIndexOf('/'))]
    if(!folder||!path.endsWith('.md'))continue
    const note=parseNote(path,await file.text(),folder,catalog.entries?.[path])
    const project=book.get(note.project)
    if(!project||!Array.isArray(note.attachments)||!note.attachments.every(a=>typeof a==='string')||
      ![note.title,note.kind,note.date].every(v=>typeof v==='string')||
      (note.phase!==undefined&&(!Number.isInteger(note.phase)||!project.phases[note.phase])))throw Error('Invalid entry')
    if(note.phaseState!==undefined&&(note.phase===undefined||typeof note.phaseState!=='string'||!note.phaseState.trim()))throw Error('Invalid milestone update')
    for(const a of note.attachments)if(!files.has(a))missing.add(a)
    notes.push(note)
  }
  notes.sort((a,b)=>b.date.localeCompare(a.date)||b.path.localeCompare(a.path,undefined,{numeric:true}))
  // The latest explicit decision wins. Ordinary entries leave progress unchanged.
  for(const [id,p] of book){
    const phases=p.phases.map((phase,i)=>{
      const update=notes.find(n=>n.project===id&&n.phase===i&&n.phaseState)
      return update?{...phase,state:update.phaseState}:phase
    })
    book.set(id,{...p,phases})
  }
  return {studies:await experiments(files,catalog.experiments??[]),ledgers:catalog.ledgers??[],projects:[...book.values()],notes,files,missing:[...missing]}
}

// Keep object URLs and media playback alive when an unrelated note changes.
export function reconcileFiles(previous:Map<string,File>,latest:Map<string,File>){
  let changed=previous.size!==latest.size
  for(const [path,file] of latest){
    const old=previous.get(path)
    if(!old||file.size!==old.size||file.lastModified!==old.lastModified)changed=true
    else latest.set(path,old)
  }
  return changed?latest:previous
}
