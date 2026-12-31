import test from 'node:test'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {readFileSync} from 'node:fs'

// Exercise actual Three.js transforms, geometry and picking without a GPU.
test('Exploded assembly keeps six selectable groups and returns to its assembled pose',async()=>{
  const text=readFileSync('src/scene.ts','utf8')
    .replace('new T.WebGLRenderer','new Renderer')
    .replace('new T.PMREMGenerator','new Environment')
  const bundle=buildSync({stdin:{contents:text,loader:'ts',resolveDir:'src'},bundle:true,format:'esm',write:false})
  const drawing={
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){},
    createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),
    fillRect(){},strokeRect(){},fillText(){}
  }
  const canvas={style:{},clientWidth:960,clientHeight:480,addEventListener(){},removeEventListener(){},
    getRootNode:()=>canvas,getContext:()=>drawing}
  canvas.ownerDocument=canvas
  let scene,camera,frames=0
  globalThis.window={devicePixelRatio:1}
  globalThis.document={createElement:()=>canvas}
  globalThis.ResizeObserver=class{observe(){} disconnect(){}}
  globalThis.Renderer=class{
    shadowMap={}
    setPixelRatio(){}
    setSize(){}
    render(s,c){frames++;scene=s;camera=c;s.updateMatrixWorld();c.updateMatrixWorld()}
    dispose(){}
  }
  globalThis.Environment=class{fromScene(){return {dispose(){}}} dispose(){}}
  const {createScene}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
  const rig=createScene(canvas)
  rig.show({angle:0,position:0,target:0})
  const assembly=rig.assembly()
  const outline=scene.children.at(-1)
  const origins=scene.children.slice(0,-1).map(o=>o.position.clone())
  for(let id=0;id<6;id++){
    assembly.explode(.8,id)
    assert.equal(outline.box.isEmpty(),false)
    const centre=outline.box.min.clone().lerp(outline.box.max,.5).project(camera)
    assert.ok(Number.isFinite(centre.x+centre.y))
    if(id===5)assert.equal(assembly.pick(centre.x,centre.y),id)
  }
  assembly.explode(0,0)
  assert.deepEqual(scene.children.slice(0,-1).map(o=>o.position),origins)
  assembly.dispose()
  const overlays=rig.analysis()
  overlays.update({xray:true,ghost:{position:-10,angle:3},values:[0,.8,-1,1]})
  for(const plan of [true,false]){
    frames=0
    rig.present(()=>{
      rig.orbit(plan?.5:1.5)
      rig.show({angle:2,position:72,target:30})
      overlays.update({xray:false,ghost:{position:10,angle:2},values:[]})
    },plan)
    assert.equal(frames,1)
    rig.fit()
    assert.equal(frames,2)
  }
  overlays.dispose()
  rig.orbit(1)
  rig.front()
  rig.show({angle:8,position:124,target:0})
  rig.plan()
  rig.dispose()
})

test('Gallery can focus a project, return to overview and release its scene',async()=>{
  const text=readFileSync('src/labs/galleryScene.ts','utf8').replace('new T.WebGLRenderer','new Renderer')
  const bundle=buildSync({stdin:{contents:text,loader:'ts',resolveDir:'src/labs'},bundle:true,format:'esm',write:false})
  const canvas={style:{},clientWidth:960,clientHeight:480,addEventListener(){},removeEventListener(){},
    getRootNode:()=>canvas,getContext:()=>({fillRect(){},fillText(){}})}
  canvas.ownerDocument=canvas
  globalThis.window={devicePixelRatio:1,matchMedia:()=>({matches:true})}
  globalThis.document={createElement:()=>canvas}
  globalThis.ResizeObserver=class{observe(){} disconnect(){}}
  globalThis.cancelAnimationFrame=()=>{}
  let frames=0
  globalThis.Renderer=class{
    setPixelRatio(){}
    setSize(){}
    render(s,c){frames++;s.updateMatrixWorld();c.updateMatrixWorld()}
    dispose(){}
  }
  const {gallery}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
  const view=gallery(canvas,{projects:[{id:'rolllab'},{id:'other'}],notes:[]},()=>{})
  view.focus(0);view.focus(1);view.focus(-1);view.dispose()
  assert.ok(frames>=4)
})
