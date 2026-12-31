// An MG1 demo is not reusable after a WASM startup trap. Discard its memory
// and retry with a new instance before exposing an API or scheduling a frame.
async function startMg1(bytes, imports) {
  for (let attempt = 0; ; attempt++) {
    try {
      const instance = attempt === 0
        ? (await WebAssembly.instantiate(bytes, imports)).instance
        : new WebAssembly.Instance(new WebAssembly.Module(bytes), imports)
      const core = instance.exports
      core._initialize()
      core.demo_init()
      return core
    } catch (error) {
      if (!(error instanceof WebAssembly.RuntimeError) || attempt >= 2) throw error
      await new Promise(resolve => setTimeout(resolve, 32))
    }
  }
}

// Public display previews run the exported, unmodified offline simulator modules.
;(() => {
  const cv = document.querySelector('.preview canvas')
  const ctx = cv.getContext('2d')
  const caption = document.querySelector('.control span')
  const mg1 = document.documentElement.classList.contains('porsche')
  const a90 = document.documentElement.classList.contains('supra')
  const meters = document.querySelector('.meters')
  const controls = document.querySelectorAll('.control button')
  const size = cv.width * cv.height * 4
  let core, touch, fb, img, preparing = false, current = -1
  let last, uptime = 0, pending = 0, visible = false, press = null
  let meterUpdate = false, keyboardTouch = null

  async function prepare() {
    preparing = true
    try {
      const imports = mg1 ? {env:{demo_brightness:v=>cv.style.filter='brightness('+(0.3+0.7*v/255)+')'}} : {}
      const bytes = Uint8Array.from(atob(wasm), c => c.charCodeAt(0))
      const x = mg1 ? await startMg1(bytes,imports) : (await WebAssembly.instantiate(bytes, imports)).instance.exports
      if (!mg1) x.sim_init()
      fb = mg1 ? x.demo_fb() : x.sim_fb()
      touch = mg1 ? x.demo_touch : x.sim_pointer
      core = x
      for (const button of controls) button.disabled = false
      sync()
    } catch (error) {
      console.error('KULT Dash preview', error.name, error.message)
      caption.textContent = 'Не удалось загрузить демо'
    }
  }

  function showMeters() {
    const start = core.demo_phone_settings()
    const bytes = new Uint8Array(core.memory.buffer)
    const settings = JSON.parse(new TextDecoder().decode(bytes.subarray(start, bytes.indexOf(0,start))))
    meters.querySelectorAll('button').forEach((button,i) => {
      button.textContent = settings.names[settings.s.cells[i]].l
      button.setAttribute('aria-label', button.textContent + ' · сменить показание ' + (i+1))
    })
    meterUpdate = false
  }
  if (meters) {
    // The four tappable cells on the native 360 × 360 display, in reading order.
    const cells = [[128,230],[232,230],[139,280],[221,280]]
    meters.querySelectorAll('button').forEach((button,i) => {
      button.onclick = () => {
        if (press || keyboardTouch || core.demo_id() !== 0) return
        keyboardTouch = {point:cells[i],until:uptime+100}
        touch(...cells[i],1)
      }
    })
  }
  function frame(now) {
    pending = 0
    const dt = last == null ? 34 : now-last
    if (dt >= 30) {
      const elapsed = Math.min(150,Math.round(dt))
      last = now
      uptime += elapsed
      if (keyboardTouch && uptime >= keyboardTouch.until) {
        touch(...keyboardTouch.point,0)
        keyboardTouch = null
        meterUpdate = true
      }
      if (mg1) core.demo_step(uptime)
      else core.sim_step(elapsed)
      if (!img || img.data.buffer !== core.memory.buffer) {
        img = new ImageData(new Uint8ClampedArray(core.memory.buffer, fb, size),cv.width,cv.height)
      }
      ctx.putImageData(img,0,0)
      if (a90) cv.style.filter = 'brightness('+Math.min(1,0.25+0.75*core.sim_bright()/200)+')'
      const id = mg1 ? core.demo_id() : core.sim_cur()
      const idx = mg1 ? core.demo_page() : pages.findIndex(([p]) => +p===id)
      const page = pages[mg1 ? id : idx]
      if (page && current !== idx) {
        current = idx
        const count = mg1 ? core.demo_page_count() : pages.length
        caption.textContent = String(idx+1).padStart(2,'0')+' / '+count+'  ·  '+page[1]
        if (meters) {
          meters.hidden = id !== 0
          meterUpdate = true
        }
      }
      if (meters && !meters.hidden && meterUpdate) showMeters()
    }
    pending = requestAnimationFrame(frame)
  }
  function sync() {
    if (!visible || document.hidden || document.querySelector('dialog[open]')) {
      cancelAnimationFrame(pending)
      pending = 0
      last = undefined
      return
    }
    if (!core) {
      if (!preparing) prepare()
    } else if (!pending) pending = requestAnimationFrame(frame)
  }
  document.addEventListener('visibilitychange',sync)
  new MutationObserver(sync).observe(document.body,{childList:true})
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => {
      visible = entries[entries.length-1].isIntersecting
      sync()
    }).observe(cv)
  } else {
    visible = true
    sync()
  }
  function go(direction) {
    if (!core) return
    if (mg1) core.demo_navigate(direction)
    else core.sim_page(+pages[(current+direction+pages.length)%pages.length][0])
  }
  controls.forEach((button,i) => {
    button.disabled = true
    button.onclick = () => go(i ? 1 : -1)
  })
  function point(e) {
    const r = cv.getBoundingClientRect()
    return [Math.round((e.clientX-r.left)*cv.width/r.width), Math.round((e.clientY-r.top)*cv.height/r.height)]
  }
  cv.onpointerdown = e => {
    if (!core || press || keyboardTouch || e.button !== 0) return
    cv.setPointerCapture(e.pointerId)
    const [px,py] = point(e)
    press = {pointer:e.pointerId,px,py,page:current,brightness:mg1 && core.demo_id()===8 && py>=277 && py<=318 && px>=169}
    touch(px,py,1)
    e.preventDefault()
  }
  cv.onpointermove = e => { if (press?.pointer === e.pointerId) touch(...point(e),1) }
  cv.onpointerup = cv.onpointercancel = e => {
    if (press?.pointer !== e.pointerId) return
    const start = press
    press = null
    const cancelled = e.type === 'pointercancel'
    const [px,py] = mg1 && cancelled ? [-1,-1] : point(e)
    touch(px,py,0)
    meterUpdate = true
    if (!mg1 || cancelled || start.brightness || start.page !== core.demo_page()) return
    const dx = px-start.px, dy = py-start.py
    if (Math.abs(dx)>=30 && Math.abs(dx)>Math.abs(dy)*1.25) go(dx<0 ? 1 : -1)
  }
})()
