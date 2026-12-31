import {useRef,useState} from 'react'
import {ChevronDown,LayoutGrid} from 'lucide-react'
import {categories,sections,slug} from './sections'

export function Directory({active}:{active?:string}){
  const menu=useRef<HTMLDetailsElement>(null)
  const [query,filter]=useState('')
  const term=query.trim().toLowerCase()
  const groups=categories.map(({title,labs},i)=>({
    title,i,matches:labs.filter(([name,,detail])=>(title+' '+name+' '+detail).toLowerCase().includes(term))
  })).filter(group=>group.matches.length)
  function close(){
    if(menu.current){
      menu.current.open=false
      menu.current.querySelector('summary')?.focus()
      filter('')
    }
  }
  const list=<div className="labStack">
    <div className="labRow">
      <h2>Laboratories · {sections.length}</h2>
      <input type="search" aria-label="Find a laboratory" placeholder="Find a lab or tool…" value={query} onChange={e=>filter(e.target.value)}/>
    </div>
    <div className="labShortcuts">
      {groups.map(({title,i,matches})=><section key={title}>
          <div className="jCode">{'0'+(i+1)}　{title}</div>
          {matches.map(([name,Icon,detail])=>active?
            <button type="button" key={name} aria-pressed={name===active} onClick={()=>{close();location.hash='labs/'+slug(name)}}><Icon/>{name}</button>:
            <a key={name} href={'#labs/'+slug(name)}><Icon/><div><strong>{name}</strong><small>{detail}</small></div></a>)}
        </section>)}
    </div>
    {!groups.length&&<small role="status">No labs found. Try a shorter search.</small>}
  </div>
  if(!active)return list
  return <details ref={menu} className="labMenu" onKeyDown={e=>{if(e.key==='Escape')close()}}>
    <summary><LayoutGrid/> {active} <ChevronDown/></summary>
    {list}
  </details>
}
