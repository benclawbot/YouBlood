// Canvas interpretation of Bloodify's Minimal (visuals/looks/minimal.wgsl).
// Only user-selected files go through Web Audio. YouTube provides a clock.
export function visualizer(canvas,audio){
 const ctx=canvas.getContext('2d')
 let lastTime=-1,since=0,style=0,raf=0,analyser,ac,samples,read,last=0
 const history=[],reduce=matchMedia('(prefers-reduced-motion: reduce)')
 function connect(){
   try{
    if(!ac){
     ac=new AudioContext()
     analyser=ac.createAnalyser();analyser.fftSize=512
     samples=new Uint8Array(analyser.frequencyBinCount)
     ac.createMediaElementSource(audio).connect(analyser).connect(ac.destination)
    }
    ac.resume().catch(()=>{})
   }catch{}
 }
 function frame(now){
   raf=requestAnimationFrame(frame)
   if(now-last<(reduce.matches?250:32))return
   last=now
   const state=read(),w=Math.min(1450,Math.round(canvas.clientWidth*devicePixelRatio)),h=Math.round(w*canvas.clientHeight/canvas.clientWidth)
   if(!w||!h)return
   if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
   if(lastTime!==state.time){lastTime=state.time;since=now}
   const t=reduce.matches?0:state.time+(state.playing?Math.min(0.7,(now-since)/1000):0)
   if(state.local&&analyser)analyser.getByteFrequencyData(samples)
   const data=Array.from({length:80},(_,i)=>state.local&&samples?samples[i*2]/255:.42+.22*Math.sin(i*.18+t*1.8)+.2*Math.cos(i*.32-t*1.2))
   if(!history.length||state.playing){history.unshift(data);if(history.length>44)history.pop()}
   const size=Math.min(w,h)
   ctx.fillStyle='#0b070f';ctx.fillRect(0,0,w,h)
   ctx.lineWidth=Math.max(1,size*.003)
   if(style===0){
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
   }else if(style===1){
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
 return {connect,next(){style=(style+1)%3},set(on,getState){
  cancelAnimationFrame(raf);read=getState;history.length=0
  if(on)raf=requestAnimationFrame(frame)
 }}
}
