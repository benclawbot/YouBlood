import {test} from 'node:test'
import assert from 'node:assert/strict'
import {access, readFile} from 'node:fs/promises'
import {catalog,parsePlaylist,makeList,shareUrl,update,time,videoId,embedUrl,playbackError} from '../dist/core.mjs'
import {Player} from '../dist/youtube.mjs'

const id='PLOU2XLYxmsIIM9h1Ybw2DuRw6o2fkNMeR'
test('playlist links and IDs round trip without share/tracking arguments',()=>{
 for(const s of [id,shareUrl(id),' music.youtube.com/playlist?list='+id+'&si=hello ',
 'https://m.youtube.com/watch?v=abcdefghijk&list='+id,'https://youtu.be/abcdefghijk?list='+id,'youtube.com/embed/videoseries?list='+id])
  assert.deepEqual(parsePlaylist(s),{id,index:0})
})
test('watch page positions and invalid indices',()=>{
 for(const [inValue,out] of [['2',1],['0',0],['-1',0],['3.2',0],['20000000000000',0]]){
  assert.equal(parsePlaylist('https://youtube.com/watch?list='+id+'&index='+inValue).index,out)
 }
})
test('rejects bare videos, spoofed hosts, account-only and unsafe values',()=>{
 for(const s of ['','abcdef12345','https://youtube.com/watch?v=abcdefghijk','https://youtube.com.evil.org/?list='+id,
  'https://youtube.com@evil.org/?list='+id,'ftp://youtube.com/playlist?list='+id,'https://youtube.com/playlist?list=WL',
  'https://youtube.com/playlist?list=PL%22%3Ctest%3E','https://example.com/?list='+id,'PLshort'])assert.throws(()=>parsePlaylist(s))
 assert.equal(videoId('abc1234_5-6'),true);assert.equal(videoId('bad"onload='),false)
})
test('mobile embeds preserve origin, controls and the requested playlist',()=>{
 const u=new URL(embedUrl(id,'https://example.org',2))
 assert.equal(u.origin,'https://www.youtube.com');assert.equal(u.pathname,'/embed/videoseries')
 assert.deepEqual(Object.fromEntries(u.searchParams),{listType:'playlist',list:id,enablejsapi:'1',playsinline:'1',controls:'1',origin:'https://example.org',autoplay:'0',index:'2'})
})
test('library deduplicates, renames and bounds history',()=>{
 const p=makeList(id,'Tutorials')
 const newList=update(update([catalog[0]],p),makeList(id,'New title'))
 assert.deepEqual(newList.map(x=>x.name),['New title','Tiny Desk Concerts'])
 assert.equal(update(newList,catalog[1],1).length,1)
 assert.equal(makeList(id,' '.repeat(5)).name,'Playlist · '+id.slice(-6))
})
test('every bundled source has unique identity, art, and a valid URL',async()=>{
 assert.equal(new Set(catalog.map(p=>p.id)).size,catalog.length)
 for(const p of catalog){
  assert.equal(parsePlaylist(shareUrl(p.id)).id,p.id)
  await access('dist/'+p.art)
 }
 const html=await readFile('dist/index.html','utf8')
 assert.ok(!/spotify|librespot/i.test(html))
})
test('clock and player errors',()=>{
 assert.deepEqual([Infinity,0,61,3764].map(time),['0:00','0:00','1:01','1:02:44'])
 assert.match(playbackError(153),/referrer/);assert.match(playbackError(101),/owner/);assert.match(playbackError(100),/private/)
})
test('replacement discards stale callbacks, embedded controls remain available, playlist selection is forwarded',async t=>{
 const calls=[],frames=[],events=[]
 const stub={
  destroy(){calls.push('destroy')},playVideo(){calls.push('play')},playVideoAt(n){calls.push(n)},
  getPlaylist(){return ['abcdefghijk','bad','hijklmno123']},getPlaylistIndex(){return 2},getDuration(){return 101},getCurrentTime(){return 4},
  getVideoData(){return {title:'Selected item',video_id:'hijklmno123'}}
 }
 globalThis.document={createElement:()=>({})}
 globalThis.location={origin:'https://example.com'}
 globalThis.window={YT:{Player:class {constructor(frame,config){events.push(config.events);return stub}}}}
 const player=new Player({replaceChildren(){},append(f){frames.push(f)}},{ready(){calls.push('ready')},state(n){calls.push(n)},error(e){calls.push(e)}})
 t.after(()=>{player.close();delete globalThis.document;delete globalThis.window;delete globalThis.location})
 await player.open(id,0,true)
 events[0].onReady({target:stub})
 assert.equal(frames[0].referrerPolicy,'strict-origin-when-cross-origin')
 assert.equal(player.snapshot().title,'Selected item')
 assert.deepEqual(player.snapshot().ids,['abcdefghijk','','hijklmno123'])
 player.call('playVideoAt',2)
 await player.open(catalog[0].id,0,false)
 events[0].onStateChange({data:9});events[0].onError({data:2})
 events[1].onReady({target:stub});events[1].onStateChange({data:1})
 assert.deepEqual(calls,['ready','play',2,'destroy','ready',1])
 events[1].onAutoplayBlocked();assert.match(calls.at(-1),/Tap Play/)
})
