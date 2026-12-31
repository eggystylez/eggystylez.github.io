// The public viewer uses rendered angles. CAD, scans and firmware never enter it.
;(() => {
  'use strict'
  const products = {
    golf: ['Volkswagen', 'Golf 7', 'KULT Dash', 'MQB', 'Дисплей в центральном дефлекторе. Слева — приборы, справа — регулируемый поток воздуха.', 'Центральный дефлектор'],
    porsche: ['Porsche', '992', 'KULT Dash', 'MG1', 'Концепт корпуса с круглым дисплеем 1,85″. На экране — показания из симулятора Porsche.', 'Концепт корпуса'],
    supra: ['Toyota', 'GR Supra', 'KULT Dash', 'A90', 'Вертикальный дисплей в левой части рамки. Показан первый вариант корпуса с задней панелью B.', 'Рамка V1 · вариант B'],
    haldex: ['KULT', 'Haldex', 'Контроллер', 'Gen 5', 'Корпус V6 для контроллера полного привода. Поверните модель, чтобы рассмотреть крышку и кабельные вводы.', 'Корпус V6']
  }
  const paths = {
    cube:'M12 2 3 7v10l9 5 9-5V7L12 2Zm-9 5 9 5 9-5m-9 5v10',
    expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
    close:'M5 5l14 14M19 5 5 19',
    prev:'m14 6-6 6 6 6', next:'m10 6 6 6-6 6',
    play:'M8 5v14l11-7z', stop:'M8 5v14m8-14v14',
    reset:'M4 10a8 8 0 1 1 1 6M4 4v6h6'
  }
  const icon = key => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'"/></svg>'
  const control = (key,label) => '<button type="button" class="view-icon '+key+'" title="'+label+'" aria-label="'+label+'">'+icon(key)+'</button>'
  const wrap = frame => (frame % 48 + 48) % 48
  function viewer(root, product, first, expanded=false) {
    root.innerHTML = '<div class="view-bar"><span>'+icon('cube')+' 3D · 360°</span>'+
      (expanded ? control('close','Закрыть') : control('expand','Открыть на весь экран'))+'</div>'+
      '<div class="rotation" role="slider" tabindex="0" aria-label="Ракурс модели" aria-valuemin="0" aria-valuemax="352.5">'+
      '<img class="still" draggable="false" alt="" width="960" height="560"><div class="crop"></div></div>'+
      '<div class="view-tools">'+control('prev','Повернуть влево')+control('play','Начать вращение')+
      '<span class="view-hint" role="status">Потяните для поворота</span>'+control('reset','Исходный ракурс')+control('next','Повернуть вправо')+'</div>'
    const find = cls => root.querySelector('.'+cls)
    const slider=find('rotation'), still=find('still'), crop=find('crop'), atlas=new Image()
    atlas.className='angles'
    atlas.draggable=false
    atlas.alt=''
    const play=find('play'), hint=find('view-hint')
    let frame=first, timer=null, drag=null, loading=false, ready=false
    still.src=product+'-view.webp'
    still.alt=products[product][0]+' '+products[product][1]+' · '+products[product][5]
    slider.setAttribute('aria-description',still.alt+'. Поверните стрелками, Home возвращает первый ракурс.')
    function paint() {
      slider.setAttribute('aria-valuenow',String(frame*7.5))
      slider.setAttribute('aria-valuetext',String(frame*7.5).replace('.',',')+'°')
      if (!ready) return
      // Move the sheet by whole frame widths without using a WebGL context.
      atlas.style.left=-(frame%6)*100+'%'
      atlas.style.top=-Math.floor(frame/6)*100+'%'
      slider.classList.add('loaded')
      hint.textContent=frame===0 && !timer ? 'Потяните для поворота' : String(frame*7.5).replace('.',',')+'°'
    }
    function stop() {
      clearInterval(timer)
      timer=null
      play.innerHTML=icon('play')
      play.title='Начать вращение'
      play.setAttribute('aria-label',play.title)
    }
    function load() {
      if (ready || loading) return
      loading=true
      hint.textContent='Загрузка ракурсов…'
      atlas.onload=()=>{
        if(!slider.isConnected) return
        crop.append(atlas)
        ready=true
        loading=false
        paint()
      }
      atlas.onerror=()=>{
        stop()
        loading=false
        frame=0
        paint()
        hint.textContent='Нажмите ▶ ещё раз'
      }
      atlas.src=product+'-spin.webp'
    }
    function move(to) {
      frame=wrap(to)
      if(frame!==0) load()
      paint()
    }
    function step(by) {stop();move(frame+by)}
    play.onclick=()=>{
      if(timer){stop();paint();return}
      load()
      play.innerHTML=icon('stop')
      play.title='Остановить вращение'
      play.setAttribute('aria-label',play.title)
      timer=setInterval(()=>{if(ready)move(frame+1)},95)
    }
    find('prev').onclick=()=>step(-2)
    find('next').onclick=()=>step(2)
    find('reset').onclick=()=>step(-frame)
    slider.onkeydown=e=>{
      const by={ArrowLeft:-1,ArrowRight:1,ArrowDown:-1,ArrowUp:1,Home:-frame,End:47-frame}
      if(!Object.hasOwn(by,e.key)) return
      e.preventDefault()
      step(by[e.key])
    }
    slider.onpointerdown=e=>{
      if(!e.isPrimary || e.button!==0) return
      stop()
      slider.setPointerCapture(e.pointerId)
      drag={id:e.pointerId,x:e.clientX,from:frame}
      load()
    }
    slider.onpointermove=e=>{
      if(drag && drag.id===e.pointerId) move(drag.from+Math.round((e.clientX-drag.x)*48/slider.clientWidth))
    }
    slider.onlostpointercapture=()=>{drag=null}
    if(expanded) {
      find('close').onclick=()=>root.closest('dialog').close()
      load()
    }else{
      find('expand').onclick=()=>{
        stop()
        show(product,frame,last=>move(last))
      }
    }
    move(first)
    return {stop,angle:()=>frame}
  }
  function show(product,angle=0,onClose) {
    const [make,model,,,,note]=products[product]
    const modal=document.createElement('dialog')
    modal.className='viewer-dialog'
    modal.setAttribute('aria-labelledby','model-title')
    modal.innerHTML='<div class="turntable"></div><div class="model-info"><h2 id="model-title">'+make+' '+model+'</h2><span>'+note+'</span></div>'
    document.body.append(modal)
    const big=viewer(modal.querySelector('.turntable'),product,angle,true)
    modal.onclose=()=>{
      big.stop()
      modal.remove()
      onClose?.(big.angle())
    }
    modal.showModal()
  }
  for (const btn of document.querySelectorAll('[data-view]')) {
    const target=btn.querySelector('span') || btn
    target.insertAdjacentHTML('afterbegin',icon('cube'))
    btn.onclick=()=>show(btn.dataset.view)
  }
  const area=document.getElementById('showcase')
  if(!area) return
  let current=viewer(area,'golf',0)
  const picks=document.querySelectorAll('.pick')
  for (const pick of picks) {
    pick.onclick=()=>{
      current.stop()
      const id=pick.dataset.product
      const [make,model,family,series,description]=products[id]
      for(const other of picks) other.setAttribute('aria-pressed',String(other===pick))
      document.getElementById('family').innerHTML=family+' <span>'+series+'</span>'
      document.getElementById('product').innerHTML=make+'<br><span>'+model+'</span>'
      document.getElementById('caption').textContent=description
      document.querySelector('.open-device').href=id+'.html'
      document.querySelector('.update-device').href=id+'.html#updates'
      current=viewer(area,id,0)
      if (area.getBoundingClientRect().top<0) document.querySelector('.studio').scrollIntoView({block:'start'})
    }
  }
})()
