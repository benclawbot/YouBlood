// Liquid surfaces in a height field. Work in each drop's bounds and cache
// the studio lighting by surface normal so this also works without WebGL.
const {sin,cos,sqrt,exp,max,min,abs,PI,floor}=Math
const clamp=x=>max(0,min(1,x))
const frac=x=>x-floor(x)
const bell=x=>exp(-x*x)
const band=(x,w)=>clamp((1-abs(x))*w+.5)
const pack=(r,g,b)=>0xff000000|(min(255,b)<<16)|(min(255,g)<<8)|min(255,r)
let ruby
function lighting(){
 if(ruby)return ruby
 ruby=new Uint32Array(512*512)
 for(let j=0;j<512;j++)for(let i=0;i<512;i++){
  const x=(i-255.5)/256,y=(j-255.5)/256
  const z=sqrt(max(0,1-x*x-y*y))
  // Reflection vector, softbox and curved strip lights.
  const u=2*x*z,v=2*y*z,w=2*z*z-1
  const horizon=v-.21*u+.18*sin(5*u+w)
  const soft=bell((x+.34)/.39)*bell((y+.44)/.22)
  const panel=band((u+.55)/.32,8)*band((v+.62+.23*(u+.55))/.105,5)*clamp(w*5+1.2)
  const strip=band((u-.77+.2*v)/.046,4)*band((v+.29)/.38,5)*clamp(w*5+.3)
  const glint=bell((x+.375)/.078)*bell((y+.315)/.045)
  const gleam=bell((x-.24)/.24)*bell((y-.88+.28*x*x)/.025)
  const rim=bell((z-.18)/.103)*(.55+.45*cos(7*x+3*y))
  const ring=bell((z-.39)/.068)*(.52+.48*sin(10*x-4*y))
  const hot=bell((horizon-.77)/.32)*clamp(y*2+.5)
  const fire=bell((y-.44+.25*x+.22*sin(3*x))/.42)
  const rubyLight=clamp(.52-.38*x+.47*y+.32*sin(6*z+2*x-2*y))
  const reflection=panel*(.62+.35*cos(9*u+5))+.72*strip+.95*glint+.54*gleam
  const caustic=bell((z-.54+.09*sin(7*x+3*y))/.05)*clamp(.55+y)
  const streak=bell((x+.83-.19*y*y+.15*y)/.043)*bell((y-.14)/.54)
  const red=20+111*rubyLight+95*fire+112*hot+190*ring+188*rim+soft*128+260*reflection+116*caustic+221*streak
  const green=1+7*rubyLight+7*fire+24*hot+18*ring+66*rim+soft*19+236*reflection+50*caustic+73*streak
  const blue=7+21*rubyLight+10*fire+5*hot+18*ring+70*rim+soft*38+239*reflection+15*caustic+104*streak
  ruby[j*512+i]=pack(red,green,blue)
 }
 return ruby
}

