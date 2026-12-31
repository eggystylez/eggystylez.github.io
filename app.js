const $=s=>document.querySelector(s)
for(const a of document.querySelectorAll('.sim')) a.href=simFile
$('#wave').innerHTML=Array.from({length:48},(_,i)=>`<path d="M 260 540 C 810 ${520-i*7},960 ${-110+i*15},1560 ${120+i*5}" fill="none" stroke="#fa2134" opacity="${i===15?.85:.16}" />`).join('')
// Drive the same offline WebAssembly modules as the stand-alone simulators.
// MG1 uses absolute time and profile-specific page order. A90 and MQB use deltas.
const cv=$('canvas'), ctx=cv.getContext('2d')
const mg1=document.documentElement.classList.contains('porsche')
const a90=document.documentElement.classList.contains('supra')
const imports=mg1 ? {env:{demo_brightness:v=>cv.style.filter='brightness('+(0.3+0.7*v/255)+')'}} : {}
const x=new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(wasm),c=>c.charCodeAt(0))),imports).exports
if(mg1){
  x._initialize()
  x.demo_init()
}else{
  x.sim_init()
}
const fb=mg1?x.demo_fb():x.sim_fb()
const size=cv.width*cv.height*4
let img,last=0,current=-1
function frame(now){
  if(now-last>=30){
    if(mg1) x.demo_step(now)
    else x.sim_step(Math.min(150,Math.round(now-last)))
    last=now
    if(!img || img.data.buffer!==x.memory.buffer){
      img=new ImageData(new Uint8ClampedArray(x.memory.buffer,fb,size),cv.width,cv.height)
    }
    ctx.putImageData(img,0,0)
    if(a90) cv.style.filter='brightness('+Math.min(1,0.25+0.75*x.sim_bright()/200)+')'
    const id=mg1?x.demo_id():x.sim_cur()
    const idx=mg1?x.demo_page():pages.findIndex(([p])=>+p===id)
    const page=pages[mg1?id:idx]
    if(page){
      current=idx
      const count=mg1?x.demo_page_count():pages.length
      const label=String(idx+1).padStart(2,'0')+' / '+count+'  ·  '+page[1]
      const caption=$('.control span')
      if(caption.textContent!==label)caption.textContent=label
    }
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
function go(direction){
  if(mg1) x.demo_navigate(direction)
  else x.sim_page(+pages[(current+direction+pages.length)%pages.length][0])
}
document.querySelectorAll('.control button').forEach((b,i)=>b.onclick=()=>go(i?1:-1))
const touch=mg1?x.demo_touch:x.sim_pointer
let press=null
function point(e){
  const r=cv.getBoundingClientRect()
  return [Math.round((e.clientX-r.left)*cv.width/r.width), Math.round((e.clientY-r.top)*cv.height/r.height)]
}
cv.onpointerdown=e=>{
  if(press || e.button!==0)return
  cv.setPointerCapture(e.pointerId)
  const [px,py]=point(e)
  press={pointer:e.pointerId,px,py,page:current,brightness:mg1 && x.demo_id()===8 && py>=277 && py<=318 && px>=169}
  touch(px,py,1)
  e.preventDefault()
}
cv.onpointermove=e=>{if(press?.pointer===e.pointerId)touch(...point(e),1)}
cv.onpointerup=cv.onpointercancel=e=>{
  if(press?.pointer!==e.pointerId)return
  const start=press
  press=null
  const cancelled=e.type==='pointercancel'
  const [px,py]=mg1&&cancelled?[-1,-1]:point(e)
  touch(px,py,0)
  // MG1 also handles short horizontal swipes outside the LVGL gesture area.
  if(!mg1 || cancelled || start.brightness || start.page!==x.demo_page())return
  const dx=px-start.px,dy=py-start.py
  if(Math.abs(dx)>=30 && Math.abs(dx)>Math.abs(dy)*1.25)go(dx<0?1:-1)
}
