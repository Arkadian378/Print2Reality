// One transient frame per side of a view change. Nothing leaves the page.
export function capture(stage:HTMLElement){
  const frame=document.createElement('canvas')
  const width=frame.width=Math.min(1800,stage.clientWidth)
  const scale=width/stage.clientWidth
  frame.height=Math.round(stage.clientHeight*scale)
  const ctx=frame.getContext('2d')!
  const origin=stage.getBoundingClientRect()
  const pending:Promise<void>[]=[]
  for(const pane of stage.querySelectorAll<HTMLElement>('.pane:not([hidden])')){
    const rect=pane.getBoundingClientRect()
    const x=(rect.left-origin.left)*scale,y=(rect.top-origin.top)*scale
    const w=rect.width*scale,h=rect.height*scale
    const background=ctx.createRadialGradient(x+w*.48,y+h*.34,0,x+w*.48,y+h*.34,Math.max(w,h)*.61)
    background.addColorStop(0,'#493220')
    background.addColorStop(1,'#100f0e')
    ctx.fillStyle=background
    ctx.fillRect(x,y,w,h)
    const feed=pane.querySelector('video:not([hidden])') as HTMLVideoElement|null
    const model=pane.querySelector('canvas:not([hidden])')
    const diagram=pane.querySelector('svg.schematic')
    if(feed && feed.readyState>=2){
      const size=Math.min(w/feed.videoWidth,h/feed.videoHeight)
      const fw=feed.videoWidth*size,fh=feed.videoHeight*size
      ctx.fillStyle='#0c0c0b'
      ctx.fillRect(x,y,w,h)
      ctx.drawImage(feed,x+(w-fw)/2,y+(h-fh)/2,fw,fh)
    }else if(diagram){
      const bounds=diagram.getBoundingClientRect()
      const img=new Image()
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(diagram))
      pending.push(img.decode().then(()=>{
        ctx.drawImage(img,x,(bounds.top-origin.top)*scale,w,bounds.height*scale)
      }).catch(()=>{}))
    }else if(model instanceof HTMLCanvasElement && model.width) {
      ctx.drawImage(model,x,y,w,h)
    }
  }
  return {frame,ready:Promise.all(pending)}
}

type Frame=ReturnType<typeof capture>
export function scan(layer:HTMLDivElement, previous:Frame, next:Frame){
  const canvas=document.createElement('canvas')
  const w=canvas.width=next.frame.width,h=canvas.height=next.frame.height
  const ctx=canvas.getContext('2d')!
  let id=0,stopped=false
  const stripes=Math.max(42,Math.round(h/6))
  const bands=Array.from({length:stripes},(_,i)=>{
    const y=Math.round(i*h/stripes)
    const jitter=Math.sin(i*173.6)*.5+.5
    return {y,height:Math.round((i+1)*h/stripes)-y,
      lag: .28*i/stripes + jitter*.18,
      travel:(i%3===0?-1:1)*(.04+.19*jitter)*w}
  })
  function end(){
    stopped=true
    cancelAnimationFrame(id)
    canvas.remove()
    canvas.width=0
    previous.frame.width=next.frame.width=0
  }
  function draw(start:number,now:number){
    const t=Math.min(1,(now-start)/820)
    if(t>=1){end();return}
    ctx.fillStyle='#0c0b0a'
    ctx.fillRect(0,0,w,h)
    for(const b of bands){
      const u=Math.min(1,Math.max(0,(t-b.lag)/.54))
      // Each row shears away, collapses to a filament and rebuilds in reverse.
      const k=Math.sin(Math.PI*u)**3
      const source=u<.5?previous.frame:next.frame
      const dx=b.travel*k*(u<.5?1:-1)
      const thick=Math.max(1,b.height*(1-.82*k))
      ctx.globalAlpha=1-.5*k
      ctx.drawImage(source,0,b.y/h*source.height,source.width,b.height/h*source.height,
        dx,b.y+(b.height-thick)/2,w,thick)
      if(k>.07){
        ctx.globalAlpha=k*.86
        ctx.fillStyle=u<.5?'#eeb663':'#74e3ce'
        ctx.fillRect(w*(u<.5?u:1-u)+dx*1.6,b.y+b.height/2,dx*.85,1)
      }
    }
    ctx.globalAlpha=1
    canvas.style.opacity=String(Math.min(1,(1-t)*3.2))
    id=requestAnimationFrame(time=>draw(start,time))
  }
  layer.replaceChildren(canvas)
  ctx.drawImage(previous.frame,0,0,w,h)
  Promise.all([previous.ready,next.ready]).then(()=>{
    if(!stopped)id=requestAnimationFrame(time=>draw(time,time))
  })
  return end
}
