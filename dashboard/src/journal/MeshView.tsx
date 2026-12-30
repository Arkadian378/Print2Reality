import {useEffect,useRef,useState} from 'react'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {maxMeshSize,parseMesh} from './mesh'

function mount(canvas:HTMLCanvasElement,geometry:T.BufferGeometry){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(2,window.devicePixelRatio))
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(36,1,.01,100)
  const controls=new OrbitControls(camera,canvas)
  controls.enablePan=false
  controls.minDistance=.2
  controls.maxDistance=12
  const material=new T.MeshStandardMaterial({color:0xd9a25d,metalness:.35,roughness:.5,side:T.DoubleSide})
  const part=new T.Mesh(geometry,material)
  part.rotation.x=-Math.PI/2
  const key=new T.DirectionalLight(0xffefd7,2.4)
  key.position.set(3,5,4)
  const rim=new T.DirectionalLight(0x9fe5ff,2.1)
  rim.position.set(-2,1,-2)
  scene.add(part,key,rim,new T.HemisphereLight(0xfff8ea,0x76513f,1.4))
  function draw(){renderer.render(scene,camera)}
  function reset(){
    const radius=geometry.boundingSphere!.radius
    const halfAngle=Math.atan(Math.tan(Math.PI/10)*Math.min(camera.aspect,1))
    camera.position.set(1,.8,1.4).setLength(radius*1.12/Math.sin(halfAngle))
    controls.update()
    draw()
  }
  function fit(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    reset()
  }
  const observer=new ResizeObserver(fit)
  controls.addEventListener('change',draw)
  observer.observe(canvas)
  fit()
  return {reset,wire(enabled:boolean){material.wireframe=enabled;draw()},dispose(){
    observer.disconnect()
    controls.removeEventListener('change',draw)
    controls.dispose()
    material.dispose()
    renderer.dispose()
  }}
}

export function MeshView({file}:{file:File}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const viewer=useRef<ReturnType<typeof mount>|null>(null)
  const [wire,toggle]=useState(false)
  const [metadata,set]=useState('')
  const [error,fail]=useState('')
  useEffect(()=>{
    let active=true
    let mesh:ReturnType<typeof parseMesh>|undefined
    toggle(false);fail('');set('')
    async function open(){
      if(file.size>maxMeshSize){fail('Preview limited to 32 MiB.');return}
      const buffer=await file.arrayBuffer()
      if(!active)return
      mesh=parseMesh(buffer)
      set(mesh.triangles.toLocaleString('en')+' triangles · X × Y × Z　'+mesh.size.map(n=>Number(n.toPrecision(6))).join(' × ')+' · file units')
      viewer.current=mount(canvas.current!,mesh.geometry)
    }
    open().catch(()=>{if(active)fail(mesh?'3D preview requires WebGL.':'Unable to read this STL.')})
    return ()=>{
      active=false
      viewer.current?.dispose()
      viewer.current=null
      mesh?.geometry.dispose()
    }
  },[file])
  return <section className="jMesh">
    {error?<p role="alert">{error}</p>:<>
      <canvas ref={canvas} aria-label="STL preview. Drag to orbit and scroll to zoom."/>
      <div className="jActions">
        <button onClick={()=>viewer.current?.reset()}>Reset view</button>
        <button aria-pressed={wire} onClick={()=>{toggle(!wire);viewer.current?.wire(!wire)}}>Wireframe</button>
      </div>
    </>}
    <small>{metadata||(!error&&'Reading mesh…')}</small>
  </section>
}
