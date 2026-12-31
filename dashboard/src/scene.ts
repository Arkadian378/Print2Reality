import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type {Sample} from './model'
import {makeBlueprint} from './blueprint'

// A procedural walnut veneer. Layered, warped fibres run along the chassis.
function walnut() {
  const canvas = document.createElement('canvas')
  canvas.width=1024
  canvas.height=256
  const ctx=canvas.getContext('2d')!
  const pixels=ctx.createImageData(1024,256)
  let seed=879
  function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
  const noise=Array.from({length:1024},rand)
  for(let y=0;y<256;y++) for(let x=0;x<1024;x++){
    const g=y+13*Math.sin(x*.006+y*.021)+4*Math.sin(x*.017+y*.063)+1.5*Math.sin(x*.037+y*.07)
    const f=.8+.15*Math.sin(g*.22)+.04*Math.cos(g*.92)+.14*(rand()-.5)
      +.26*(noise[Math.floor(2*g+1024)%1024]-.5)+.055*Math.sin(g*3.5)
    pixels.data.set([113*f,55*f,27*f,255],(y*1024+x)*4)
  }
  ctx.putImageData(pixels,0,0)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function createScene(canvas:HTMLCanvasElement, readout?:HTMLDivElement | null) {
  const bench=readout===null
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,bench?1.25:1.8))
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.05
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const scene=new T.Scene()
  const studio=new RoomEnvironment()
  const pmrem=new T.PMREMGenerator(renderer)
  const environment=pmrem.fromScene(studio,0.025)
  scene.environment=environment.texture
  scene.environmentIntensity=.8
  studio.dispose()
  pmrem.dispose()

  const camera=new T.PerspectiveCamera(26,1,.1,95)
  const controls=new OrbitControls(camera,canvas)
  controls.enabled=!bench
  controls.enablePan=false
  controls.minPolarAngle=.16
  controls.maxPolarAngle=Math.PI/2-.015
  controls.target.set(0,1.19,0)
  controls.zoomToCursor=false
  let distance=0
  function home(){
    const offset=bench?new T.Vector3(-3.2,9.3,12):new T.Vector3(4.9,5.25,12.7)
    camera.position.copy(controls.target).add(offset.setLength(distance))
    controls.update()
  }
  function fit(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    renderer.setSize(w,h,false)
    const previous=distance
    distance=bench?Math.max(14.8,27/camera.aspect):Math.max(12.5,26.8/camera.aspect)
    controls.minDistance=distance*.47
    controls.maxDistance=distance*2
    batching=true
    if(!previous) home()
    else camera.position.sub(controls.target).multiplyScalar(distance/previous).add(controls.target)
    controls.update()
    batching=false
    if(shot)present(shot,technical)
    else draw()
  }
  const key=new T.DirectionalLight(bench?0xe9f3ff:0xffe6c1,bench?2.8:2.1)
  key.position.set(-4,8,4)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-7,right:7,bottom:-7,top:7,near:.5,far:25})
  key.shadow.normalBias=.012
  const rim=new T.DirectionalLight(bench?0xb7d2f3:0xffbf73,1.85)
  rim.position.set(1,4,-6)
  scene.add(key,rim,new T.HemisphereLight(0xffe7ce,0x645046,.42))

  const metal=(color:number,metalness=.7,roughness=.29)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const brass=metal(0xd7a35a,.91,.32), dark=metal(0x232425,.72,.39), black=metal(0x121418,.42,.46)
  const nickel=metal(0xbab9b4,.91,.24),bronze=metal(0x8e5525),rubber=metal(0x191817,.05,.79)
  const gold=metal(0xffad31,.92,.105)
  const map=walnut()
  const wood=new T.MeshStandardMaterial({map,roughness:.43,bumpMap:map,bumpScale:.001})
  const glow=new T.MeshBasicMaterial({color:0x64ffdf,toneMapped:false})
  const lamp=new T.MeshBasicMaterial({color:0xffb03e,toneMapped:false})
  const haze=document.createElement('canvas')
  haze.width=haze.height=128
  const halo=haze.getContext('2d')!
  const fade=halo.createRadialGradient(64,64,0,64,64,64)
  fade.addColorStop(0,'#ffffffaa')
  fade.addColorStop(.24,'#ffffff4a')
  fade.addColorStop(1,'#ffffff00')
  halo.fillStyle=fade
  halo.fillRect(0,0,128,128)
  const spriteMap=new T.CanvasTexture(haze)
  function bloom(parent:T.Object3D,x:number,y:number,z:number,size:number,color:number) {
    const sprite=new T.Sprite(new T.SpriteMaterial({map:spriteMap,color,transparent:true,
      blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}))
    sprite.scale.setScalar(size)
    sprite.position.set(x,y,z)
    parent.add(sprite)
  }
  const shapeCache=new Map<string,T.BufferGeometry>()
  function shape(id:string,make:()=>T.BufferGeometry){
    if(!shapeCache.has(id))shapeCache.set(id,make())
    return shapeCache.get(id)!
  }
  function mesh(parent:T.Object3D,geometry:T.BufferGeometry,material:T.Material,x:number,y:number,z:number){
    const part=new T.Mesh(geometry,material)
    part.position.set(x,y,z)
    part.castShadow=true
    part.receiveShadow=true
    parent.add(part)
    return part
  }
  function box(p:T.Object3D,m:T.Material,w:number,h:number,d:number,x:number,y:number,z:number,r=.02){
    return mesh(p,shape([w,h,d,r].join(),()=>r?new RoundedBoxGeometry(w,h,d,2,r):new T.BoxGeometry(w,h,d)),m,x,y,z)
  }
  function pin(p:T.Object3D,m:T.Material,r:number,h:number,x:number,y:number,z:number,front=false,sides=40){
    const part=mesh(p,shape('c'+[r,h,sides].join(),()=>new T.CylinderGeometry(r,r,h,sides)),m,x,y,z)
    if(front)part.rotation.x=Math.PI/2
    return part
  }
  function bolt(p:T.Object3D,x:number,y:number,z:number,r=.065){
    pin(p,nickel,r,.036,x,y,z,true)
    pin(p,black,r*.55,.039,x,y,z,true,6)
  }
  function rod(p:T.Object3D,m:T.Material,r:number,a:T.Vector3,b:T.Vector3){
    const v=b.clone().sub(a)
    const center=a.clone().lerp(b,.5)
    const part=pin(p,m,r,v.length(),center.x,center.y,center.z)
    part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())
    return part
  }
  function cable(points:number[][],color:number){
    const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
    mesh(scene,new T.TubeGeometry(path,45,.027,8),metal(color,.2,.44),0,0,0)
  }
  const surface=bench?new T.MeshStandardMaterial({color:0x263936,roughness:.89})
    :new T.ShadowMaterial({opacity:.57})
  const shadow=mesh(scene,new T.PlaneGeometry(100,100),surface,0,.01,0)
  shadow.rotation.x=-Math.PI/2
  shadow.castShadow=false
  const grid=new T.GridHelper(54,90,bench?0x77968b:0xac8146,bench?0x77968b:0x9a784e)
  grid.position.y=.015
  grid.material.transparent=true
  grid.material.opacity=bench?.26:.13
  scene.add(grid)
  if(bench){
    // Registration marks and a graduated edge on the mock bench mat.
    const ink=metal(0x9ea797,0,.95)
    for(const x of [-5.4,5.4])for(const z of [-1.8,1.8]){
      box(scene,ink,.25,.005,.022,x,.019,z,0)
      box(scene,ink,.022,.005,.25,x,.019,z,0)
    }
    for(let i=-45;i<=45;i++){
      const length=i%5===0?.19:.09
      box(scene,ink,.012,.005,length,i*.12,.02,2.4-length/2,0)
    }
  }
  scene.fog=new T.FogExp2(0x15120e,.014)
  const boundaries=[scene.children.length]
  // Layered base with vibration isolators and inlaid face plate.
  for(const x of [-3.92,3.92]) for(const z of [-.79,.79]){
    pin(scene,rubber,.265,.17,x,.09,z)
    pin(scene,brass,.24,.055,x,.18,z)
    pin(scene,brass,.105,.02,x,.688,z)
    pin(scene,black,.058,.024,x,.69,z,false,6)
  }
  box(scene,black,8.84,.17,2.26,0,.255,0,.075)
  box(scene,brass,8.85,.04,2.27,0,.34,0)
  box(scene,wood,8.86,.33,2.28,0,.51,0,.075)
  box(scene,bronze,8.58,.03,2.08,0,.676,0)
  box(scene,dark,8.51,.045,2.01,0,.696,0)
  for(const x of [-4.18,4.18]){
    box(scene,brass,.17,.37,2.3,x,.505,0)
    bolt(scene,x,.51,1.16,.045)
  }
  for(const x of [-3.97,3.97])for(const z of [-.8,.8]){
    pin(scene,nickel,.085,.025,x,.73,z)
    pin(scene,black,.046,.026,x,.733,z,false,6)
  }
  const plaque=document.createElement('canvas')
  plaque.width=1024;plaque.height=112
  const pen=plaque.getContext('2d')!
  const patina=pen.createLinearGradient(0,0,920,112)
  patina.addColorStop(0,'#99652c')
  patina.addColorStop(.52,'#f1ce8b')
  patina.addColorStop(1,'#a57038')
  pen.fillStyle=patina
  pen.fillRect(0,0,1024,112)
  pen.strokeStyle='#4c2b19'
  pen.lineWidth=4
  pen.strokeRect(12,9,1000,94)
  pen.fillStyle='#24160b';pen.font='bold 72px monospace';pen.textAlign='center'
  pen.fillText('ROLLLAB  /  01',512,82,783)
  const lettering=new T.CanvasTexture(plaque)
  lettering.colorSpace=T.SRGBColorSpace
  lettering.anisotropy=4
  box(scene,bronze,2.27,.295,.04,-1.92,.51,1.15)
  mesh(scene,new T.PlaneGeometry(2.23,.27),new T.MeshBasicMaterial({map:lettering,toneMapped:false}),-1.92,.51,1.172)
  for(const x of [-2.91,-.93])bolt(scene,x,.51,1.18,.042)
  box(scene,black,1.38,.21,.03,2.77,.506,1.15)
  for(let i=0;i<9;i++){
    box(scene,i<6?lamp:bronze,.083,.11,.015,2.23+i*.135,.51,1.176,.008).rotation.z=-.29
  }
  for(const x of [2.26,2.51,2.80])bloom(scene,x,.51,1.21,.52,0xff790e)
  for(const x of [-3.6,3.6]){
    box(scene,lamp,.62,.025,.02,x,.286,1.135,.007)
    bloom(scene,x,.286,1.156,.54,0xff8a0c)
  }
  boundaries.push(scene.children.length)
  // Main bearing and pivot yoke.
  box(scene,black,1.46,.125,1.68,0,.78,0,.04)
  for(const z of [-.53,.53]){
    box(scene,brass,1.23,.1,.29,0,.86,z)
    for(const s of [-1,1]){
      rod(scene,brass,.127,new T.Vector3(.48*s,.9,z),new T.Vector3(.1*s,1.98,z))
      pin(scene,nickel,.072,.054,.49*s,.93,z)
    }
    pin(scene,dark,.37,.24,0,2,z,true)
    pin(scene,brass,.305,.27,0,2,z,true)
    pin(scene,black,.224,.28,0,2,z,true)
    pin(scene,nickel,.154,.30,0,2,z,true)
    pin(scene,brass,.1,.34,0,2,z,true,6)
  }
  pin(scene,nickel,.14,1.28,0,2,0,true)
  for(const z of [-.704,.704]){
    pin(scene,black,.046,.026,0,2,z,true,6)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      pin(scene,bronze,.019,.012,.265*Math.cos(a),2+.265*Math.sin(a),z*.95,true)
    }
  }
  boundaries.push(scene.children.length)
  // Servo, output shaft and connecting rod.
  box(scene,bronze,1.45,.09,1.22,2.72,.761,0)
  box(scene,black,1.23,.81,1.08,2.72,1.2,0,.06)
  box(scene,dark,1.25,.19,1.095,2.72,1.51,0)
  for(let i=0;i<9;i++)box(scene,dark,.04,.48,.06,2.26+.113*i,1.126,.552,.007)
  for(const x of [2.19,3.25])for(const y of [.91,1.49])bolt(scene,x,y,.564,.052)
  pin(scene,brass,.212,.18,2.57,1.34,.62,true)
  const arm=new T.Group()
  scene.add(arm)
  arm.position.set(2.57,1.34,.73)
  box(arm,brass,.8,.148,.085,.305,0,0,.04)
  bolt(arm,0,0,.055,.09)
  bolt(arm,.63,0,.06)
  const link=pin(scene,nickel,.042,.66,0,0,0)
  for(const [i,c] of [0xe29d26,0xb93815,0x262526].entries()){
    cable([[3.28,1.1+i*.086,.1],[3.77,.93,.12+i*.091],[3.55,.779,.72+i*.075],[1.28,.78,.7+i*.07],[.74,.77,.27]],c)
  }
  boundaries.push(scene.children.length)
  // Instrument housing and status LEDs.
  box(scene,black,1.65,.48,1.18,-2.83,.97,-.04,.075)
  box(scene,bronze,1.67,.045,1.2,-2.83,1.153,-.04)
  for(let i=0;i<11;i++)box(scene,dark,.061,.075,.84,-3.48+i*.13,1.232,-.06,.01)
  box(scene,dark,1.39,.24,.06,-2.83,.965,.561)
  for(let i=0;i<5;i++) box(scene,i===4?glow:lamp,.093,.069,.023,-3.32+i*.17,.97,.599,.01)
  bloom(scene,-3.1,.97,.64,.85,0xff8b10)
  bloom(scene,-2.64,.97,.64,.45,0x33ffdb)
  pin(scene,nickel,.094,.05,-2.34,.976,.617,true)
  cable([[-2.13,1.03,.12],[-1.85,.85,.6],[-1,.77,.77],[-.65,.76,.35]],0xba6928)

  boundaries.push(scene.children.length)
  const beam=new T.Group()
  beam.position.y=2
  scene.add(beam)
  box(beam,dark,10.06,.23,.79,0,0,0,.055)
  box(beam,wood,10.1,.24,.83,0,.166,0,.035)
  for(const s of [-1,1]){
    box(beam,brass,10.1,.046,.049,0,.271,.412*s,.01)
    box(beam,brass,10.04,.034,.045,0,-.071,.39*s,.008)
    rod(beam,nickel,.055,new T.Vector3(-4.99,.338,s*.199),new T.Vector3(4.99,.338,s*.199))
    box(beam,black,.28,.66,1.02,5*s,.182,0,.045)
    box(beam,brass,.093,.65,1.025,4.935*s,.182,0)
    bolt(beam,5*s,.195,.516,.088)
    box(beam,lamp,.082,.038,.71,4.937*s,.518,0)
    bloom(beam,4.937*s,.54,.24,.68,0xff8b10)
  }
  for(let i=-30;i<=30;i++){
    const major=i%5===0
    box(beam,major?brass:nickel,major?.023:.012,major?.127:.052,.012,i*.15,major?.183:.22,.421,0)
  }
  pin(beam,brass,.107,.38,3.2,0,.566,true)
  bolt(beam,3.2,0,.777,.078)
  const sphere=mesh(beam,new T.SphereGeometry(.373,64,40),gold,0,.717,0)
  const target=new T.Group()
  target.visible=!bench
  beam.add(target)
  const ring=mesh(target,new T.TorusGeometry(.396,.021,12,60),glow,0,.409,0)
  ring.rotation.x=Math.PI/2
  box(target,glow,.064,.42,.037,0,.11,.44,.009)
  const arrow=mesh(target,new T.ConeGeometry(.115,.19,4),glow,0,1.33,0)
  arrow.rotation.z=Math.PI
  bloom(target,0,.423,.406,.78,0x30efdb)
  bloom(target,0,1.34,.05,.47,0x40fecd)
  const light=new T.PointLight(0x38ffdf,.48,1.3)
  light.position.y=.6
  target.add(light)
  const tip=new T.Vector3(),end=new T.Vector3(),direction=new T.Vector3(),up=new T.Vector3(0,1,0)
  const projected=new T.Vector3()
  // Camera changes, overlays and sample updates belong to a single frame.
  let batching=false,technical=false
  let shot:(()=>void)|undefined
  function present(update:()=>void,blueprint=false){
    shot=update
    technical=blueprint
    batching=true
    try{update()}finally{batching=false}
    draw()
  }
  function draw(){
    if(batching)return
    if(technical){plan();return}
    renderer.render(scene,camera)
    if(readout && !readout.hidden){
      sphere.getWorldPosition(projected).project(camera)
      const x=(1+projected.x)*50,y=(1-projected.y)*50
      readout.style.left=x+'%'
      readout.style.top=y+'%'
      readout.classList.toggle('below',y<33)
      readout.classList.toggle('right',x<50)
    }
  }
  function show(s:Pick<Sample,'position'|'angle'|'target'>) {
    beam.rotation.z=-s.angle*Math.PI/180
    sphere.position.x=s.position*.03
    sphere.rotation.z=-sphere.position.x/.373
    target.position.x=s.target*.03
    end.set(3.2,0,.73).applyQuaternion(beam.quaternion).add(beam.position)
    // Close the linkage triangle with a fixed crank and connecting rod.
    direction.subVectors(end,arm.position)
    const d=direction.length()
    arm.rotation.z=Math.atan2(direction.y,direction.x)-Math.acos(T.MathUtils.clamp((d*d+.63**2-.66**2)/(2*d*.63),-1,1))
    tip.set(.63,0,0).applyQuaternion(arm.quaternion).add(arm.position)
    direction.subVectors(end,tip)
    link.position.lerpVectors(tip,end,.5)
    link.quaternion.setFromUnitVectors(up,direction.normalize())
    draw()
  }
  controls.addEventListener('change',draw)
  const observer=new ResizeObserver(fit)
  observer.observe(canvas)
  fit()
  let blueprint:ReturnType<typeof makeBlueprint>|undefined
  function plan(from=camera,progress=1){
    blueprint??=makeBlueprint(scene,shadow,target)
    blueprint.render(renderer,camera,from,progress)
    return canvas
  }
  // Presentation controls are opt-in. Component offsets start from the assembled pose.
  function orbit(azimuth:number){
    const offset=new T.Vector3(Math.sin(azimuth),.36,Math.cos(azimuth)).setLength(distance)
    camera.position.copy(controls.target).add(offset)
    controls.update()
  }
  function front(){
    camera.position.set(0,controls.target.y,distance)
    camera.lookAt(controls.target)
    controls.enabled=false
    grid.visible=false
    shadow.visible=false
    target.visible=false
    draw()
  }
  function assembly(){
    target.visible=false
    const parts=boundaries.map((start,i)=>scene.children.slice(start,boundaries[i+1]))
    parts.push([sphere])
    const offsets=[[0,-.8,0],[0,0,0],[1,.3,1],[-1,.3,1],[0,1.2,0],[0,1,0]]
    const origins=parts.map(group=>group.map(o=>o.position.clone()))
    const outline=new T.Box3Helper(new T.Box3(),0x75edcf)
    scene.add(outline)
    const meshes:T.Mesh[]=[]
    const ids=new Map<T.Object3D,number>()
    parts.forEach((group,i)=>group.forEach(root=>root.traverse(o=>{
      if(o instanceof T.Mesh&&o.parent!==target){
        if(!ids.has(o))meshes.push(o)
        ids.set(o,i)
      }
    })))
    function explode(amount:number,id:number){
      parts.forEach((group,i)=>group.forEach((o,j)=>{
        o.position.copy(origins[i][j]).addScaledVector(new T.Vector3(...offsets[i]),amount)
      }))
      scene.updateMatrixWorld()
      outline.box.makeEmpty()
      for(const o of meshes)if(ids.get(o)===id){
        o.geometry.computeBoundingBox()
        outline.box.union(o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld))
      }
      outline.box.expandByScalar(.07)
      draw()
    }
    function pick(x:number,y:number){
      const ray=new T.Raycaster()
      ray.setFromCamera(new T.Vector2(x,y),camera)
      return ids.get(ray.intersectObjects(meshes,false)[0]?.object)
    }
    return {explode,pick,dispose(){scene.remove(outline);outline.dispose()}}
  }
  function analysis(){
    const ghost=new T.Group()
    const tint=new T.MeshBasicMaterial({color:0x70dcff,transparent:true,opacity:.45,depthWrite:false})
    mesh(ghost,sphere.geometry,tint,0,.717,0)
    box(ghost,tint,10,.05,.38,0,.3,0)
    ghost.position.y=2
    scene.add(ghost)
    const arrows=[0x79d9be,0xefbe73,0xff8676,0xc0adff].map(color=>{
      const a=new T.ArrowHelper(new T.Vector3(1,0,0),new T.Vector3(),1,color)
      scene.add(a)
      return a
    })
    const shells=[wood,black,dark,bronze]
    let faded=false
    function xray(value:boolean){
      if(faded===value)return
      faded=value
      for(const m of shells){
        m.transparent=value;m.opacity=value?.16:1;m.depthWrite=!value;m.needsUpdate=true
      }
    }
    function update(input:{xray:boolean,ghost?:{angle:number,position:number},values:number[]}){
      xray(input.xray)
      target.visible=false
      ghost.visible=!!input.ghost
      if(input.ghost){
        ghost.rotation.z=-input.ghost.angle*Math.PI/180
        ghost.children[0].position.x=input.ghost.position*.03
      }
      if(input.values.length)sphere.getWorldPosition(projected)
      arrows.forEach((a,i)=>{
        const value=input.values[i]
        a.visible=!!value
        if(!value)return
        const axis=i===3?new T.Vector3(0,0,1):new T.Vector3(1,0,0).applyQuaternion(beam.quaternion)
        a.setDirection(axis.multiplyScalar(Math.sign(value)))
        a.position.copy(i===3?beam.position:projected)
        a.position.y+=i===3?0:.45+i*.22
        a.setLength(.16+1.6*Math.tanh(Math.abs(value)),.13,.09)
      })
      draw()
    }
    return {update,dispose(){
      xray(false);target.visible=true
      for(const a of arrows){scene.remove(a);a.dispose()}
      scene.remove(ghost);tint.dispose()
      ;(ghost.children[1] as T.Mesh).geometry.dispose()
    }}
  }
  return {present,show,home,fit,draw,plan,orbit,front,assembly,analysis,pose:()=>camera.clone(),dispose(){
    observer.disconnect()
    blueprint?.dispose()
    controls.dispose()
    scene.traverse(o=>{
      if(o instanceof T.Mesh || o instanceof T.GridHelper || o instanceof T.Sprite){
        o.geometry.dispose()
        o.material.dispose()
      }
    })
    key.shadow.dispose()
    lettering.dispose()
    spriteMap.dispose()
    map.dispose()
    environment.dispose()
    renderer.dispose()
  }}
}

