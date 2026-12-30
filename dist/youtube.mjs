import {embedUrl,videoId,playbackError} from './core.mjs'
let loading
function api(){
  if(window.YT?.Player) return Promise.resolve(window.YT)
  if(!loading) loading=new Promise((resolve,reject)=>{
    const el=document.createElement('script')
    const fail=()=>{ clearTimeout(timer);el.remove();loading=null;reject(Error('Use the controls inside the video. YouTube’s extra controls didn’t load.')) }
    const timer=setTimeout(fail,14000)
    window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);resolve(window.YT)}
    el.src='https://www.youtube.com/iframe_api'
    el.onerror=fail
    document.head.append(el)
  })
  return loading
}
// The frame is always visible. It has native controls even if the JS API is blocked.
export class Player {
  constructor(host,events){
    this.host=host
    this.events=events
    this.session=0
  }
  close(){
    this.session++
    clearTimeout(this.timer)
    this.ready=false
    this.player?.destroy?.()
    this.player=null
    this.host.replaceChildren()
  }
  async open(id,index=0,autoplay=true){
    this.close()
    const sid=this.session, frame=document.createElement('iframe')
    const active=fn=>e=>{ if(sid===this.session) fn(e) }
    frame.title='YouTube playlist player'
    frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen; accelerometer; gyroscope; clipboard-write; web-share'
    frame.allowFullscreen=true
    frame.referrerPolicy='strict-origin-when-cross-origin'
    frame.src=embedUrl(id,location.origin,index)
    this.host.append(frame)
    this.timer=setTimeout(active(()=>this.events.error('Still waiting for YouTube. Check the playlist’s visibility or open it on YouTube.')),16000)
    try{
      const YT=await api()
      if(sid!==this.session)return
      this.player=new YT.Player(frame,{events:{
        onReady:active(({target})=>{
          this.ready=true
          clearTimeout(this.timer)
          this.events.ready()
          if(autoplay)target.playVideo()
        }),
        onStateChange:active(({data})=>{
          clearTimeout(this.timer)
          if(data===3)this.timer=setTimeout(active(()=>this.events.error('This video is taking a while to buffer. Try another item or open YouTube.')),23000)
          this.events.state(data)
        }),
        onAutoplayBlocked:active(()=>{clearTimeout(this.timer);this.events.error('Tap Play inside the YouTube video to start.')}),
        onError:active(({data})=>{clearTimeout(this.timer);this.events.error(playbackError(data))})
      }})
    }catch(err){if(sid===this.session){clearTimeout(this.timer);this.events.error(err.message)}}
  }
  call(method,...args){
    if(this.ready) return this.player?.[method]?.(...args)
  }
  snapshot(){
    if(!this.ready)return
    const ids=this.call('getPlaylist')||[], data=this.call('getVideoData')||{}
    const i=this.call('getPlaylistIndex')
    return {ids:ids.map(id=>videoId(id)?id:''),index:i>=0?i:0, title:data.title,by:data.author,video:data.video_id,
      elapsed:this.call('getCurrentTime')||0,duration:this.call('getDuration')||0}
  }
}
const cache=new Map()
export async function metadata(url) {
  if(!cache.has(url))cache.set(url,(async()=>{
    try{
      const r=await fetch('https://www.youtube.com/oembed?format=json&url='+encodeURIComponent(url),{credentials:'omit',signal:AbortSignal.timeout(5500)})
      if(r.ok)return await r.json()
    }catch{}
  })())
  return cache.get(url)
}
