import assert from 'node:assert/strict'
import {test} from 'node:test'
import {playbackClock,microphone,visualizer,effects,speeds} from '../dist/visual.mjs'
import {drops,melt} from '../dist/liquid.mjs'

test('a delayed timestamp does not cap motion, and seeks resync the full-speed clock',()=>{
 const tick=playbackClock()
 assert.equal(tick(0,7,true,1),7)
 let t
 for(let i=1;i<=200;i++)t=tick(i*50,7,true,1)
 assert.ok(Math.abs(t-17)<.01)
 assert.equal(tick(10100,7,false,1),t)
 assert.equal(tick(10200,7,true,0),t)
 assert.ok(tick(10300,7,true,1)>t)
 assert.ok(Math.abs(tick(10400,120,true,1)-120)<.2)
})

test('Blood Drops and Melt both animate and respond to a change in audio energy',()=>{
 const width=354,height=200
 for(const make of [drops,melt]){
  const render=make(width,height)
  const frame=(t,level)=>{
   const buf=new Uint32Array(width*height)
   render(buf,t,level,level)
   return buf
  }
  const base=frame(4,0)
  for(const next of [frame(4,1),frame(4.45,0)]){
   let changes=0
   for(let i=0;i<next.length;i++)if(next[i]!==base[i])changes++
   assert.ok(changes>base.length*.08)
  }
 }
})

function globals(t,values){
 for(const [key,value] of Object.entries(values)){
  const prev=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(()=>{if(prev)Object.defineProperty(globalThis,key,prev);else delete globalThis[key]})
 }
}

test('all five effects advance with frozen YouTube progress, obey pause, resume and Still',t=>{
 let frame,playing=true,trace=[]
 const ctx={
  createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  putImageData:image=>trace.push(image.data.reduce((a,n)=>a+n,0)),
  beginPath(){},stroke(){},fill(){},fillRect(...p){trace.push(...p)},
  lineTo(...p){trace.push(...p)},arc(...p){trace.push(...p)},ellipse(...p){trace.push(...p)}
 }
 const canvas={clientWidth:172,clientHeight:100,getContext:()=>ctx}
 globals(t,{requestAnimationFrame:f=>{frame=f;return 1},cancelAnimationFrame:()=>frame=null,devicePixelRatio:1,document:{hidden:false}})
 const vis=visualizer(canvas)
 assert.equal(effects[0],'Blood Drops')
 const paint=now=>{trace=[];frame(now);return trace}
 for(const effect of effects){
  for(const rate of ['Full motion','Calm']){
   vis.configure(effect,rate)
   vis.set(true,()=>({playing,time:0,local:false}))
   for(let i=0;i<20;i++)paint(i*60)
   const first=paint(1200),second=paint(1260)
   assert.ok(first.length&&second.length)
   assert.notDeepEqual(first,second,effect+' '+rate)
   playing=false
   assert.deepEqual(paint(1400),[])
   playing=true
   assert.ok(paint(1460).length)
   vis.configure(effect,'Still')
   paint(1520)
   assert.deepEqual(paint(1580),[])
   vis.set(false)
   assert.equal(frame,null)
  }
 }
 assert.ok(speeds.Calm>0&&speeds.Calm<1)
})

test('speaker mode is opt-in, analyses frequencies and releases late and active streams',async t=>{
 let resolve,stopped=0,connected=0,requests=0,closed=0
 const track={stop(){stopped++}},stream={getTracks:()=>[track]}
 class AudioContext {
  sampleRate=44100
  async resume(){}
  async close(){closed++}
  createAnalyser(){return {frequencyBinCount:512,getByteFrequencyData:data=>data.fill(192)}}
  createMediaStreamSource(){return {connect(){connected++}}}
 }
 const mediaDevices={getUserMedia(){requests++;return new Promise(r=>resolve=r)}}
 globals(t,{AudioContext,navigator:{mediaDevices}})
 const mic=microphone(()=>{})
 assert.equal(requests,0)
 const late=mic.start()
 mic.stop()
 resolve(stream)
 await late
 assert.equal(stopped,1)
 assert.equal(connected,0)
 const active=mic.start()
 resolve(stream)
 await active
 assert.equal(mic.status,'on')
 assert.equal(connected,1)
 assert.ok(mic.input.sample(new Float32Array(80)).every(n=>n>.7))
 track.onended()
 assert.equal(mic.status,'off')
 assert.equal(stopped,2)
 assert.equal(closed,2)
 mediaDevices.getUserMedia=async()=>{throw Error('denied')}
 assert.equal(await mic.start(),false)
 assert.equal(mic.status,'off')
 assert.equal(closed,3)
})
