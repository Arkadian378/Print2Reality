import type {createScene} from './scene'
type Scene=ReturnType<typeof createScene>

// Video and SVG frames have no depth buffer. Extract contours just once,
// locally, without pretending to recover the geometry of the real apparatus.
function trace(plan:CanvasRenderingContext2D,source:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
  const pixels=source.getImageData(x,y,w,h)
  const {width,height,data}=pixels
  const luminance=new Uint8Array(width*height)
  for(let i=0;i<luminance.length;i++){
    const j=i*4
    luminance[i]=(data[j]+data[j+1]*2+data[j+2])/4
  }
  for(let i=0;i<luminance.length;i++){
    const j=i*4
    const edge=i>=width && i%width>0
      ? Math.min(1,(Math.abs(luminance[i]-luminance[i-1])+Math.abs(luminance[i]-luminance[i-width]))/82)
      : 0
    const shade=luminance[i]*.12
    data[j]=7+shade*.4+edge*145
    data[j+1]=18+shade+edge*188
    data[j+2]=31+shade*1.35+edge*214
    data[j+3]=255
  }
  plan.putImageData(pixels,x,y)
}

// One transient frame per side of a view change. Nothing leaves the page.
export function capture(stage:HTMLElement,simulation:Scene|null,bench:Scene|null){
  const frame=document.createElement('canvas')
  const width=frame.width=Math.min(1800,stage.clientWidth)
  const scale=width/stage.clientWidth
  frame.height=Math.round(stage.clientHeight*scale)
  const ctx=frame.getContext('2d')!
  const wire=document.createElement('canvas')
  wire.width=width
  wire.height=frame.height
  const plan=wire.getContext('2d')!
  plan.fillStyle='#07121f'
  plan.fillRect(0,0,width,wire.height)
  let orbit:Scene|null=null
  const origin=stage.getBoundingClientRect()
  const pending:Promise<void>[]=[]
  const updates:(()=>void)[]=[]
  const panes=stage.querySelectorAll<HTMLElement>('.pane:not([hidden])')
  for(const pane of panes){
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
      trace(plan,ctx,x,y,w,h)
    }else if(diagram){
      const bounds=diagram.getBoundingClientRect()
      const img=new Image()
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(diagram))
      pending.push(img.decode().then(()=>{
        ctx.drawImage(img,x,(bounds.top-origin.top)*scale,w,bounds.height*scale)
        if(frame.width)trace(plan,ctx,x,y,w,h)
      }).catch(()=>{}))
    }else if(model instanceof HTMLCanvasElement && model.width) {
      ctx.drawImage(model,x,y,w,h)
      const scene=pane.classList.contains('model')?simulation:bench
      if(scene){
        const refresh=()=>{
          plan.drawImage(scene.plan(),x,y,w,h)
          scene.draw()
        }
        refresh()
        updates.push(refresh)
        if(panes.length===1)orbit=scene
      }
    }
  }
  return {frame,wire,orbit,pose:orbit?.pose(),ready:Promise.all(pending),
    refresh:()=>updates.forEach(update=>update())}
}

type Frame=ReturnType<typeof capture>
const smooth=(t:number)=>{
  const p=Math.max(0,Math.min(1,t))
  return p*p*(3-2*p)
}

export function scan(layer:HTMLDivElement, previous:Frame, next:Frame){
  const canvas=document.createElement('canvas')
  const w=canvas.width=next.frame.width,h=canvas.height=next.frame.height
  const ctx=canvas.getContext('2d')!
  const tilt=h*.115
  let id=0,stopped=false,orbiting=false
  function restore(){
    if(orbiting)next.orbit?.draw()
    orbiting=false
  }
  function end(){
    if(stopped)return
    stopped=true
    cancelAnimationFrame(id)
    restore()
    canvas.remove()
    canvas.width=0
    previous.frame.width=next.frame.width=0
    previous.wire.width=next.wire.width=0
  }

  // A single oblique wave travels from the near edge towards the horizon.
  // The glow is added in screen space, independent of the source resolution.
  function sweep(source:Frame,progress:number,reveal:boolean){
    const y=h+40-progress*(h+tilt+80)
    const edge=reveal?0:h
    ctx.clearRect(0,0,w,h)
    if(!reveal)ctx.drawImage(source.frame,0,0,w,h)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(0,y)
    ctx.lineTo(w,y+tilt)
    ctx.lineTo(w,edge)
    ctx.lineTo(0,edge)
    ctx.clip()
    ctx.drawImage(source.wire,0,0,w,h)
    ctx.restore()
    const size=Math.max(26,h*.115)
    ctx.save()
    ctx.globalCompositeOperation='lighter'
    ctx.setTransform(1,tilt/w,0,1,0,y)
    const light=ctx.createLinearGradient(0,-size,0,size)
    for(const [at,color] of [
      [0,'#0065c000'],[.25,'#1177bc47'],[.46,'#42bfffad'],[.493,'#d7fcff'],
      [.515,'#a9eeff'],[.58,'#47b9f59e'],[.77,'#1379cf3b'],[1,'#005f9d00']
    ] as const)light.addColorStop(at,color)
    ctx.fillStyle=light
    ctx.fillRect(0,-size,w,2*size)
    ctx.restore()
  }

  function draw(start:number,now:number){
    const t=(now-start)/1340
    if(t>=1){end();return}
    if(t<.39){
      sweep(previous,t/.39,false)
    }else if(t<.68){
      const blend=smooth((t-.39)/.29)
      if(previous.pose && next.orbit){
        orbiting=true
        ctx.drawImage(next.orbit.plan(previous.pose,blend),0,0,w,h)
      }else{
        ctx.drawImage(previous.wire,0,0,w,h)
        ctx.globalAlpha=blend
        ctx.drawImage(next.wire,0,0,w,h)
        ctx.globalAlpha=1
      }
    }else{
      orbiting=false
      next.refresh()
      // The clear area reveals the current frame, even when the camera moves.
      sweep(next,(t-.68)/.32,true)
    }
    id=requestAnimationFrame(time=>draw(start,time))
  }
  layer.replaceChildren(canvas)
  ctx.drawImage(previous.frame,0,0,w,h)
  Promise.all([previous.ready,next.ready]).then(()=>{
    if(!stopped)id=requestAnimationFrame(time=>draw(time,time))
  })
  return end
}
