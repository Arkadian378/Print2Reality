export function csvRows(source:string){
  const rows:string[][]=[]
  let row:string[]=[], value='',quoted=false
  const text=source.replace(/^\uFEFF/,'')
  for(let i=0;i<text.length;i++){
    const c=text[i]
    if(c==='"'){
      if(quoted&&text[i+1]==='"'){value+='"';i++}
      else quoted=!quoted
    }else if(!quoted&&(c===','||c==='\n'||c==='\r')){
      row.push(value)
      value=''
      if(c!==','){
        if(row.some(Boolean))rows.push(row)
        row=[]
        if(c==='\r'&&text[i+1]==='\n')i++
      }
    }else value+=c
  }
  if(value||row.length)rows.push([...row,value])
  return rows
}
