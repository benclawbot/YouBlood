import {drops,melt} from './liquid.mjs'

export const effects=['Blood Drops','Melt','Minimal','Spectrum','Orbit']
export const speeds={'Full motion':1,'Calm':.26,'Still':0}

// Advance on display time while playing. Media samples steer the clock and
// identify seeks, but a stalled sample can never hold back the animation.
export function playbackClock(){
 let last,media,phase=0,elapsed=0
 return function tick(now,time,playing,speed){
  const dt=last===undefined?0:Math.max(0,(now-last)/1000)
  last=now
  if(playing&&speed){
   let step=Math.min(.12,dt)
   if(time!==media){
    const drift=time-elapsed
    if(media===undefined||Math.abs(drift)>1.5){
     if(speed===1)phase+=drift
     elapsed=time
    }else step+=Math.max(-step*.25,Math.min(step*.25,drift*.1))
   }
   elapsed+=step
   phase+=step*speed
   media=time
  }
  return phase
 }
}

function sensor(ac){
 const analyser=ac.createAnalyser()
 analyser.fftSize=1024
 analyser.smoothingTimeConstant=.66
 const samples=new Uint8Array(analyser.frequencyBinCount)
 const bins=Array.from({length:80},(_,i)=>Math.min(samples.length-1,Math.round(Math.pow(320,i/79))))
 const bassBins=Math.max(2,Math.round(180*analyser.fftSize/ac.sampleRate))
 return {analyser,sample(data){
  analyser.getByteFrequencyData(samples)
  let bass=0,treble=0
  for(let i=0;i<80;i++){
   data[i]=samples[bins[i]]/255
   if(i>=44)treble+=data[i]/36
  }
  for(let i=1;i<=bassBins;i++)bass+=samples[i]/(255*bassBins)
  return [bass,treble]
 }}
}

// No audio is copied from an iframe. Local audio gets its own graph.
// Optional speaker input terminates at the analyser, never the output.
export function microphone(onStatus){
 let token=0,stream,ac,input,status='off'
 function notify(value){status=value;onStatus(value)}
 function stop(){
  token++
  stream?.getTracks().forEach(track=>track.stop())
  ac?.close().catch(()=>{})
  stream=ac=input=undefined
  if(status!=='off')notify('off')
 }
 async function start(){
  stop()
  const id=token
  notify('waiting')
  try{
   ac=new AudioContext()
   const resumed=ac.resume().then(()=>true,()=>false)
   const source=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false},video:false})
   if(id!==token){source.getTracks().forEach(track=>track.stop());return}
   stream=source
   for(const track of stream.getTracks())track.onended=()=>{if(id===token)stop()}
   const ready=await resumed
   if(id!==token)return
   if(!ready)throw Error('Audio unavailable')
   input=sensor(ac)
   ac.createMediaStreamSource(stream).connect(input.analyser)
   notify('on')
  }catch{
   if(id===token){stop();return false}
  }
 }
 return {start,stop,get input(){return input},get status(){return status}}
}

function drawLines(ctx,w,h,style,data,t,history){
   const size=Math.min(w,h)
   ctx.fillStyle='#0b070f';ctx.fillRect(0,0,w,h)
   ctx.lineWidth=Math.max(1,size*.003)
   if(style==='Minimal'){
     for(let i=0;i<40;i++){
      const wave=history[i]||data,y=(i/39-.5)*1.96,r=Math.sqrt(1-y*y)*size*.36
      ctx.beginPath()
      ctx.strokeStyle='hsl('+(342+i*.8)+' 100% '+(74-i*.71)+'%)'
      for(let j=-79;j<=79;j++){
       const x=j/79
       const amp=wave[Math.abs(j)]
       const lift=amp*amp*(3-2*amp)*(1-x*x)*r*.34
       ctx.lineTo(w/2+x*r,h*.54+y*size*.36-lift)
      }
      ctx.stroke()
     }
     ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(w/2+Math.cos(t*1.4)*size*.454,h/2+Math.sin(t*1.4)*size*.454,size*.009,0,Math.PI*2);ctx.fill()
   }else if(style==='Spectrum'){
    for(let i=0;i<80;i++){
     ctx.fillStyle='hsl('+(268+i*1.5)+' 95% 60%)'
     const height=(.015+data[i]*.78)*h
     ctx.fillRect(w*.04+w*.92*i/80,(h-height)/2,w*.008,height)
    }
   }else{
    for(let i=0;i<80;i++){
     ctx.beginPath();ctx.strokeStyle='hsl('+(190+i*2)+' 100% 66%)'
     ctx.ellipse(w/2,h/2,size*(.12+.29*data[i]),size*.16,t*.2+i*.09,0,Math.PI*2);ctx.stroke()
    }
   }
}

