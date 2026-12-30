import {unzipSync,strFromU8} from 'fflate'

export type Cell={value:string,formula:string}
export type Sheet={name:string,rows:{number:number,cells:Map<number,Cell>}[],width:number,clipped:boolean}

export function columnName(index:number){
  let name=''
  for(let n=index+1;n>0;n=Math.floor((n-1)/26))name=String.fromCharCode(65+(n-1)%26)+name
  return name
}
export function columnIndex(address:string){
  const letters=/^([A-Z]+)\d+$/.exec(address)?.[1]
  return letters?[...letters].reduce((n,c)=>26*n+c.charCodeAt(0)-64,0)-1:-1
}

function elements(root:Document|Element,local:string){
  return Array.from(root.getElementsByTagNameNS('*',local))
}
function richText(node:Element){
  return elements(node,'t').map(t=>t.textContent).join('')
}
function sheetData(name:string,xml:Document,strings:string[]):Sheet{
  const sheet:Sheet={name,rows:[],width:0,clipped:false}
  for(const row of elements(xml,'row')){
    if(sheet.rows.length>=500){sheet.clipped=true;break}
    const cells=new Map<number,Cell>()
    let col=0
    for(const c of elements(row,'c')){
      const address=c.getAttribute('r')
      if(address)col=columnIndex(address)
      if(col<0||col>=64){sheet.clipped=true;continue}
      const type=c.getAttribute('t')
      const raw=elements(c,'v')[0]?.textContent??''
      const formula=elements(c,'f')[0]?.textContent??''
      const value=type==='inlineStr'?richText(c):type==='s'?strings[Number(raw)]??'':
        type==='b'?(raw==='1'?'TRUE':'FALSE'):raw
      if(value||formula){
        cells.set(col,{value,formula})
        sheet.width=Math.max(sheet.width,col+1)
      }
      col++
    }
    if(cells.size)sheet.rows.push({number:Number(row.getAttribute('r'))||sheet.rows.length+1,cells})
  }
  return sheet
}

// Only worksheet data and local workbook relationships are read. Never evaluate formulas.
export async function workbook(file:File){
  if(file.size>16*1024*1024)throw Error('Large workbook')
  let remaining=24*1024*1024
  const files=unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:entry=>{
    if(!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(entry.name))return false
    remaining-=entry.originalSize
    if(remaining<0)throw Error('Large worksheets')
    return true
  }})
  function read(path:string){
    if(!files[path])throw Error('Missing worksheet')
    const text=strFromU8(files[path])
    if(/<!DOCTYPE/i.test(text))throw Error('Unsupported document')
    const xml=new DOMParser().parseFromString(text,'application/xml')
    if(elements(xml,'parsererror').length)throw Error('Invalid XML')
    return xml
  }
  const rels=elements(read('xl/_rels/workbook.xml.rels'),'Relationship')
  const shared='xl/sharedStrings.xml'
  const strings=files[shared]?elements(read(shared),'si').map(richText):[]
  const sheets:Sheet[]=[]
  for(const sheet of elements(read('xl/workbook.xml'),'sheet')){
    const id=Array.from(sheet.attributes).find(a=>a.localName==='id')?.value
    const rel=rels.find(r=>r.getAttribute('Id')===id)
    const target=rel?.getAttribute('Target')
    if(!target||rel?.getAttribute('TargetMode')==='External')continue
    const path=target.startsWith('/')?target.slice(1):'xl/'+target
    if(!path.startsWith('xl/worksheets/'))continue
    sheets.push(sheetData(sheet.getAttribute('name')??'Sheet',read(path),strings))
  }
  if(!sheets.length)throw Error('No sheets')
  return sheets
}
