import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile, readdir} from 'node:fs/promises'
import vm from 'node:vm'
import {platform,setupInstall} from '../dist/install.mjs'

const origin='https://youblood.example'
const manifest=JSON.parse(await readFile('dist/manifest.webmanifest','utf8'))
const js=await readFile('dist/sw.js','utf8')

test('standalone identity, launch scope, icon sizes and app shortcuts',async()=>{
 const html=await readFile('dist/index.html','utf8')
 assert.match(html,/rel="manifest" href="\/manifest.webmanifest"/)
 assert.match(html,/rel="apple-touch-icon"/)
 assert.equal(manifest.name,'YouBlood')
 assert.equal(manifest.short_name,'YouBlood')
 assert.equal(manifest.display,'standalone')
 for(const field of ['id','start_url','scope'])assert.equal(manifest[field],'/')
 for(const s of manifest.shortcuts)assert.equal(new URL(s.url,origin).origin,origin)
 for(const size of [192,512]){
   assert.ok(manifest.icons.some(i=>i.sizes===size+'x'+size&&i.purpose==='any'))
 }
 assert.ok(manifest.icons.some(i=>i.sizes==='512x512'&&i.purpose==='maskable'))
 const icons=[...manifest.icons,{src:'/icons/apple-touch-icon.png',sizes:'180x180'}]
 for(const i of icons){
   const file=await readFile('dist'+i.src)
   assert.equal(file.subarray(1,4).toString(),'PNG')
   assert.equal(file.readUInt32BE(16)+'x'+file.readUInt32BE(20),i.sizes)
 }
})

test('install instructions distinguish Android, iPadOS, iOS and desktop',()=>{
 assert.equal(platform('Mozilla/5.0 (Linux; Android 16)',5),'android')
 assert.equal(platform('Mozilla/5.0 (iPhone)',5),'apple')
 assert.equal(platform('Macintosh Safari/605',5),'apple')
 assert.equal(platform('Macintosh Safari/605',0),'safari')
 assert.equal(platform('Macintosh Chrome/138 Safari/537',0),'desktop')
})

test('browser prompt requires a tap, is used once and disappears after installation', async t=>{
 const win=new EventTarget(),button=new EventTarget(),offline={}
 const panel={open:false,querySelector:()=>({}),close(){this.open=false}}
 const browser=new EventTarget()
 const globals={window:win,matchMedia:()=>browser,document:{querySelectorAll:()=>[button],querySelector:()=>offline,body:{classList:{remove(){}}}}}
 for(const [key,value] of Object.entries(globals)){
  const prev=Object.getOwnPropertyDescriptor(globalThis,key)
  Object.defineProperty(globalThis,key,{value,configurable:true})
  t.after(()=>{if(prev)Object.defineProperty(globalThis,key,prev);else delete globalThis[key]})
 }
 let prompts=0,guide=0
 setupInstall({panel,modal:()=>{guide++;panel.open=true},toast:()=>{}})
 const evt=new Event('beforeinstallprompt',{cancelable:true})
 evt.prompt=async()=>{prompts++}
 evt.userChoice=Promise.resolve({outcome:'dismissed'})
 win.dispatchEvent(evt)
 assert.ok(evt.defaultPrevented)
 assert.equal(prompts,0)
 button.dispatchEvent(new Event('click'))
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(prompts,1)
 button.dispatchEvent(new Event('click'))
 assert.equal(guide,1)
 win.dispatchEvent(new Event('appinstalled'))
 assert.equal(button.hidden,true)
 assert.equal(prompts,1)
})

function harness(live){
 const events={},deleted=[],stored=new Set(),network=[]
 let claimed=false,cacheName
 const cache={async addAll(reqs){
  for(const req of reqs){
   const url=new URL(req.url)
   assert.equal(url.origin,origin)
   assert.equal(url.search,'')
   await readFile(url.pathname==='/'?'dist/index.html':'dist'+url.pathname)
   stored.add(url.pathname)
  }
 }}
 const ctx={
  self:{location:{origin},skipWaiting:async()=>{},clients:{claim:()=>{claimed=true}},addEventListener:(key,fn)=>events[key]=fn},
  URL,Request,Headers,Response,
  caches:{
   async open(name){cacheName=name;return cache},
   async keys(){return ['unrelated-cache','youblood-shell-old',cacheName]},
   async delete(key){deleted.push(key)},
   async match(path,opt){
    assert.equal(opt.cacheName,cacheName)
    if(!stored.has(path))return null
    if(path==='/')return {body:'offline html',redirected:true,headers:{'content-type':'text/html','content-encoding':'gzip'}}
    return path
   }
  },
  fetch:async req=>{network.push(req.url);if(live)return live;throw Error('offline')}
 }
 vm.runInNewContext(js,ctx)
 function emit(name,args={}){
  let result
  const take=p=>{result=p}
  events[name]({...args,waitUntil:take,respondWith:take})
  return result
 }
 function serve(path,extra={}){return emit('fetch',{request:{method:'GET',mode:'cors',headers:new Headers(),url:new URL(path,origin).href,...extra}})}
 return {emit,stored,serve,deleted,network,claimed:()=>claimed}
}

test('every UI dependency is available without a server, including launch URLs',async()=>{
 const h=harness()
 await h.emit('install')
 await h.emit('activate')
 assert.equal(h.claimed(),true)
 assert.deepEqual(h.deleted,['youblood-shell-old'])
 for(const file of await readdir('dist',{recursive:true})){
  if(file==='sw.js'||file==='index.html'||!file.match(/\.(html|css|mjs|svg|webmanifest|jpg|webp|png|ttf)$/))continue
  assert.equal(await h.serve('/'+file),'/'+file)
 }
 for(const path of ['/app.mjs','/visual.mjs','/app.css'])assert.equal(await h.serve(path+'?v=4'),path)
 assert.deepEqual(h.network,[])
 for(const url of ['/', '/index.html', '/?install=1','/?list=PL1234567890',...manifest.shortcuts.map(s=>s.url)]){
  const page=await h.serve(url,{mode:'navigate'})
  assert.equal(page.redirected,false)
  assert.equal(page.headers.get('content-type'),'text/html')
  assert.equal(page.headers.has('content-encoding'),false)
  assert.equal(await page.text(),'offline html')
 }
})

test('no caching of YouTube, media, external requests, query data or unrelated origins',async()=>{
 const h=harness()
 await h.emit('install')
 for(const url of ['https://www.youtube.com/embed/videoseries?list=PL123','https://i.ytimg.com/vi/vid/default.jpg',
  'https://www.youtube.com/iframe_api','https://third-party.example/app.mjs','/song.mp3','/app.mjs?user=value','/account','blob:https://example.org/one']){
   assert.equal(h.serve(url),undefined)
 }
 assert.equal(h.serve('/app.mjs',{method:'POST'}),undefined)
 assert.equal(h.serve('/art/hero.webp',{headers:new Headers({range:'bytes=0-120'})}),undefined)
 assert.equal([...h.stored].some(k=>k.includes('?')),false)
})

test('normal launches preserve the live response and use cached HTML on server errors',async()=>{
 for(const status of [200,503]){
  const live=new Response('network html',{status})
  const h=harness(live)
  await h.emit('install')
  const page=await h.serve('/?install=1',{mode:'navigate'})
  assert.equal(await page.text(),status===200?'network html':'offline html')
  assert.deepEqual(h.network,[origin+'/?install=1'])
  assert.ok(!h.stored.has('/?install=1'))
 }
})
