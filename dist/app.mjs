import {catalog,validId,parsePlaylist,makeList,shareUrl,update,time,videoId} from './core.mjs'
import {icon} from './icons.mjs'
import {Player,metadata} from './youtube.mjs'
import {setupInstall} from './install.mjs'
import {visualizer,microphone,effects,speeds} from './visual.mjs?v=4'

const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)]
const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[s])
const btn=(action,symbol,name,extra='',cls='')=>'<button class="ib '+cls+'" data-action="'+action+'" aria-label="'+name+'" title="'+name+'" '+extra+'>'+icon(symbol)+'</button>'
const saveKey='youblood.v1'
let store={}
try{store=JSON.parse(localStorage.getItem(saveKey))||{}}catch{}
function read(key){
 return (Array.isArray(store[key])?store[key]:[]).filter(p=>validId(p?.id)&&typeof p?.name==='string').map(p=>makeList(p.id,p.name))
}
let library=read('library'),likes=read('likes'),recent=read('recent')
let active=[...library,...recent,...catalog].find(p=>p.id===store.active)||recent[0]||catalog[0],feature=0,view='',loaded=false,local=false,playing=false,repeat=false,shuffle=false,visual=false
let volume=Number.isFinite(store.volume)?Math.max(0,Math.min(store.volume,100)):75,muted=false
let ids=[],idx=-1,track='',duration=0,position=0,seeking=false,localFiles=[],currentVideo='',localUrl='',toastTimer,visibleRows=0,trackAuthor=''
let audio=$('#audio'),panel=$('#dialog'),search=$('#search')
const mic=microphone(updateVisualLabel)
const motion=visualizer($('#artwork'),audio,mic)
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const effect=$('#effect'),speed=$('#motion')
let visuals={}
try{
 const saved=JSON.parse(localStorage.getItem('youblood.visuals'))
 if(saved&&typeof saved==='object')visuals=saved
}catch{}
for(const name of effects)effect.add(new Option(name,name))
for(const name of Object.keys(speeds))speed.add(new Option(name,name))
effect.value=effects.includes(visuals.effect)?visuals.effect:effects[0]
speed.value=Object.hasOwn(speeds,visuals.speed)?visuals.speed:reduce.matches?'Calm':'Full motion'
function persistVisuals(){
 try{localStorage.setItem('youblood.visuals',JSON.stringify(visuals))}catch{}
}
function configureVisual(){
 $('#artwork').setAttribute('aria-label',effect.value+' visualizer')
 if(speed.value==='Still')mic.stop()
 motion.configure(effect.value,speed.value)
}
effect.onchange=()=>{visuals.effect=effect.value;persistVisuals();configureVisual()}
speed.onchange=()=>{visuals.speed=speed.value;persistVisuals();configureVisual()}
reduce.addEventListener('change',()=>{
 if(!visuals.speed){speed.value=reduce.matches?'Calm':'Full motion';configureVisual()}
})
configureVisual()
document.addEventListener('visibilitychange',()=>{if(document.hidden)mic.stop()})
window.addEventListener('pagehide',mic.stop)
function toast(msg){clearTimeout(toastTimer);$('#toast').textContent=msg;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,3300)}
function save(){try{localStorage.setItem(saveKey,JSON.stringify({library,likes,recent,volume,active:local?null:active.id}))}catch{toast('Storage is unavailable. Changes last for this session.')}}
const find=id=>[...library,...likes,...recent,...catalog].find(p=>p.id===id)
const saved=id=>library.some(p=>p.id===id),liked=id=>likes.some(p=>p.id===id)
const views=[['home','home','Home'],['library','library','Your library'],['favorites','heart','Favorites'],['recent','history','Recently played'],['local','folder','Local files'],['visualizer','visual','Visualizer']]
for(const el of all('[data-symbol]')){
 el.insertAdjacentHTML('afterbegin',icon(el.dataset.symbol))
 if(el.ariaLabel)el.title=el.ariaLabel
}
$('#nav').innerHTML=views.map(([key,symbol,name])=>'<a href="#'+key+'">'+icon(symbol)+name+'</a>').join('')
function sidebar(){
 for(const a of all('#nav a')){const on=a.hash==='#'+view;a.classList.toggle('selected',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 const items=library.length?library.slice(0,8):catalog.slice(7)
 $('#shelf').innerHTML='<div class="heading"><h3>'+(library.length?'Playlists':'Quick picks')+'</h3>'+btn('import','plus','Import playlist')+'</div>'+items.map(p=>{
 const live=loaded&&!local&&active.id===p.id
 return '<button class="quick '+(live?'live':'')+'" data-action="open" data-id="'+p.id+'"><img src="'+p.art+'" alt=""><span>'+esc(p.name)+'</span>'+(live?icon('visual',16):'')+'</button>'
 }).join('')+(library.length>8?'<a class="quick" href="#library">View all playlists</a>':'')
}
const features=[catalog[0],catalog[3],catalog[2]]
function hero(){
 const f=features[feature],p=find(f.id),added=saved(p.id)
 const el=$('.hero');if(!el)return
 el.classList.toggle('alt',!!feature)
 el.innerHTML='<img class="heroArt" src="'+(feature?f.art:'art/hero.webp')+'" alt=""><div><p class="eyebrow">'+icon('youtube',22)+' Featured playlist</p><h1>'+esc(f.name)+'</h1><p class="desc">'+f.by+'<span class="dot"></span>'+f.genre+'</p><div class="buttons"><button class="primary" data-action="open" data-id="'+f.id+'">'+icon('play',17)+'Play playlist</button><button class="outline" data-action="save" data-id="'+f.id+'">'+icon(added?'check':'plus',19)+(added?'In library':'Add to library')+'</button></div></div><div class="dots">'+features.map((x,i)=>'<button class="'+(feature===i?'on':'')+'" data-action="feature" data-i="'+i+'" aria-label="Feature '+x.name+'"></button>').join('')+'</div>'
}
function group(name,items){
 if(!items.length)return ''
 return '<section class="group"><div class="heading"><h2>'+esc(name)+'</h2><div class="buttons">'+btn('back','left','Previous playlists','','round')+btn('forward','right','More playlists','','round')+'</div></div><div class="cards">'+items.map(p=>'<button class="card" data-action="open" data-id="'+p.id+'"><span class="thumb"><img src="'+p.art+'" alt=""><span class="hoverPlay">'+icon('play',18)+'</span></span><b class="cut">'+esc(p.name)+'</b><span class="cut small">'+esc(p.by)+'</span></button>').join('')+'</div></section>'
}
const empty=(msg,button='import')=>'<div class="empty">'+esc(msg)+'<div class="buttons">'+(button==='import'?'<button class="primary" data-action="import">'+icon('plus')+'Import playlist</button>':button==='files'?'<button class="primary" data-action="files">Choose audio files</button>':'<a class="outline" href="#home">Browse playlists</a>')+'</div></div>'
function rows(items,msg){
 if(!items.length)return empty(msg,view==='library'||view==='search'?'import':'home')
 return '<div class="rows">'+items.map(p=>'<div class="row" data-id="'+p.id+'"><button class="item" data-action="open"><img src="'+p.art+'" alt=""><span class="text"><b class="cut">'+esc(p.name)+'</b><small class="small cut">'+esc(p.by)+(p.id.startsWith('UU')?' · Uploads':'')+'</small></span></button>'+btn('like','heart',liked(p.id)?'Remove from favorites':'Favorite playlist','',liked(p.id)?'liked':'')+(saved(p.id)?btn('edit','edit','Rename playlist')+btn('remove','trash','Remove from library'):btn('save','plus','Add to library'))+(view==='recent'?btn('forget','close','Remove from history'):'')+'</div>').join('')+'</div>'
}
function render(){
 sidebar()
 const page=$('#page'),now=view==='now'||view==='visualizer'
 document.body.classList.toggle('preview',view==='visualizer')
 $('#stage').hidden=!now&&(!loaded||local)
 document.body.classList.toggle('mini',!now&&loaded&&!local)
 page.hidden=now
 if(now){stage();return}
 if(view==='home'){
  const picks=catalog.slice(1)
  page.innerHTML='<section class="hero"></section>'+group('Discover',picks)+(recent.length?group('Recently played',recent):'')+(library.length?group('Your library',library):'')
  hero()
  for(const list of all('.cards')){
   function arrows(){
    const controls=list.previousElementSibling.querySelector('.buttons')
    controls.hidden=list.scrollWidth<=list.clientWidth+2
    controls.firstElementChild.disabled=list.scrollLeft<2
    controls.lastElementChild.disabled=list.scrollWidth-list.scrollLeft<=list.clientWidth+2
   }
   list.onscroll=arrows;arrows()
  }
 }else if(view==='search'){
  let term=search.value.trim().toLowerCase()
  let items=[...new Map([...catalog,...recent,...likes,...library].map(p=>[p.id,p])).values()].filter(p=>[p.name,p.by,p.genre,p.id].join(' ').toLowerCase().includes(term))
  page.innerHTML='<h1 class="pageTitle">Search results</h1>'+rows(items,'No matches. Try a name, genre or YouTube playlist link.')
 }else if(view==='local'){
  page.innerHTML='<div class="heading"><h1 class="pageTitle">Local files</h1>'+(localFiles.length?'<button class="outline" data-action="files">Add files</button>':'')+'</div>'+(localFiles.length?localFiles.map((f,i)=>'<div class="row"><button class="item" data-action="file" data-i="'+i+'">'+icon('play',16)+'<span class="cut">'+esc(f.name)+'</span></button></div>').join(''):empty('Choose audio files from this device. They stay in this tab.','files'))
 }else{
  const title=views.find(x=>x[0]===view)[2]
  page.innerHTML='<h1 class="pageTitle">'+title+'</h1>'+rows(({library,favorites:likes,recent})[view],({library:'Import your first YouTube playlist or add one from Home.',favorites:'Use the heart to save a favorite playlist.',recent:'Playlists you play will appear here.'})[view])
 }
}
function route(){
 let next=location.hash.slice(1)
 if(!views.some(v=>v[0]===next)&&next!=='now')next='home'
 if(next==='visualizer'&&visuals.visible===false){visuals.visible=true;persistVisuals()}
 if(next==='visualizer'&&loaded){
  next='now'
  history.replaceState(null,'','#now')
 }
 if(next==='now'&&!loaded) {
  if(navigator.onLine===false) next='library'
  else {start(active,0,false);return}
 }
 view=next
 document.body.classList.remove('open')
 if(view!=='now'&&view!=='visualizer'){exitFocus();setVisual(false)}
 search.value=''
 $('#scroll').scrollTop=0
 render()
 if(view==='now'){showCurrent();setVisual(visuals.visible!==false)}
 if(view==='visualizer')setVisual(true)
}
function goNow(){if(location.hash!=='#now')location.hash='now';route()}
window.addEventListener('hashchange',route)
window.addEventListener('resize',()=>{for(const list of all('.cards'))list.onscroll?.()})
const looksLikeLink=val=>/youtube(?:-nocookie)?\.com|youtu\.be|[?&]list=|^(?:PL|UU|OLAK5uy|RD|EC)[\w-]{8,}$/i.test(val)
function narrow(){search.placeholder=matchMedia('(max-width:345px)').matches?'Search or paste':matchMedia('(max-width:650px)').matches?'Search or paste link':'Search or paste a YouTube playlist link'}
narrow();window.addEventListener('resize',narrow)
search.oninput=()=>{
 if(!search.value.trim()){route();return}
 if(looksLikeLink(search.value)){return}
 if(view==='now'||view==='visualizer'){exitFocus();setVisual(false)}
 view='search';render()
}
$('#find').onsubmit=e=>{
 e.preventDefault()
 if(looksLikeLink(search.value.trim()))importDialog(search.value.trim())
 else search.oninput()
}
function modal(title,content){
 $('#dialogTitle').textContent=title
 $('#detail').innerHTML=content
 if(!panel.open)panel.showModal()
 panel.querySelector('input')?.focus()
}
function importDialog(raw='',edit=null){
 modal(edit?'Rename playlist':'Import playlist','<form id="playlistForm">'+(edit?'':'<p>Paste a public or unlisted playlist from YouTube or YouTube Music.</p><label for="url">Playlist link or ID</label><div class="textbox">'+icon('link',18)+'<input id="url" placeholder="https://youtube.com/playlist?list=…" value="'+esc(raw)+'" autocomplete="off" required></div>')+'<label for="name">Playlist name '+(edit?'':'<span class="muted">(optional)</span>')+'</label><div class="textbox"><input id="name" maxlength="100" placeholder="My playlist" value="'+esc(edit?.name)+'" '+(edit?'required':'')+'></div><p class="error" role="alert"></p><button class="primary">'+(edit?'Save name':'Import and open')+'</button></form>')
 $('#playlistForm').onsubmit=e=>{
  e.preventDefault()
  try{
   const {id,index}=edit?{id:edit.id}:parsePlaylist($('#url').value)
   const name=$('#name').value.trim()
   if(edit&&!name)throw Error('Enter a name.')
   const before=find(id)
   const p=makeList(id,name||before?.name)
   library=update(library,p)
   renameEverywhere(p)
   panel.close();save()
   if(edit){render();return}
   start(p,index,false);toast('Saved to your library')
   if(!name&&!before&&navigator.onLine!==false)metadata(shareUrl(id)).then(info=>{
    if(info?.title&&library.find(x=>x.id===id)===p){
     const updated=makeList(id,info.title)
     library=library.map(x=>x.id===id?updated:x)
     renameEverywhere(updated);save();render()
    }
   })
  }catch(err){$('#detail .error').textContent=err.message}
 }
}
function renameEverywhere(p){
 if(active.id===p.id&&!local)active=p
 likes=likes.map(x=>x.id===p.id?p:x)
 recent=recent.map(x=>x.id===p.id?p:x)
 song()
}
function add(p){
 if(!p||p.id==='local')return
 if(saved(p.id)){toast('Already in your library');return}
 library=update(library,p);save();toast('Added to your library');render()
}
function like(p){
 if(!p||p.id==='local')return
 likes=liked(p.id)?likes.filter(x=>x.id!==p.id):update(likes,p)
 save();song();render();toast(liked(p.id)?'Added to favorites':'Removed from favorites')
}
function song(){
 $('#song').innerHTML='<img src="'+active.art+'" alt=""><span><b class="cut">'+esc(track||active.name)+'</b><span class="cut small">'+esc(track?trackAuthor||active.name:active.by)+'</span></span>'
 $('#like').hidden=local;$('#like').setAttribute('aria-pressed',liked(active.id))
 $('#like').ariaLabel=$('#like').title=liked(active.id)?'Remove from favorites':'Favorite playlist'
 $('#trackInfo').innerHTML=track?'<h2>'+esc(track)+'</h2><span class="small">'+esc(trackAuthor||active.name)+'</span>':''
 document.title=playing?(track||active.name)+' · YouBlood':'YouBlood'
}
function stage(){
 if(view==='visualizer'){
  $('#source').innerHTML=icon('visual',18)+' Silent preview'
  $('#nowTitle').textContent='Visualizer'
  $('#stageActions').innerHTML=btn('full','full','Full screen')+btn('home','close','Back to home')
  toggleButtons()
  return
 }
 $('#source').innerHTML=local?'On this device':icon('youtube',19)+' YouTube playlist'
 $('#nowTitle').textContent=active.name
 $('#stageActions').innerHTML=(local?btn('files','plus','Add audio files'):btn('like','heart',liked(active.id)?'Remove from favorites':'Favorite playlist','',liked(active.id)?'liked':'')+(saved(active.id)?btn('edit','edit','Rename playlist'):btn('save','plus','Add to library'))+'<a class="ib" aria-label="Open on YouTube" title="Open on YouTube" href="'+shareUrl(active.id)+'" target="_blank" rel="noopener">'+icon('youtube',23)+'</a>')+btn('shuffle','shuffle','Shuffle','','mobileKey')+btn('repeat','repeat','Repeat playlist','','mobileKey')+btn('visual','visual','Visualizer','','mobileKey')+btn('full','full','Full screen','','mobileKey')+btn('home','close','Back to home')
 toggleButtons()
}
function toggleButtons(){
 for(const [key,value] of Object.entries({repeat,shuffle,visual,full:document.body.classList.contains('focus')}))for(const b of all('[data-action="'+key+'"]'))b.setAttribute('aria-pressed',value)
}
function report(msg=''){
 const status=$('#status')
 status.hidden=!msg
 status.innerHTML=esc(msg)+(msg&&!local?'<br><button data-action="retry">Retry</button><a href="'+shareUrl(active.id)+'" target="_blank" rel="noopener">Open on YouTube</a>':'')
}
function setState(on){
 if(on&&!playing&&!local){recent=update(recent,active,40);save()}
 playing=on
 if(!on)mic.stop()
 updateVisualLabel()
 $('#play').innerHTML=icon(on?'pause':'play')
 $('#play').ariaLabel=$('#play').title=on?'Pause':'Play'
 if(on)report()
 song()
}
const yt=new Player($('#embed'),{
 ready(){applyVolume();yt.call('setLoop',repeat);if(shuffle)yt.call('setShuffle',true);sync()},
 state(n){
  if(n===3)report()
  if(n===1||n===5){report();if(shuffle&&!ids.length)yt.call('setShuffle',true)}
  if(n!==3)setState(n===1)
  sync()
 },
 error(msg){setState(false);report(msg)}
})
function reset(){
 mic.stop()
 yt.close();audio.pause();audio.removeAttribute('src');audio.load()
 if(localUrl){URL.revokeObjectURL(localUrl);localUrl=''}
 ids=[];track=trackAuthor=currentVideo='';idx=-1;duration=position=0;loaded=true
 report();progress();queue()
}
function start(p,index=0,play=true){
 if(navigator.onLine===false){
  document.body.classList.remove('open')
  if(!play && saved(p.id))location.hash='library'
  toast('Connect to the internet to play YouTube playlists.')
  return
 }
 reset();local=false;active=p;save();setState(false);goNow()
 $('#stage').hidden=false
 $('#tracks').innerHTML='<p class="small">Waiting for YouTube…</p>'
 yt.open(p.id,index,play)
}
function sync(){
 if(local||!loaded)return
 const snap=yt.snapshot()
 if(!snap)return
 position=snap.elapsed;duration=snap.duration
 const changed=snap.ids.length!==ids.length||snap.ids.some((v,i)=>v!==ids[i])
 const moved=snap.index!==idx
 if(changed||moved||currentVideo!==snap.video||snap.title&&snap.title!==track){
  idx=snap.index;ids=snap.ids;track=snap.title||$('#tracks [data-i="'+idx+'"] .clip')?.textContent||'';trackAuthor=snap.by||'';currentVideo=snap.video
  if(changed){queue();showCurrent()}
  else if(moved)showCurrent()
  if(snap.title&&ids[idx]===currentVideo){
   const name=$('#tracks [data-i="'+idx+'"] .clip')
   if(name)name.textContent=track
  }
  song()
 }
 progress()
}
const metaObserver=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  if(!isIntersecting)continue
  metaObserver.unobserve(target)
  const id=target.dataset.video
  metadata('https://www.youtube.com/watch?v='+id).then(info=>{
    if(target.isConnected&&info?.title){
      target.querySelector('.clip').textContent=info.title
      if(!local&&Number(target.dataset.i)===idx&&(!track||/^Video [0-9]+$/.test(track))){
        track=info.title;trackAuthor=info.author_name||'';song()
      }
    }
  })
 }
},{root:$('#tracks'),rootMargin:'120px'})
function queue(){
 metaObserver.disconnect()
 visibleRows=0
 $('#tracks').replaceChildren()
 $('#count').textContent=ids.length||''
 if(ids.length)appendRows(Math.max(50,idx+10))
 else $('#tracks').innerHTML='<p class="small">The queue appears when YouTube makes it available.</p>'
}
function appendRows(n=50){
 $('#more')?.remove()
 const fragment=document.createDocumentFragment()
 const end=Math.min(ids.length,visibleRows+n)
 for(let i=visibleRows;i<end;i++){
  const id=ids[i],b=document.createElement('button')
  b.dataset.i=i;b.dataset.action='jump'
  let title='Video '+(i+1)
  if(local)title=localFiles[id].name
  else if(i===idx&&track)title=track
  let thumb=''
  if(!local&&videoId(id)){
   thumb='<img alt="" loading="lazy" src="https://i.ytimg.com/vi/'+id+'/default.jpg">'
   b.dataset.video=id;metaObserver.observe(b)
  }
  b.innerHTML='<span class="index">'+(i+1)+'</span>'+thumb+'<span class="clip">'+esc(title)+'</span>'
  fragment.append(b)
 }
 visibleRows=end
 $('#tracks').append(fragment)
 if(end<ids.length)$('#tracks').insertAdjacentHTML('beforeend','<button id="more" data-action="more">Show more videos</button>')
 showCurrent(false)
}
function showCurrent(reveal=true){
 if(idx>=visibleRows&&idx<ids.length)appendRows(idx+10-visibleRows)
 $('#tracks .now')?.classList.remove('now')
 const el=$('#tracks [data-i="'+idx+'"]')
 if(!el)return
 el.classList.add('now')
 if(reveal&&view==='now'){
  const list=$('#tracks'),top=el.getBoundingClientRect().top-list.getBoundingClientRect().top
  if(top<0||top>list.clientHeight-el.offsetHeight)list.scrollTop+=top-12
 }
}
function progress(){
 if(seeking)return
 $('#elapsed').textContent=time(position);$('#duration').textContent=time(duration)
 $('#seek').disabled=!duration||!Number.isFinite(duration)
 $('#seek').value=duration>0?position/duration*1000:0
 fill($('#seek'))
}
function fill(el){el.style.setProperty('--pct',el.value*100/el.max+'%')}
function applyVolume(){
 audio.volume=volume/100;audio.muted=muted
 yt.call('setVolume',volume);yt.call(muted?'mute':'unMute')
 $('#volume').value=muted?0:volume;fill($('#volume'))
 $('#mute').innerHTML=icon(muted||!volume?'mute':'volume')
 $('#mute').title=$('#mute').ariaLabel=muted?'Unmute':'Mute'
}
$('#volume').oninput=e=>{volume=Number(e.target.value);muted=false;applyVolume();save()}
$('#seek').oninput=e=>{seeking=true;fill(e.target);$('#elapsed').textContent=time(duration*e.target.value/1000)}
$('#seek').onchange=e=>{
 const value=duration*e.target.value/1000
 if(local)audio.currentTime=value;else yt.call('seekTo',value,true)
 seeking=false
}
function toggle(){
 if(!loaded)return start(active)
 if(!local&&!yt.ready){goNow();toast('Use Play inside the YouTube player.');return}
 if(local){if(playing)audio.pause();else playLocal()}
 else yt.call(playing?'pauseVideo':'playVideo')
}
function skip(dir){
 if(!loaded){start(active,dir===1?1:0);return}
 if(!local){if(!yt.ready){toast('Waiting for the YouTube player');return}yt.call(dir===1?'nextVideo':'previousVideo');return}
 let next=idx+dir
 if(next>=ids.length||next<0){
  if(!repeat){audio.pause();audio.currentTime=0;return}
  next=(next+ids.length)%ids.length
 }
 localAt(next)
}
function shuffled(n,first){
 const order=Array.from({length:n},(_,i)=>i).filter(i=>i!==first)
 for(let i=order.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 return [first,...order]
}
function switchOrder(){
 shuffle=!shuffle
 if(local){
  const current=ids[idx]
  ids=shuffle?shuffled(localFiles.length,current):localFiles.map((_,i)=>i)
  idx=ids.indexOf(current);queue()
 }else yt.call('setShuffle',shuffle)
 toggleButtons();toast('Shuffle '+(shuffle?'on':'off'))
}
$('#files').onchange=e=>{
 const fresh=[...e.target.files]
 if(!fresh.length)return
 const first=localFiles.length
 localFiles.push(...fresh);e.target.value=''
 if(local){ids.push(...fresh.map((_,i)=>i+first));queue();toast('Added to the queue')}
 else openLocal(first)
}
function openLocal(index){
 reset();local=true;active={name:'Local files',id:'local',art:'art/c16.jpg',by:'On this device'}
 ids=shuffle?shuffled(localFiles.length,index):localFiles.map((_,i)=>i)
 goNow();queue();localAt(ids.indexOf(index))
}
function localAt(i){
 idx=i
 if(localUrl)URL.revokeObjectURL(localUrl)
 const file=localFiles[ids[idx]]
 track=file.name.replace(/\.[^.]+$/,'');trackAuthor='Local files'
 audio.src=localUrl=URL.createObjectURL(file)
 report();song();showCurrent();playLocal()
}
function playLocal(){motion.connect();audio.play().catch(e=>{if(e.name!=='AbortError')report('This file could not play. Try a different audio file.')})}
audio.onplaying=()=>{if(local)setState(true)}
audio.onpause=()=>{if(local)setState(false)}
audio.onended=()=>{if(local)skip(1)}
audio.ontimeupdate=()=>{if(local){position=audio.currentTime;duration=audio.duration||0;progress()}}
function updateVisualLabel(){
 const label=$('#visualLabel'),listening=mic.status!=='off'
 label.disabled=local||!loaded
 label.classList.toggle('live',listening)
 const text=mic.status==='on'?'Mic on':listening?'Cancel':!loaded?'Preview':local?'Audio':'Playback'
 label.innerHTML=text+(listening?icon('close',15):!label.disabled?icon('info',15):'')
 label.title=label.ariaLabel=listening?'Turn off microphone':label.disabled?text:'Playback motion and audio sync'
}
function syncOptions(){
 if(mic.status!=='off'){mic.stop();return}
 const supported=navigator.mediaDevices?.getUserMedia&&window.AudioContext&&
  (document.permissionsPolicy||document.featurePolicy)?.allowsFeature?.('microphone')!==false
 const canStart=playing&&speed.value!=='Still'
 modal('Visualizer sync','<p>YouTube gives YouBlood playback timing. The animation follows play, pause and seek. For a direct response to bass and treble, choose an audio file from your device.</p>'+
 (supported?'<p><b>Playing through speakers?</b> Mic sync uses your microphone to detect sound around you, including voices. Analysis stays on this device. Nothing is saved or sent. It stops when you pause, switch apps or close the visualizer. Tap “Mic on” to stop it anytime.</p>'+
 (canStart?'<button class="primary" id="syncStart">Turn on mic sync</button>':'<p>Start playback and choose Full motion or Calm to enable mic sync.</p>'):''))
 const start=$('#syncStart')
 if(start)start.onclick=async()=>{
  panel.close()
  if(!visual||local||!playing||document.hidden||speed.value==='Still')return
  if(await mic.start()===false)toast('Microphone unavailable. Playback motion is still on.')
 }
}
function setVisual(on){
 if(!on||local)mic.stop()
 visual=on;document.body.classList.toggle('showVisual',on)
 $('#artwork').hidden=$('#visualOptions').hidden=!on
 updateVisualLabel()
 motion.set(on,()=>({local,time:position,playing:playing||view==='visualizer'}))
 toggleButtons()
}
function exitFocus(){
 document.body.classList.remove('focus')
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{})
 toggleButtons()
}
function full(){
 if(document.body.classList.contains('focus')){exitFocus();return}
 if(view!=='visualizer'){
  if(!loaded)start(active,0,false);else if(view!=='now')goNow()
  if(!loaded)return
 }
 document.body.classList.add('focus');toggleButtons()
 document.documentElement.requestFullscreen?.().catch(()=>{})
}
document.onfullscreenchange=()=>{if(!document.fullscreenElement){document.body.classList.remove('focus');toggleButtons()}}
const shortcuts={' ':'play','s':'shuffle','r':'repeat','v':'visual','f':'full','m':'mute','q':'now','?':'help','/':'search','ArrowLeft':'prev','ArrowRight':'next'}
function action(key,p=active,i=0,el){
 switch(key){
  case 'menu':document.body.classList.toggle('open');break
  case 'home':if(document.body.classList.contains('focus'))exitFocus();else location.hash='home';break
  case 'import':document.body.classList.remove('open');importDialog(looksLikeLink(search.value)?search.value:'');break
  case 'edit':importDialog('',p);break
  case 'remove':
   modal('Remove playlist?','<p>Remove '+esc(p.name)+' from this library? Your YouTube playlist stays unchanged.</p><button class="primary" data-action="confirm" data-id="'+p.id+'">Remove from library</button>');break
  case 'confirm':library=library.filter(x=>x.id!==p.id);panel.close();save();render();break
  case 'forget':recent=recent.filter(x=>x.id!==p.id);save();render();break
  case 'save':add(p);break
  case 'like':like(p);break
  case 'feature':feature=i;hero();break
  case 'back':case 'forward':{
   const list=el.closest('.group').querySelector('.cards')
   list.scrollBy({left:(key==='back'?-1:1)*list.clientWidth*.85,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});break
  }
  case 'open':
   if(loaded&&active.id===p.id){goNow();if(!playing)toggle()}else start(p)
   break
  case 'now':if(!loaded)start(active,0,false);else goNow();break
  case 'retry':start(active,Math.max(0,idx));break
  case 'play':toggle();break
  case 'next':case 'prev':skip(key==='next'?1:-1);break
  case 'jump':if(local)localAt(i);else{report();yt.call('playVideoAt',i)}break
  case 'more':appendRows();break
  case 'shuffle':switchOrder();break
  case 'repeat':repeat=!repeat;yt.call('setLoop',repeat);toggleButtons();toast('Repeat playlist '+(repeat?'on':'off'));break
  case 'mute':muted=!muted;applyVolume();break
  case 'files':$('#files').click();break
  case 'file':openLocal(i);break
  case 'full':full();break
  case 'visual':
   if(!loaded){location.hash=view==='visualizer'?'home':'visualizer';break}
   visuals.visible=view!=='now'||!visual;persistVisuals()
   if(view!=='now')goNow()
   else setVisual(visuals.visible)
   break
  case 'sync':syncOptions();break
  case 'close':panel.close();break
  case 'search':search.focus();break
  case 'help':modal('Shortcuts',Object.entries(shortcuts).map(([key,command])=>'<div class="heading"><span>'+({play:'Play or pause',prev:'Previous',now:'Now playing',full:'Full screen',visual:'Visualizer',help:'Shortcuts'}[command]||command[0].toUpperCase()+command.slice(1))+'</span><kbd>'+(key===' '?'Space':key)+'</kbd></div>').join(''));break
  case 'about':modal('YouBlood','<p>An independent player based on <a href="https://github.com/awesamarth/bloodify" target="_blank" rel="noopener">Bloodify</a> by Awesamarth. <a href="https://github.com/benclawbot/YouBlood" target="_blank" rel="noopener">View source</a></p><p>Your playlists, favorites and recent history are stored in this browser. Local audio stays on this device. YouTube handles playback and receives requests when you open a playlist. YouTube visuals follow playback timing. If you choose mic sync, nearby sound is analyzed only on this device.</p><p>By using the player you agree to the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube Terms</a>. See the <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Google Privacy Policy</a>.</p><p><a href="LICENSE.txt" target="_blank">MIT license</a> · <a href="fonts/Geist-OFL.txt" target="_blank">Geist</a> · <a href="fonts/InstrumentSerif-OFL.txt" target="_blank">Instrument Serif</a></p>');break
 }
}
document.addEventListener('click',e=>{
 const a=e.target.closest('#nav a,.brand')
 if(a&&a.hash===location.hash){route();return}
 const el=e.target.closest('[data-action]')
 if(!el)return
 const id=el.closest('[data-id]')?.dataset.id
 action(el.dataset.action,id?find(id):active,Number(el.dataset.i)||0,el)
})
document.onkeydown=e=>{
 if(panel.open||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.key==='Escape'){if(document.body.classList.contains('focus'))exitFocus();else if(document.body.classList.contains('open'))document.body.classList.remove('open');else if(view==='now'||view==='visualizer')location.hash='home';else{search.blur();route()}return}
 if(e.target.matches('input,textarea,select')||e.key===' '&&e.target.matches('button,a'))return
 if(shortcuts[e.key]){e.preventDefault();action(shortcuts[e.key])}
}
const installGuide=setupInstall({modal,panel,toast})
setInterval(sync,650)
song();applyVolume();route()
const launch=new URLSearchParams(location.search)
if(launch.has('install')||launch.has('import')){
 history.replaceState(null,'',location.pathname+location.hash)
 if(launch.get('install')==='1')installGuide()
 else if(launch.get('import')==='1')importDialog()
}else if(validId(launch.get('list')))importDialog(shareUrl(launch.get('list')))
