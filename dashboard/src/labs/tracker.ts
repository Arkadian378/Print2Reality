export const orange={from:8,to:44,saturation:55,value:45,min:30}
export type Pixel={x:number,y:number}
export function project(point:Pixel,a:Pixel,b:Pixel,span:number){
  const dx=b.x-a.x,dy=b.y-a.y
  if(span<=0||dx*dx+dy*dy<16)return
  return (((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy)-.5)*span
}

// Threshold in HSV, then keep the largest 4-connected component.
export function detect(pixels:Uint8ClampedArray,w:number,limits:typeof orange){
  const n=pixels.length/4
  const flags=new Uint8Array(n),queue=new Int32Array(n)
  let total=0
  for(let i=0;i<n;i++){
    const j=i*4,r=pixels[j],g=pixels[j+1],b=pixels[j+2]
    const max=Math.max(r,g,b),delta=max-Math.min(r,g,b)
    const h=delta?(360+60*(max===r?(g-b)/delta:max===g?2+(b-r)/delta:4+(r-g)/delta))%360:0
    const inRange=limits.from<=limits.to?h>=limits.from&&h<=limits.to:h>=limits.from||h<=limits.to
    const match=max>0&&inRange&&delta*100>=max*limits.saturation&&max*100>=limits.value*255
    if(match){flags[i]=1;total++}
    pixels[j]=pixels[j+1]=pixels[j+2]=match?255:0
  }
  let best:{x:number,y:number,area:number,score:number}|undefined
  let count=0
  function visit(index:number){
    if(flags[index]===1){flags[index]=2;queue[count++]=index}
  }
  for(let i=0;i<n;i++){
    if(flags[i]!==1)continue
    count=0
    visit(i)
    let sumX=0,sumY=0
    for(let k=0;k<count;k++){
      const index=queue[k],x=index%w
      sumX+=x;sumY+=Math.floor(index/w)
      if(x>0)visit(index-1)
      if(x<w-1)visit(index+1)
      visit(index-w);visit(index+w)
    }
    if(count>=limits.min&&count>(best?.area??0))best={x:sumX/count,y:sumY/count,area:count,score:count/total}
  }
  return best
}
