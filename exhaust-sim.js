// Simulated inputs are continuous. Only command demand is modelled, never a powered output.
(() => {
  'use strict'
  const byId = id => document.getElementById(id)
  const form = document.querySelector('.controls')
  const rpm = byId('rpm')
  const pedal = byId('pedal')
  const sweep = byId('sweep')
  const loss = byId('loss')
  const format = new Intl.NumberFormat('ru-RU', { useGrouping: 'always' })
  let noData = false
  let playback = null

  function channel(id, revs, throttle, sport, hold) {
    const root = byId('channel' + id)
    const result = byId('output' + id)
    const why = byId('why' + id)
    const modes = form.elements.namedItem('mode' + id)
    let rpmOn, pedalOn, holdingUntil, timer

    function reset() {
      clearTimeout(timer)
      holdingUntil = 0
      rpmOn = pedalOn = false
    }

    function show(state, reason) {
      if (root.dataset.state !== state) {
        root.dataset.state = state
        result.textContent = { open: 'Открыта', close: 'Закрыта', off: 'Без команды' }[state]
      }
      if (why.textContent !== reason) why.textContent = reason
    }

    function manual(state, reason) {
      reset()
      show(state, reason)
    }

    // Default rules and priorities from KULT Exhaust MQB engine.hpp.
    // A hold starts when the last active condition disappears, not on every input event.
    function update() {
      const gear = form.elements.gear.value
      const mode = modes.value
      if (mode === 'release') return manual('off', 'Отключена')
      if (noData) return manual('off', 'Нет данных CAN')
      if (rpm.valueAsNumber < 500) return manual('off', 'Ниже 500 об/мин')
      if ('PRN'.includes(gear)) return manual('off', 'Селектор в ' + gear)
      if (mode !== 'auto') return manual(mode, 'Вручную')

      rpmOn = rpm.valueAsNumber >= revs - (rpmOn ? 200 : 0)
      pedalOn = pedal.valueAsNumber >= throttle - (pedalOn ? 3 : 0)
      const reason = sport && 'SM'.includes(gear) ? 'Режим ' + gear : rpmOn ? 'По оборотам' : pedalOn ? 'По педали' : ''
      if (reason) {
        clearTimeout(timer)
        holdingUntil = null
        return show('open', reason)
      }
      const now = performance.now()
      if (holdingUntil === null) holdingUntil = now + hold
      if (holdingUntil > now) {
        clearTimeout(timer)
        timer = setTimeout(update, Math.ceil(holdingUntil - now))
        return show('open', 'Удержание')
      }
      show('close', 'Ниже порога')
    }
    return { reset, update }
  }

  const channels = [channel(1, 2600, 55, true, 1200), channel(2, 3700, 80, false, 1800)]
  function update() {
    for (const [slider, unit] of [[rpm, ' об/мин'], [pedal, '%']]) {
      const label = noData ? '—' : format.format(slider.valueAsNumber) + unit
      const output = byId(slider.id + '-value')
      if (output.value !== label) {
        output.value = label
        slider.setAttribute('aria-valuetext', label)
        slider.style.setProperty('--level', (slider.valueAsNumber / Number(slider.max) * 100) + '%')
      }
    }
    channels.forEach(item => item.update())
  }

  function stop() {
    clearInterval(playback)
    playback = null
    sweep.textContent = 'Разгон в D'
  }

  function setLoss(value) {
    noData = value
    loss.setAttribute('aria-pressed', String(value))
    loss.textContent = value ? 'Вернуть CAN' : 'Потеря CAN'
    sweep.disabled = rpm.disabled = pedal.disabled = value
    form.querySelector('fieldset').disabled = value
  }

  function reset() {
    stop()
    setLoss(false)
    form.reset()
    channels.forEach(item => item.reset())
  }

  form.addEventListener('input', () => { stop(); update() })
  byId('reset').addEventListener('click', () => { reset(); update() })
  loss.addEventListener('click', () => {
    stop()
    setLoss(!noData)
    update()
  })
  sweep.addEventListener('click', () => {
    if (playback !== null) return stop()
    reset()
    sweep.textContent = 'Остановить'
    const start = performance.now()
    function tick() {
      const elapsed = performance.now() - start
      const load = Math.max(0, 1 - Math.abs(elapsed - 5000) / 5000)
      rpm.value = Math.round(850 + 5800 * load)
      pedal.value = Math.round(96 * load)
      update()
      if (elapsed >= 10000) stop()
    }
    tick()
    playback = setInterval(tick, 100)
  })
  update()
  document.querySelector('.bench').hidden = false
})()
