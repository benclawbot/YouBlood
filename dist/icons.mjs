const icons={
 install:'M6 14H4v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5h-2M12 3v12m-5-5 5 5 5-5',
 home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
 library:'M4 4v16M9 4v16m5-15 6 14',
 heart:'M20.6 5.7a5.5 5.5 0 0 0-7.8 0l-.8.8-.8-.8a5.5 5.5 0 0 0-7.8 7.8L12 22l8.6-8.5a5.5 5.5 0 0 0 0-7.8Z',
 history:'M3 4v6h6M3 10a9 9 0 1 1 1.4 7M12 7v5l3 2',
 folder:'M3 6a2 2 0 0 1 2-2h5l2 3h8q2 0 2 2v9q0 2-2 2H5a2 2 0 0 1-2-2Z',
 plus:'M5 12h14M12 5v14',close:'m6 6 12 12M6 18 18 6', check:'m4 13 5 5L20 6',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0zm-2 5 6 6',
 keyboard:'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8',
 left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',
 play:'M6 4q0-2 2-1l13 8q1.5 1 0 2L8 21q-2 1-2-1z', pause:'M5 4h4v16H5zM15 4h4v16h-4z',
 prev:'M5 5v14h1V5zm14 0L8 12l11 7z',next:'M19 5v14h-1V5zM5 5l11 7-11 7z',
 shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3m4-6c2-3 3-3 5-3h2m-3-3 3 3-3 3',
 repeat:'M3 11V9q0-4 4-4h13l-3-3m3 3-3 3M21 13v2q0 4-4 4H4l3 3m-3-3 3-3',
 volume:'M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
 queue:'M3 5h18M3 11h10M3 17h10m3-4 6 4-6 4z',
 visual:'M3 10v4m4-9v14m5-17v20m5-15v10m4-7v4',
 full:'M8 4H4v4m12-4h4v4M4 16v4h4m8 0h4v-4', small:'M4 8h4V4m12 4h-4V4M8 20v-4H4m12 4v-4h4',
 link:'M13 6l2-2a4 4 0 1 1 6 6l-4 4q-3 3-6 0M11 18l-2 2a4.25 4.25 0 0 1-6-6l4-4q3-3 6 0',
 edit:'m15 5 4 4M4 20l5-1L21 7q1-1 0-2l-2-2q-1-1-2 0L5 15Z',
 trash:'M4 6h16m-13 0 1 15h8l1-15M9 6V3h6v3',
 menu:'M3 6h18M3 12h18M3 18h18', info:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM12 11v5M12 7.5v.1',
 video:'M3 5h18v14H3zM10 9l5 3-5 3z',
}
export function icon(name,size=21){
 if(name==='youtube')return '<svg viewBox="0 0 28 20" width="'+size+'" aria-hidden="true"><rect width="28" height="20" rx="6" fill="#ff0033"/><path d="M11 5l9 5-9 5z" fill="white"/></svg>'
 const solid=['play','pause','prev','next'].includes(name)
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="'+(solid?'currentColor':'none')+'" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="'+(solid?1.25:1.85)+'"><path d="'+icons[name]+'"/></svg>'
}
