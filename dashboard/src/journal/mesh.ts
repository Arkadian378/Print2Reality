import {Vector3} from 'three'
import {STLLoader} from 'three/addons/loaders/STLLoader.js'

export const maxMeshSize=32*1024*1024
export function parseMesh(data:ArrayBuffer){
  if(data.byteLength<84||data.byteLength>maxMeshSize)throw Error('Unsupported file size')
  const count=new DataView(data).getUint32(80,true)
  const binary=84+50*count===data.byteLength
  if(!binary){
    const header=String.fromCharCode(...new Uint8Array(data,0,9))
    if(!header.includes('solid'))throw Error('Invalid header')
  }
  const geometry=new STLLoader().parse(data)
  const vertices=geometry.getAttribute('position')
  if(!vertices.count||vertices.count%3||!vertices.array.every(Number.isFinite)){
    geometry.dispose()
    throw Error('Invalid triangles')
  }
  geometry.computeBoundingBox()
  const size=geometry.boundingBox!.getSize(new Vector3())
  const scale=Math.max(...size.toArray())
  if(!(scale>0)){geometry.dispose();throw Error('Empty bounds')}
  geometry.center()
  geometry.scale(1/scale,1/scale,1/scale)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return {geometry,size:size.toArray(),triangles:vertices.count/3}
}
