import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {maxMeshSize,parseMesh} from '../journal/mesh'
import type {Library} from '../journal/library'

export function gallery(canvas:HTMLCanvasElement,book:Library,pick:(index:number)=>void){
  const renderer=new T.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(1.6,window.devicePixelRatio))
  renderer.toneMapping=T.ACESFilmicToneMapping
  const scene=new T.Scene()
  scene.background=new T.Color(0x100e0d)
  const camera=new T.PerspectiveCamera(42,1,.05,180)
  const controls=new OrbitControls(camera,canvas)
  controls.minDistance=2;controls.maxDistance=60;controls.maxPolarAngle=1.53
  const projects=book.projects
  const columns=Math.min(4,Math.ceil(Math.sqrt(projects.length)))
  const rows=Math.ceil(projects.length/columns)
  const w=columns*6+5,d=rows*5+5
  const bronze=new T.MeshStandardMaterial({color:0xc79552,metalness:.48,roughness:.36})
  const walnut=new T.MeshStandardMaterial({color:0x71442b,roughness:.57})
  const iron=new T.MeshStandardMaterial({color:0x353330,metalness:.24})
  const floor=new T.MeshStandardMaterial({color:0x232222})
  const glow=new T.MeshBasicMaterial({color:0xffdd9b})
  const teal=new T.MeshBasicMaterial({color:0x82e2d2})
  const cube=new T.BoxGeometry()
  const textures:T.Texture[]=[]
  function part(parent:T.Object3D,g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number){
    const mesh=new T.Mesh(g,m)
    mesh.position.set(x,y,z);parent.add(mesh)
    return mesh
  }
  function box(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,a:number,b:number,c:number){
    const mesh=part(parent,cube,m,x,y,z)
    mesh.scale.set(a,b,c)
    return mesh
  }
  box(scene,floor,0,-.12,0,w,.2,d)
  const grid=new T.GridHelper(Math.max(w,d),Math.round(Math.max(w,d)),0x715235,0x423932)
  scene.add(grid)
  box(scene,iron,0,3,-d/2,w,6,.18)
  for(let i=0;i<w;i++){
    box(scene,walnut,i-w/2+.5,3,-d/2+.12,.8,6,.15)
    if(i%3===0)box(scene,glow,i-w/2+.5,3,-d/2+.23,.034,4,.02)
  }
  scene.add(new T.HemisphereLight(0xffefd5,0x8e6651,1.7))
  const sun=new T.DirectionalLight(0xffdcac,2.4)
  sun.position.set(3,8,6);scene.add(sun)
  const rim=new T.DirectionalLight(0x81d0fc,2)
  rim.position.set(-5,5,-5);scene.add(rim)
  const benches=projects.map((p,i)=>{
    const g=new T.Group()
    g.position.set((i%columns-(columns-1)/2)*6,0,((rows-1)/2-Math.floor(i/columns))*5)
    scene.add(g)
    for(const x of [-1.76,1.76])for(const z of [-.8,.8]){
      box(g,iron,x,.68,z,.18,1.36,.18)
      box(g,bronze,x,.13,z,.22,.15,.22)
    }
    box(g,walnut,0,1.4,0,4.2,.22,2.1)
    box(g,bronze,0,1.27,0,4.22,.04,2.12)
    box(g,iron,0,1.55,0,3.8,.08,1.7)
    box(g,bronze,0,1.6,0,3.8,.02,1.71)
    const lamp=part(g,new T.CylinderGeometry(.28,.65,.36,32),iron,0,4.65,0)
    part(lamp,new T.CylinderGeometry(.6,.6,.03,32),glow,0,-.19,0)
    box(g,bronze,0,5.25,0,.03,1,.03)
    const label=document.createElement('canvas')
    label.width=768;label.height=96
    const ctx=label.getContext('2d')!
    ctx.fillStyle='#211c17';ctx.fillRect(0,0,768,96)
    ctx.fillStyle='#ffdc96';ctx.textAlign='center';ctx.font='bold 46px monospace'
    ctx.fillText(p.serial+'  /  '+p.name,384,63,730)
    const texture=new T.CanvasTexture(label)
    texture.colorSpace=T.SRGBColorSpace;textures.push(texture)
    part(g,new T.PlaneGeometry(3.8,.48),new T.MeshBasicMaterial({map:texture}),0,1.15,1.08)
    const marker=box(g,teal,0,.88,1.08,3.75,.025,.02)
    marker.visible=false
    const concept=new T.Group()
    g.add(concept)
    if(p.id==='rolllab'){
      box(concept,walnut,0,1.72,0,3,.16,.78)
      box(concept,bronze,0,2.07,0,.36,.68,.48)
      box(concept,bronze,0,2.45,0,3.55,.14,.4).rotation.z=.08
      part(concept,new T.SphereGeometry(.18,24,16),teal,.68,2.75,0)
    }else{
      const ring=part(concept,new T.TorusGeometry(.61,.04,8,48),bronze,0,2.39,0)
      ring.rotation.y=.3
      part(concept,new T.IcosahedronGeometry(.42),new T.MeshBasicMaterial({color:0x79d9be,wireframe:true}),0,2.39,0)
    }
    const path=book.notes.filter(n=>n.project===p.id).flatMap(n=>n.attachments).find(key=>/\.stl$/i.test(key)&&book.files.has(key))
    return {g,marker,concept,file:path?book.files.get(path):undefined,loaded:false}
  })
  let active=true,frame=0,selected=-1
  const spotlight=new T.PointLight(0xffcf88,12,6)
  scene.add(spotlight)
  function draw(){renderer.render(scene,camera)}
  function focus(index:number){
    selected=index
    const bench=benches[index]
    for(const b of benches)b.marker.visible=b===bench
    spotlight.visible=!!bench
    if(bench)spotlight.position.copy(bench.g.position).add(new T.Vector3(0,4,0))
    const target=bench?bench.g.position.clone().add(new T.Vector3(0,2.18,0)):new T.Vector3(0,1.45,0)
    const end=bench?new T.Vector3(1.35,1.35,Math.max(5.3,6/camera.aspect)):
      new T.Vector3(.26,.65,1).multiplyScalar(Math.max(d,w/camera.aspect)*1.25)
    end.add(target)
    const from=camera.position.clone(),start=controls.target.clone(),now=performance.now()
    const instant=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    cancelAnimationFrame(frame)
    function animate(t:number){
      const f=instant?1:Math.min(1,(t-now)/850)
      const smooth=f*f*(3-2*f)
      controls.target.lerpVectors(start,target,smooth)
      camera.position.lerpVectors(from,end,smooth)
      controls.update();draw()
      if(f<1)frame=requestAnimationFrame(animate)
    }
    animate(now)
    if(bench?.file&&!bench.loaded&&bench.file.size<=maxMeshSize){
      bench.loaded=true
      void bench.file.arrayBuffer().then(buffer=>{
        if(!active)return
        const {geometry}=parseMesh(buffer)
        const mesh=part(bench.g,geometry,bronze,0,2.4,0)
        mesh.rotation.x=-Math.PI/2;mesh.scale.setScalar(1.55)
        bench.concept.visible=false
        draw()
      }).catch(()=>{bench.loaded=false})
    }
  }
  function fit(){
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height)return
    renderer.setSize(width,height,false)
    camera.aspect=width/height;camera.updateProjectionMatrix()
    focus(selected)
  }
  let down=[0,0]
  function press(e:PointerEvent){down=[e.clientX,e.clientY];cancelAnimationFrame(frame)}
  function click(e:MouseEvent){
    if(Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return
    const b=canvas.getBoundingClientRect()
    const ray=new T.Raycaster()
    ray.setFromCamera(new T.Vector2((e.clientX-b.left)*2/b.width-1,1-(e.clientY-b.top)*2/b.height),camera)
    let o:T.Object3D|undefined=ray.intersectObjects(benches.map(b=>b.g),true)[0]?.object
    while(o?.parent&&o.parent!==scene)o=o.parent
    const i=benches.findIndex(b=>b.g===o)
    if(i>=0)pick(i)
  }
  camera.position.set(0,6,16)
  controls.addEventListener('change',draw)
  const observer=new ResizeObserver(fit)
  observer.observe(canvas)
  canvas.addEventListener('pointerdown',press)
  canvas.addEventListener('click',click)
  fit()
  return {focus,dispose(){
    active=false;cancelAnimationFrame(frame);observer.disconnect()
    canvas.removeEventListener('pointerdown',press);canvas.removeEventListener('click',click)
    controls.dispose()
    const resources=new Set<T.BufferGeometry|T.Material>([bronze,iron,glow,walnut,floor,teal])
    scene.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.GridHelper){resources.add(o.geometry);resources.add(o.material)}})
    resources.forEach(r=>r.dispose());textures.forEach(t=>t.dispose());renderer.dispose()
  }}
}