// Union of squared heights. Blending where the two heights meet lets
// the beads grow a neck, merge and pull apart without hard seams.
function stamp(field,w,h,cx,cy,r,stretch=1,bend=0,sway=0){
 const left=max(0,floor(cx-r*1.6-abs(bend))),right=min(w,cx+r*1.6+abs(bend))
 const top=max(0,floor(cy-r*(stretch+.44))),bottom=min(h,cy+1.45*r)
 const rr=r*r,k=1.55*rr
 for(let y=top;y<bottom;y++){
  const a=(cy-y)/r,u=max(0,a/stretch)
  const axis=cx+bend*u*u+sway*a
  const p=1-u*u
  const section=a<=0?1-a*a:stretch===1?p:p*p*p-2*max(0,u-.86)**2
  const span=rr*section
  for(let x=left,i=y*w+x;x<right;x++,i++){
   const dx=x-axis,s=span-dx*dx,b=field[i],q=max(k-abs(s-b),0)
   field[i]=max(s,b)+q*q/(4*k)
  }
 }
}
function backdrop(w,h){
 const base=new Uint32Array(w*h)
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const u=x/w-.5,v=y/h-.5
  const g=exp(-8*u*u-6*v*v)
  const band=exp(-26*(v+.55*u)**2)
  const light=g*(.4+.6*band)
  base[i]=pack(6+45*light+9*band,2+2*g,9+11*light+6*band)
 }
 return base
}
function spark(buf,w,h,cx,cy,r,power){
 const f=1/(r*r)
 for(let y=max(0,floor(cy-r));y<min(h,cy+r);y++){
  for(let x=max(0,floor(cx-r));x<min(w,cx+r);x++){
   const d=1-((x-cx)**2+(y-cy)**2)*f
   if(d<=0)continue
   const k=d*d*power,i=y*w+x,b=buf[i]
   buf[i]=pack((b&255)+k,((b>>8)&255)+k*.06,((b>>16)&255)+k*.14)
  }
 }
}
export function drops(w,h){
 const env=lighting(),field=new Float32Array(w*h),base=backdrop(w,h)
 const scale=min(w,h),aspect=w/h
 return (buf,t,bass,treble)=>{
  const pulse=bass-.4,phase=t*1.65
  const cx=w*.5+scale*(.049*sin(phase)+.032*sin(.73*t))
  const cy=h*.5+scale*(.073+.047*cos(1.96*t)+.027*sin(phase)-.053*pulse)
  const size=scale*(.216+.039*pulse+.012*sin(t*2.6))
  buf.set(base)
  field.fill(-w*h)
  spark(buf,w,h,cx,cy,scale*(.53+.09*bass),49+52*bass)
  // The out-of-focus embers behind the main surface use fixed seeds.
  for(let i=1;i<=94;i++){
   const id=frac(i*.618034),depth=frac(i*.34713)
   const x=w*(id+.044*sin(1.4*i+t*(.16+depth*.5)))
   const y=h*(1.3*frac(i*.4437+t*(.04+depth*.084))-.15)
   spark(buf,w,h,x,y,max(1.4,scale*(i%8===0?.06:.002+.015*depth*depth)),i%8===0?23:36+140*depth)
  }
  // Beads shed from the tip and base. The body rocks with the low end.
  stamp(field,w,h,cx,cy,size,1.84+.14*cos(phase),scale*.064*sin(2.33*t),scale*.021*cos(phase))
  const top=cy-size*(1.58+.15*cos(phase))
  stamp(field,w,h,cx+scale*.05*sin(2.33*t),top-scale*.047*(1+sin(3.2*t)),size*(.1+.05*bass))
  const fall=frac(t*.53+.24)
  stamp(field,w,h,cx+scale*.024*sin(t*3),cy+size*(.72+2.1*fall*fall),size*(.25+.16*(1-fall)),1.53,0,0)
  // Two streams arc in and out of contact with the central drop.
  for(let i=0;i<6;i++){
   const side=i%2?1:-1,n=i>>1,a=t*(1.56-.23*n)+n*2.1+i*.83
   const gap=.32+n*.152+.127*sin(a)+.09*pulse
   const x=cx+scale*side*gap*min(1,.78*aspect)
   const y=h*.5+scale*(.233*sin(.79*a+i*3)+.096*cos(1.65*a))
   const r=scale*(.089-.018*n+.015*sin(a+.5)+.018*treble)
   stamp(field,w,h,x,y,r,i%3===0?1.67:1,r*.22*sin(a),r*.12*cos(a))
   stamp(field,w,h,x+side*r*(1.75+.68*cos(a*2)),y+r*.9*sin(a*1.72),r*.32)
  }
  for(let i=1;i<=41;i++){
   const speed=frac(i*.74213)
   const x=w*(frac(i*.618034)+.039*sin(i+t*(.37+speed*.7)))
   const y=h*(frac(i*.29674+t*(.068+.228*speed))*1.36-.18)
   const r=scale*(.005+.021*speed*speed*speed)*(1+.46*treble)
   stamp(field,w,h,x,y,r,i%5===0?1.7:1)
  }
  // Reconstruct the normal of z=sqrt(field) by finite differences.
  // Two small moving waves bend the specular lines along the surface.
  for(let y=1;y<h-1;y++){
   const bend=.068*sin(16*y/scale+t*2.5)+.039*cos(27*y/scale-t*3.3)
   const turn=.047*sin(21*y/scale-1.7*t)
   for(let i=y*w+1,end=i+w-2;i<end;i++){
    const z2=field[i]
    if(z2<=0)continue
    const dx=(field[i-1]-field[i+1])*.25,dy=(field[i-w]-field[i+w])*.25
    const norm=sqrt(dx*dx+dy*dy+z2),z=sqrt(z2)
    const nx=dx+bend*z,ny=dy+turn*z
    const k=255/sqrt(nx*nx+ny*ny+z2)
    const color=env[((256+ny*k)|0)*512+((256+nx*k)|0)]
    if(z2>=norm){buf[i]=color;continue}
    const alpha=z2/norm,old=buf[i]
    buf[i]=pack((color&255)*alpha+(old&255)*(1-alpha),((color>>8)&255)*alpha+((old>>8)&255)*(1-alpha),((color>>16)&255)*alpha+((old>>16)&255)*(1-alpha))
   }
  }
 }
}

// A swirling tunnel of dyed folds, inspired by Bloodify's Melt. Cache the
// polar coordinates and angular harmonics instead of tracing rays per frame.
export function melt(w,h){
 const count=w*h,s=min(w,h),depth=new Float32Array(count),angle=new Float32Array(count)
 const lut=new Float32Array(4096)
 for(let k=0;k<4096;k++)lut[k]=sin(2*PI*k/4096)
 const wave=a=>lut[(a*651.89865)&4095]
 const palette=[[39,0,123],[166,0,255],[255,12,88],[255,147,17],[255,49,117],[63,13,224],[0,231,255],[39,0,123]]
 const dye=new Uint32Array(4096)
 for(let i=0;i<4096;i++){
  const p=i*7/4096,j=floor(p),f=frac(p)
  dye[i]=pack(...palette[j].map((a,c)=>a+(palette[j+1][c]-a)*f))
 }
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const u=(x-w*.5)/s,v=(y-h*.5)/s
  depth[i]=Math.log(.006+u*u+v*v)
  angle[i]=Math.atan2(v,u)
 }
 return (buf,t,bass,treble)=>{
  for(let i=0;i<count;i++){
   const d=depth[i],a=angle[i]+.72*d-t*.51
   const stir=wave(3*a-t*.82+wave(d*3-t*2.5))+wave(a*5+1.2*d+t*1.25)*.41
   const fold=d*5-t*3.9+stir*(1.48+.5*bass)+wave(2*a+t*.74+stir)*1.1
   const f=wave(fold),crest=max(0,wave(fold+.82))
   const color=dye[((2*a+.67*d+1.8*stir+.54*f+t*.7)*651.9)&4095]
   const peak=max(0,wave(fold*3+stir))
   const c4=crest*crest*crest*crest,p4=peak*peak*peak*peak
   const shine=(c4*c4*c4*c4*(.54+.64*treble)+.18*p4*p4)*124
   const light=clamp((d+5.1)*.62),b=(.64+.43*f+.14*wave(4*a+2*stir))*light
   buf[i]=pack(6+(color&255)*b+shine*light,1+((color>>8)&255)*b+shine*light,12+((color>>16)&255)*b+shine*light)
  }
 }
}
