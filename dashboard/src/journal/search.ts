import type {Library,Note} from './library'
export type Hit={
  project:string, section:'Project'|'Milestone'|'Journal'|'File'|'Experiment',
  title:string,detail:string,phase?:number,entry?:Note|string
}

function normalize(text:string){
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
}

export function searchLibrary(book:Library,query:string){
  const words=normalize(query.trim()).split(/\s+/)
  if(!words[0])return []
  const hits:Hit[]=[]
  for(const p of book.projects){
    function add(hit:Omit<Hit,'project'>,extra=''){
      const text=normalize([p.name,p.serial,hit.section,hit.title,hit.detail,extra].join(' '))
      if(words.every(w=>text.includes(w)))hits.push({project:p.id,...hit})
    }
    add({section:'Project',title:p.name,detail:p.subject},p.intro+' '+(p.reuse??''))
    p.phases.forEach((phase,i)=>add({
      section:'Milestone',title:'M'+i+' · '+phase.title,detail:phase.goal,phase:i
    },phase.check+' '+(phase.state??'Planned')))
    const links=new Set<string>()
    for(const n of book.notes){
      if(n.project!==p.id)continue
      const tag=n.phase===undefined?'':'M'+n.phase+' · '
      add({section:'Journal',title:n.title,detail:tag+n.kind+' · '+n.date,entry:n},n.body)
      for(const path of n.attachments){
        if(!book.files.has(path)||links.has(path))continue
        links.add(path)
        add({section:'File',title:path.split('/').pop()!,detail:tag+n.title,entry:path},path)
      }
    }
    for(const {record:r,path} of book.studies){
      if(r.project===p.id)add({section:'Experiment',title:String(r.id),entry:path,
        detail:[r.controller,r.source].filter(Boolean).join(' · ')},JSON.stringify(r))
    }
  }
  return hits
}
