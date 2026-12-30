import {useEffect,useState} from 'react'
import {columnName,workbook,type Sheet} from './workbook'

export function WorkbookView({file}:{file:File}){
  const [sheets,set]=useState<Sheet[]>()
  const [index,select]=useState(0)
  const [formulas,toggle]=useState(false)
  useEffect(()=>{
    let active=true
    set(undefined);select(0)
    workbook(file).then(data=>{if(active)set(data)},()=>{if(active)set([])})
    return ()=>{active=false}
  },[file])
  if(!sheets)return <p>Opening spreadsheet…</p>
  const sheet=sheets[index]
  if(!sheet)return <p role="alert">This workbook cannot be previewed. Save the original to open it in Excel.</p>
  const cols=Array.from({length:sheet.width},(_,i)=>i)
  return <>
    <div className="jActions">
      <select value={index} aria-label="Worksheet" onChange={e=>select(Number(e.target.value))}>
        {sheets.map((s,i)=><option key={i} value={i}>{s.name}</option>)}
      </select>
      <button aria-pressed={formulas} onClick={()=>toggle(!formulas)}>Show formulas</button>
    </div>
    <p>Saved values only. Formulas are not recalculated. Dates may appear as serial numbers.</p>
    {sheet.clipped&&<small>Preview limited to 500 populated rows and the first 64 columns.</small>}
    {cols.length?<div key={index} className="jTable jSheet" tabIndex={0}><table>
      <thead><tr><th/>{cols.map(c=><th key={c}>{columnName(c)}</th>)}</tr></thead>
      <tbody>{sheet.rows.map(row=><tr key={row.number}><th scope="row">{row.number}</th>
        {cols.map(c=>{
          const cell=row.cells.get(c)
          return <td key={c} data-formula={cell?.formula||undefined} title={cell?.formula}>
            {cell?.formula&&(formulas||!cell.value)?'='+cell.formula:cell?.value}
          </td>
        })}
      </tr>)}</tbody>
    </table></div>:<p>Empty worksheet.</p>}
  </>
}
