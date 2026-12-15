const $ = (s) => document.querySelector(s)
const all = (s) => [...document.querySelectorAll(s)]
window.lucide?.createIcons()
$('#toggle')?.addEventListener('click', (e) => {
  e.currentTarget.setAttribute(
    'aria-expanded',
    $('aside').classList.toggle('open'),
  )
})
$('#back')?.addEventListener('click', () => history.back())
$('#print')?.addEventListener('click', () => window.print())
// Confirmaciones reutilizables; la validación y el envío siguen siendo nativos.
const confirmationForms = all('form[data-confirm]')
if (confirmationForms.length) {
  const modal = document.createElement('dialog')
  modal.id = 'confirm-dialog'
  modal.setAttribute('aria-labelledby', 'confirm-title')
  modal.setAttribute('aria-describedby', 'confirm-message confirm-hint')
  modal.innerHTML = `
    <div class="confirm-icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 2.5 17.5a2 2 0 0 0 1.7 3h15.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/></svg>
    </div>
    <h2 id="confirm-title">Confirmar operación</h2>
    <p id="confirm-message"></p>
    <p id="confirm-hint">Revisa los datos antes de continuar.</p>
    <div class="confirm-actions">
      <button type="button" class="soft" data-choice="cancel" autofocus>Cancelar</button>
      <button type="button" data-choice="confirm">Confirmar</button>
    </div>`
  document.body.append(modal)
  const message = modal.querySelector('#confirm-message')
  const cancel = modal.querySelector('[data-choice="cancel"]')
  let pending = null
  const approved = new WeakSet()
  for (const f of confirmationForms) {
    f.addEventListener('submit', (e) => {
      if (approved.has(f)) return
      if (typeof modal.showModal !== 'function') {
        if (!window.confirm(f.dataset.confirm)) e.preventDefault()
        return
      }
      e.preventDefault()
      if (pending) return
      pending = { form: f, submitter: e.submitter }
      message.textContent = f.dataset.confirm
      modal.returnValue = 'cancel'
      modal.showModal()
      cancel.focus()
    })
  }
  cancel.addEventListener('click', () => modal.close('cancel'))
  modal.querySelector('[data-choice="confirm"]').addEventListener('click', () => modal.close('confirm'))
  modal.addEventListener('cancel', (e) => {
    e.preventDefault()
    modal.close('cancel')
  })
  modal.addEventListener('close', () => {
    const operation = pending
    pending = null
    if (modal.returnValue !== 'confirm' || !operation) return
    const { form, submitter } = operation
    if (!form.isConnected) return
    approved.add(form)
    try {
      // Conserva el botón original (incluido su name/value) y revalida el formulario.
      if (submitter) form.requestSubmit(submitter)
      else form.requestSubmit()
    } finally {
      approved.delete(form)
    }
  })
}
// El diálogo de contraseñas es independiente del diálogo de confirmación.
const resetDialog = $('dialog form[action="/acceso"]')?.closest('dialog')
for (const btn of all('[data-reset]'))
  btn.onclick = () => {
    resetDialog.querySelector('input[name=id]').value = btn.dataset.reset
    $('#recipient').textContent = btn.dataset.name
    resetDialog.showModal()
  }
$('#cancel')?.addEventListener('click', () => resetDialog.close())
for (const box of all('.scroll')) {
  const rows = [...box.querySelectorAll('tbody tr')]
  const inputs = [
    ...box
      .closest('section')
      .querySelectorAll('.filters input,.filters select'),
  ]
  const empty = document.createElement('p')
  empty.textContent = 'Sin registros para mostrar.'
  empty.className = 'summary'
  box.after(empty)
  function filter() {
    for (const row of rows)
      row.hidden = !inputs.every(
        (i) =>
          !i.value ||
          (i.type === 'search'
            ? row.textContent
                .toLowerCase()
                .includes(i.value.trim().toLowerCase())
            : row.dataset[i.dataset.key] === i.value),
      )
    empty.hidden = rows.some((row) => !row.hidden)
  }
  inputs.forEach((i) => i.addEventListener('input', filter))
  filter()
}
if ($('#payment')) {
  const form = $('#payment')
  function cents(input) {
    const v = input.value
    if (!/^\d{1,8}(\.\d{1,2})?$/.test(v)) return 0n
    const [a, b = ''] = v.split('.')
    return BigInt(a + b.padEnd(2, '0'))
  }
  const cash = (n) =>
    '$' +
    (n / 100n).toLocaleString('en-US') +
    '.' +
    String(n % 100n).padStart(2, '0')
  function balance() {
    const sum = all('.allocation input').reduce((s, i) => s + cents(i), 0n)
    const remaining = cents(form.elements.total) - sum
    $('output').textContent =
      'Distribuido ' +
      cash(sum) +
      ' · ' +
      (remaining < 0n
        ? 'Exceso ' + cash(-remaining)
        : 'Por distribuir ' + cash(remaining))
    form.elements.total.setCustomValidity(
      remaining === 0n && sum > 0n
        ? ''
        : 'El total debe coincidir con los abonos.',
    )
  }
  form.oninput = balance
  for (const b of all('.fill'))
    b.onclick = () => {
      const input = b.parentElement.querySelector('input')
      input.value = input.max
      balance()
    }
  balance()
}
if ($('#trend') && window.Chart) {
  Chart.defaults.font.family = 'Inter, sans-serif'
  Chart.defaults.color = '#64748B'
  const data = JSON.parse($('#trend').dataset.months)
  const common = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
  }
  const names = [
    'Ene',
    'Feb',
    'Mar',
    'Abr',
    'May',
    'Jun',
    'Jul',
    'Ago',
    'Sep',
    'Oct',
    'Nov',
    'Dic',
  ]
  new Chart($('#trend'), {
    type: 'line',
    data: {
      labels: data.map((d) => names[+d.mes.slice(0, 2) - 1]),
      datasets: ['ingresos', 'egresos'].map((k, i) => {
        const color = i ? '#dc2626' : '#16a34a'
        return {
          label: i ? 'Egresos' : 'Ingresos',
          data: data.map((d) => Number(d[k])),
          borderColor: color,
          backgroundColor: (ctx) => {
            const g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 215)
            g.addColorStop(0, color + '32')
            g.addColorStop(1, color + '00')
            return g
          },
          fill: true,
          tension: 0.32,
          pointRadius: 3,
          pointBackgroundColor: '#fff',
          borderWidth: 2.5,
        }
      }),
    },
    options: {
      ...common,
      interaction: { intersect: false, mode: 'index' },
      scales: {
        x: { grid: { display: false }, border: { display: false } },
        y: {
          beginAtZero: true,
          border: { display: false },
          grid: { color: '#edf1f6' },
          ticks: {
            maxTicksLimit: 6,
            callback: (v) => '$' + v.toLocaleString('en-US'),
          },
        },
      },
    },
  })
  const values = $('#ring').dataset.values.split(',').map(Number)
  new Chart($('#ring'), {
    type: 'doughnut',
    data: {
      labels: ['Liquidados', 'Parciales', 'Pendientes'],
      datasets: [
        {
          data: values,
          backgroundColor: ['#16a34a', '#5276d6', '#efa12c'],
          borderWidth: 3,
          borderRadius: 4,
        },
      ],
    },
    options: { ...common, cutout: '77%' },
  })
}
