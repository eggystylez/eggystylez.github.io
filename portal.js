// No traffic to Telegram until the visitor activates a link.
;(() => {
  'use strict'
  const find = id => document.getElementById(id)
  const editor = find('editor')
  if (editor) {
    const model = find('model'), message = find('message'), telegram = find('telegram')
    const result = find('copy-result'), draftLink = telegram.href
    const params = new URLSearchParams(location.search)
    const buttons = editor.querySelectorAll('[data-intent]')
    const drafts = new Map()
    let intent = params.get('mode') === 'support' ? 'support' : 'order'
    if (Array.from(model.options).some(option => option.value === params.get('model'))) {
      model.value = params.get('model')
    }
    const key = () => model.value + '-' + intent
    const updateLink = () => {
      const text = message.value.trim()
      result.textContent = ''
      if (text) {
        telegram.href = draftLink + '?text=' + encodeURIComponent(text)
        telegram.removeAttribute('aria-disabled')
      } else {
        telegram.removeAttribute('href')
        telegram.setAttribute('aria-disabled','true')
        result.textContent = 'Введите сообщение для отправки.'
      }
      find('copy-message').disabled = !text
    }
    function selectModel(remember=false) {
      if (remember && /^https?:$/.test(location.protocol)) {
        const url = new URL(location.href)
        url.searchParams.set('model',model.value)
        url.searchParams.set('mode',intent)
        history.replaceState(null,'',url)
      }
      const selected = model.selectedOptions[0]
      find('price').textContent = selected.dataset.price
      find('hardware').textContent = selected.dataset.hardware
      find('product-image').src = model.value + '-view.webp'
      find('product-link').href = model.value + '.html'
      const description = 'Открыть ' + selected.textContent + ' в новой вкладке'
      find('product-link').title = description
      find('product-link').setAttribute('aria-label', selected.dataset.price + ' ' + selected.dataset.hardware + ' · ' + description)
      for (const button of buttons) {
        button.setAttribute('aria-pressed',String(button.dataset.intent === intent))
      }
      find('hint').textContent = intent === 'support'
        ? 'Добавьте ревизию, версию и текст ошибки. Не указывайте пароли и ключи.'
        : 'Можно добавить год, двигатель и город. VIN, телефон и точный адрес не нужны.'
      message.value = drafts.get(key()) ?? selected.dataset[intent]
      updateLink()
    }
    message.addEventListener('input', () => {
      drafts.set(key(), message.value)
      updateLink()
    })
    for (const button of buttons) button.onclick = () => {
      intent = button.dataset.intent
      selectModel(true)
    }
    model.addEventListener('change', () => selectModel(true))
    // History navigation can restore native fields after the deferred script ran.
    window.addEventListener('pageshow', event => {
      if (!event.persisted && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') return
      setTimeout(() => {
        drafts.set(key(),message.value)
        selectModel()
      },0)
    })
    telegram.addEventListener('click',updateLink)
    find('copy-message').onclick = async () => {
      try {
        await navigator.clipboard.writeText(message.value)
        result.textContent = 'Сообщение скопировано.'
      } catch {
        message.focus()
        message.select()
        result.textContent = 'Текст выделен. Выберите «Копировать» в меню устройства.'
      }
    }
    selectModel()
    editor.hidden = false
  }
  const filters = document.querySelector('.filters')
  if (filters) {
    filters.hidden = false
    for (const button of filters.querySelectorAll('button')) button.onclick = () => {
      for (const item of filters.children) item.setAttribute('aria-pressed', String(button === item))
      for (const item of document.querySelectorAll('[data-family]')) {
        item.hidden = button.dataset.filter !== 'all' && item.dataset.family !== button.dataset.filter
      }
    }
  }
  // Match keyboard navigation to the visual order of the mobile hero.
  const media = document.querySelector('.hero :is(.preview,.turntable)')
  if (media) {
    const copy = document.querySelector('.hero .copy')
    const narrow = matchMedia('(max-width:820px)')
    const layout = () => {
      const focused = media.contains(document.activeElement) && document.activeElement
      if (narrow.matches) copy.querySelector('h1').after(media)
      else copy.after(media)
      if (focused) focused.focus({preventScroll:true})
    }
    narrow.addEventListener('change', layout)
    layout()
  }
  const openAnchor = () => {
    const target = document.getElementById(location.hash.slice(1))
    if (target?.matches('details')) target.open = true
  }
  openAnchor()
  window.addEventListener('hashchange',openAnchor)
})()
