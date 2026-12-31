// The only file access is the file explicitly picked by the visitor.
;(() => {
  const get = id => document.getElementById(id)
  const releases = typeof exhaustReleases === 'undefined' ? null : exhaustReleases
  if (!releases) {
    get('channel').textContent = 'Нет данных'
    get('changes').textContent = 'Не удалось прочитать каталог Exhaust. Проверьте комплект файлов сайта.'
  } else if (releases.length) {
    const [current, ...previous] = releases
    get('version').textContent = 'v'+current.v
    get('channel').textContent = current.v.includes('-rc') ? 'Тестовая версия' : 'Выпуск'
    get('changes').textContent = current.date+' · '+current.title
    get('expected').value = current.hash
    for (const item of previous) {
      const row = document.createElement('p')
      row.textContent = 'v'+item.v+' · '+item.date+' · '+item.title
      const code = document.createElement('code')
      code.textContent = item.hash
      row.append(code)
      get('archive').append(row)
    }
    get('history').hidden = !previous.length
  }

  const input = get('ota'), expected = get('expected'), result = get('result')
  let digest = ''
  function report(state, message) {
    const invalidSum = state === 'wrong' && Boolean(digest)
    expected.setAttribute('aria-invalid', String(invalidSum))
    input.setAttribute('aria-invalid', String(state === 'wrong' && !digest))
    result.dataset.state = state
    result.textContent = message
    if (digest) {
      const code = document.createElement('code')
      code.textContent = digest
      result.append(code)
    }
  }
  function compare() {
    if (!digest) return
    const reference = expected.value.trim().toLowerCase()
    const known = releases?.find(r => r.hash === digest)
    const version = known ? ' · v'+known.v : ''
    if (!reference) return report('computed','SHA-256 файла'+version)
    if (!/^[\da-f]{64}$/.test(reference)) {
      return report('wrong','В сумме должно быть 64 символа от 0 до 9 и от A до F.')
    }
    if (reference !== digest) return report('wrong','Суммы не совпадают. Проверьте выбранный файл.')
    report('match','Контрольные суммы совпадают'+version+'. Совместимость с платой проверьте отдельно.')
  }
  expected.addEventListener('input', compare)
  input.addEventListener('change', async () => {
    const file = input.files[0]
    digest = ''
    get('filename').textContent = file?.name || 'Файл не выбран'
    if (!file) return report('empty','')
    if (!/\.bin$/i.test(file.name) || !file.size || file.size > 8 * 1024 * 1024) {
      return report('wrong','Выберите непустой файл .bin размером до 8 МБ.')
    }
    if (!globalThis.crypto?.subtle) return report('error','Откройте страницу локально или через HTTPS для проверки SHA-256.')
    report('busy','Вычисляем SHA-256…')
    try {
      const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
      if (file !== input.files[0]) return
      digest = Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2,'0')).join('')
      compare()
    } catch {
      if (file === input.files[0]) report('error','Не удалось прочитать файл. Выберите его повторно.')
    }
  })
})()