const fluid={ 'Blood Drops':drops, Melt:melt }
export function visualizer(canvas,audio,mic){
 const ctx=canvas.getContext('2d',{alpha:false})
 const history=[]
 let style=effects[0],speed=1,raf,ac,localInput,read,last=-Infinity,dirty=true
 let image,buf,draw,tick=playbackClock(),bass=.4,high=.3,prev=.4
 let quality=1,slow=0
 function connect(){
  try{
   if(!ac){
    ac=new AudioContext()
    localInput=sensor(ac)
    ac.createMediaElementSource(audio).connect(localInput.analyser).connect(ac.destination)
   }
   ac.resume().catch(()=>{})
  }catch{}
 }
 function reset(){
  draw=buf=image=undefined
  history.length=0
  dirty=true
  slow=0
 }
 function frame(now){
  if(!read)return
  raf=requestAnimationFrame(frame)
  if(document.hidden||now-last<(speed===1?31:48))return
  const state=read(),cw=canvas.clientWidth,ch=canvas.clientHeight
  if(!cw||!ch)return
  const limit=style==='Melt'?145000:style==='Blood Drops'?440000:1350000
  const ratio=Math.min(devicePixelRatio||1,Math.sqrt(limit/(cw*ch))*quality)
  const w=Math.max(1,Math.round(cw*ratio)),h=Math.max(1,Math.round(ch*ratio))
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;reset()}
  const t=tick(now,state.time,state.playing,speed)
  last=now
  if(!dirty&&(!state.playing||!speed))return
  dirty=false
  const data=new Float32Array(80)
  const source=state.local?localInput:mic?.input
  if(source&&state.playing&&speed){
   const [low,treble]=source.sample(data)
   const attack=Math.max(0,low-prev)
   prev=low
   bass=Math.min(1,Math.max(bass*.81,low*low+attack*2.4))
   high=.35*high+.65*treble
  }else{
   const beat=t*1.82+.12*Math.sin(t*.31)
   const cycle=beat-Math.floor(beat)
   const punch=Math.exp(-5*cycle)*Math.min(1,cycle*12)
   bass=.29+.14*Math.sin(3.4*t)+.55*punch
   high=.45+.28*Math.cos(t*3.03)+.14*Math.sin(t*7.1)
   for(let i=0;i<80;i++){
    data[i]=Math.max(.01,Math.min(1,.3+.16*Math.sin(i*.18+t*3.8)+.14*Math.cos(i*.32-t*3.2)+.1*Math.sin(i*1.9+t*6.8)+punch*.3))
   }
  }
  if(fluid[style]){
   if(!draw){
    image=ctx.createImageData(w,h)
    buf=new Uint32Array(image.data.buffer)
    draw=fluid[style](w,h)
   }
   const start=performance.now()
   draw(buf,t,speed===1?bass:.32+bass*.22,speed===1?high:high*.28)
   ctx.putImageData(image,0,0)
   // Reduce the internal raster if drawing repeatedly consumes most of a frame.
   slow=performance.now()-start>21?slow+1:Math.max(0,slow-1)
   if(slow>=5&&quality>.56){quality*=.83;slow=0}
  }else{
   history.unshift(data)
   if(history.length>40)history.pop()
   drawLines(ctx,w,h,style,data,t,history)
  }
 }
 return {connect,configure(name,rate){
   style=effects.includes(name)?name:effects[0]
   speed=speeds[rate]??1
   quality=1
   reset()
  },set(on,getState){
   cancelAnimationFrame(raf)
   read=on?getState:null
   reset()
   if(on){tick=playbackClock();last=-Infinity;raf=requestAnimationFrame(frame)}
  }}
}
