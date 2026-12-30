import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'

const folder='node_modules/.screenshots'
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  page.setDefaultTimeout(8000)
  page.on('pageerror',error=>errors.push(error.message))
  // Supply an in-memory folder. Never open a real notebook in visual tests.
  await page.addInitScript(()=>{
    const file=(name,text)=>({kind:'file',name,getFile:async()=>new File([text],name,{lastModified:1})})
    const index=file('journal.json',JSON.stringify({folders:{notes:{project:'rolllab'}}}))
    const note=file('note.md','# 2026-01-01 · Sample entry\n\nReview the first prototype.')
    window.showDirectoryPicker=async()=>({
      queryPermission:async()=>'granted',
      getFileHandle:async()=>index,
      async *values(){yield {kind:'directory',name:'notes',async *values(){yield note}}}
    })
  })
  const button=name=>page.getByRole('button',{name,exact:true})
  const url=new URL('../dist/index.html#journal',import.meta.url)
  await page.goto(url.href)
  await button('Open notebook').click()
  await button('Disconnect notebook').waitFor()
  for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:width<500?844:960})
    for(const view of ['Overview','Roadmap','Journey','Research','Costs','Manufacturing','Archive','Timeline']){
      await page.locator('.jTabs').getByRole('button',{name:view,exact:true}).click()
      if(view==='Overview'){
        await page.locator('.jPlate canvas:first-child, .jPlate .schematic').first().waitFor()
        if(await button('Blueprint').count()){
          await button('Blueprint').click()
          await page.screenshot({path:folder+'/'+width+'-blueprint.png'})
          await button('Model').click()
        }
      }
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)
      assert.ok(overflow<=1,view+' overflows at '+width+'px by '+overflow+'px')
      await page.screenshot({path:folder+'/'+width+'-'+view+'.png',fullPage:true})
    }
    await button('Search all projects').click()
    await page.getByRole('searchbox',{name:'Search all projects'}).fill('prototype')
    await page.locator('.jSearch .jLink').filter({hasText:'Sample entry'}).click()
    await page.getByRole('dialog',{name:'Sample entry'}).waitFor()
    await button('Close reader').click()
  }
  await button('Disconnect notebook').click()
  await button('Open notebook').waitFor()
  assert.deepEqual(errors,[])
  console.log('Journal screenshots saved to '+folder)
}finally{await browser.close()}
