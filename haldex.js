'use strict'
const get = id => document.getElementById(id)
const input = get('ota')
const result = get('result')
function report(state, text) {
  input.setAttribute('aria-invalid', String(state === 'wrong'))
  result.dataset.state = state
  result.textContent = text
}

input.addEventListener('change', async () => {
  const file = input.files[0]
  if (!file) return report('empty','')
  if (!/^(?:UR|KULT)-Haldex-.*-OTA\.bin$/i.test(file.name)) {
    return report('wrong','Выберите UR-Haldex-…-OTA.bin или KULT-Haldex-…-OTA.bin. Прошивка дисплея и образы USB или LittleFS не подходят.')
  }
  if (file.size<100000 || file.size>0x3c0000) {
    return report('wrong','Размер не подходит для OTA контроллера. Проверьте комплект и скачайте файл заново.')
  }
  if (!globalThis.crypto?.subtle) {
    return report('error','Браузер не поддерживает проверку SHA-256 в этом режиме. Откройте страницу локально или через HTTPS.')
  }
  report('busy','Вычисляем SHA-256…')
  try {
    const bytes = await file.arrayBuffer()
    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
    if (input.files[0]!==file) return
    const hex = Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')
    const {version,sha256,testVersion,testSha256} = input.dataset
    const name = file.name.toLowerCase().replace(/^(ur|kult)-haldex-/,'')
    const match = [[version,sha256],[testVersion,testSha256]].find(([v,sum])=>v && sum && name === v+'-ota.bin')
    if (match) {
      const label = match[0] === testVersion ? 'тестовой версией '+testVersion : 'выпуском '+version
      if (hex === match[1]) report('computed','SHA-256 совпадает с '+label+'. Сверьте модель платы.')
      else report('wrong','SHA-256 не совпадает с '+label+'. Не устанавливайте этот файл.')
    } else report('computed','Сравните SHA-256 с суммой вашего комплекта. Совместимость с платой здесь не проверяется.')
    const value = document.createElement('code')
    value.textContent = hex
    result.append(value)
  } catch {
    if (input.files[0]===file) report('error','Не удалось прочитать файл. Выберите его повторно.')
  }
})
