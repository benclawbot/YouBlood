// Source IDs, never media URLs. YouTube owns the playable queue.
export const catalog = [
  ['PL1B627337ED6F55F0','Tiny Desk Concerts','NPR Music','c01.jpg','Live sessions'],
  ['UUGBpxWJr9FNOcFYA5GkKrMg','Boiler Room','DJ sets','cover-0.webp','Club music'],
  ['PLWa4R2I19VH7Mtxo3VvqwnNlXgLpf4_d3','A COLORS SHOW','COLORS','cover-1.webp','Studio sessions'],
  ['UUPKT_csvP72boVX0XrMtagQ','Cercle','Electronic','cover-2.webp','Live sets'],
  ['UUSJ4gkVC6NrvII8umztf0Ow','Lofi Girl','Beats to study to','cover-3.webp','Lo-fi hip hop'],
  ['UU3I2GFN_F8WudD_2jUZbojA','KEXP','Live performances','cover-4.webp','Indie'],
  ['UUIdy9BaEy8QTU80L9diHP9A','Jazz Night','Jazz Night in America','cover-5.webp','Live jazz'],
  ['UUD-4g5w1h8xQpLaNS_ghU4g','NewRetroWave','Synthwave','c09.jpg','Electronic'],
  ['UU34DbNyD_0t8tnOc5V38Big','Deutsche Grammophon','Classical','c02.jpg','Orchestral'],
  ['UUP108sGgYT_TlG2YRColGcg','Jazz at Lincoln Center','Jazz','c03.jpg','Live sessions'],
  ['UU2Qw1dzXDBAZPwS7zm37g8g','COLORS','Artist sessions','c13.jpg','New discoveries'],
].map(([id,name,by,file,genre])=>({id,name,by,art:'art/'+file,genre}))
export const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{10,128}$/.test(id)
export const videoId = id => typeof id === 'string' && /^[\w-]{11}$/.test(id)
export const shareUrl = id => 'https://www.youtube.com/playlist?list='+encodeURIComponent(id)
export function parsePlaylist(raw) {
  const value = raw.trim()
  let id, index = 0
  if (/^(?:PL|UU|OLAK5uy|RD|FL|PL_|TL|LL|UUL|VL|EC)[\w-]+$/.test(value)) id = value
  else {
    let url
    try { url = new URL(/^https?:\/\//i.test(value) ? value : 'https://'+value) } catch {}
    if (!url || url.username || url.password || url.port ||
       !/^(?:(?:www\.|m\.|music\.)?youtube\.com|(?:www\.)?youtube-nocookie\.com|youtu\.be)$/.test(url.hostname))
      throw Error('Paste a YouTube playlist link or a playlist ID.')
    id = url.searchParams.get('list')
    const n = Number(url.searchParams.get('index'))
    if (Number.isSafeInteger(n) && n > 0 && n <= 5000) index = n-1
  }
  if (id === 'WL' || id === 'LL') throw Error('This personal list needs your account. Share a public or unlisted playlist instead.')
  if (!validId(id)) throw Error('The link needs a playlist. Copy its share link with “list=” in it.')
  return {id,index}
}
export function makeList(id,name='') {
  const known = catalog.find(p=>p.id===id)
  const file=['c02','c09','c13','c16','c03','c01'][[...id].reduce((n,c)=>n+c.charCodeAt(0),0)%6]
  const entry=known || {id,by:'YouTube playlist',art:'art/'+file+'.jpg'}
  return {...entry,name:name.trim().slice(0,100)||known?.name||'Playlist · '+id.slice(-6)}
}
export function update(items,item,limit=300) {
  return [item,...items.filter(other=>other.id!==item.id)].slice(0,limit)
}
export function time(seconds) {
  if(!Number.isFinite(seconds)||seconds<0) return '0:00'
  const s=Math.floor(seconds), m=Math.floor(s/60)
  return (m>=60?Math.floor(m/60)+':'+String(m%60).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')
}
export function embedUrl(id,origin,index=0) {
  if(!validId(id)) throw Error('Invalid playlist')
  const params=new URLSearchParams({listType:'playlist',list:id,enablejsapi:'1',playsinline:'1',controls:'1',origin,autoplay:'0'})
  if(index) params.set('index',String(index))
  return 'https://www.youtube.com/embed/videoseries?'+params
}
export function playbackError(code) {
  return ({
    2:'Check the playlist link. YouTube rejected this video ID.',
    5:'The video could not be played in this browser. Try the next one.',
    100:'This video is private or has been removed. Try the next one.',
    101:'The owner only allows playback on YouTube. Try the next video or open YouTube.',
    150:'The owner only allows playback on YouTube. Try the next video or open YouTube.',
    153:'YouTube could not verify this player. Allow the site referrer, or open YouTube.'
  })[code]||'YouTube could not play this item. Check access or try the next video.'
}
