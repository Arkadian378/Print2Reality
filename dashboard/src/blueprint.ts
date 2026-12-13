import * as T from 'three'

// A second pass over the instrument. Share the original vertices and world
// transforms so moving parts stay attached when the operator orbits the view.
export function makeBlueprint(model:T.Scene, ground:T.Mesh, target:T.Group){
  const drawing=new T.Scene()
  drawing.background=new T.Color(0x07121f)
  const fog=drawing.fog=new T.Fog(0x07121f,19,48)
  const face=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 n;
      void main(){
        n = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 n;
      void main(){
        vec3 N = normalize(n);
        float rim = pow(1. - abs(N.z), 3.);
        vec3 base = vec3(.034,.083,.15) + max(N.y,0.) * vec3(.028,.062,.093);
        gl_FragColor = vec4(base + rim * vec3(.16,.33,.41), 1.);
      }`,
    polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1
  })
  const line=new T.LineBasicMaterial({color:0x83ceff,transparent:true,opacity:.64,depthWrite:false})
  const grid=new T.GridHelper(90,100,0x356280,0x1d3b55)
  grid.position.y=.018
  drawing.add(grid)
  const cache=new Map<T.BufferGeometry,T.BufferGeometry>()
  const parts:{mesh:T.Mesh,edges:T.LineSegments,source:T.Mesh}[]=[]
  model.traverse(o=>{
    if(!(o instanceof T.Mesh)||o===ground||o.parent===target)return
    const geometry=o.geometry
    let outline=cache.get(geometry)
    if(!outline){
      if(geometry instanceof T.SphereGeometry){
        // A sparse latitude/longitude cage keeps the rolling ball readable.
        const cage=new T.SphereGeometry(geometry.parameters.radius,14,9)
        const edges:number[]=[]
        const pos=cage.getAttribute('position')
        for(let i=0;i<pos.count;i++){
          for(const j of [i%15===14?-1:i+1,i+15]){
            if(j>=0 && j<pos.count)edges.push(pos.getX(i),pos.getY(i),pos.getZ(i),pos.getX(j),pos.getY(j),pos.getZ(j))
          }
        }
        outline=new T.BufferGeometry()
        outline.setAttribute('position',new T.Float32BufferAttribute(edges,3))
        cage.dispose()
      }else{
        outline=new T.EdgesGeometry(geometry,14)
      }
      cache.set(geometry,outline)
    }
    const mesh=new T.Mesh(geometry,face)
    const edges=new T.LineSegments(outline,line)
    mesh.matrixAutoUpdate=edges.matrixAutoUpdate=false
    drawing.add(mesh,edges)
    parts.push({mesh,edges,source:o})
  })
  const view=new T.PerspectiveCamera()
  const focus=new T.Vector3(0,1.19,0)
  const direction=new T.Vector3()
  function render(renderer:T.WebGLRenderer,camera:T.PerspectiveCamera,from:T.PerspectiveCamera,progress:number){
    model.updateMatrixWorld()
    for(const {mesh,edges,source} of parts){
      mesh.matrix.copy(source.matrixWorld)
      edges.matrix.copy(source.matrixWorld)
    }
    view.copy(camera)
    // Interpolate the orbit, not the pixels. Ease a little closer in transit.
    view.quaternion.slerpQuaternions(from.quaternion,camera.quaternion,progress)
    const radius=T.MathUtils.lerp(from.position.distanceTo(focus),camera.position.distanceTo(focus),progress)
    direction.set(0,0,1).applyQuaternion(view.quaternion)
    const r=radius*(1-.085*Math.sin(Math.PI*progress))
    view.position.copy(focus).addScaledVector(direction,r)
    fog.near=r+4
    fog.far=r+22
    renderer.render(drawing,view)
  }
  return {render,dispose(){
    for(const shape of cache.values())shape.dispose()
    grid.dispose()
    line.dispose()
    face.dispose()
  }}
}
