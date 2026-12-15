const zone = 'America/Mazatlan'
function local(value = new Date()) {
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(value)
  return parts.replace(' ', 'T')
}
const day = (s) => s.split('-').reverse().join('/')
function stamp(v) {
  const [d, t] = local(v).split('T')
  return day(d) + ' ' + t
}
function mx(v) {
  const [whole, decimal = ''] = String(v).split('.')
  return (
    '$' +
    (whole === '-0' ? '-0' : BigInt(whole).toLocaleString('en-US')) +
    '.' +
    decimal.padEnd(2, '0')
  )
}
function csv({ start, end, stats, parts, out }) {
  const lines = [
    ['Corte de caja MXN', start, end],
    ['Saldo inicial', 'Ingresos', 'Egresos', 'Flujo neto', 'Saldo final'],
    [stats.inicial, stats.ingresos, stats.egresos, stats.neto, stats.final],
    [],
    ['Recibo', 'Fecha', 'Miembro', 'Concepto', 'Método', 'Referencia', 'Abono'],
    ...parts.map((p) => [
      p.id_pago,
      stamp(p.fecha_pago),
      p.nombre_completo,
      p.concepto,
      p.metodo_pago,
      p.referencia,
      p.monto_abonado,
    ]),
    [],
    [
      'Egreso',
      'Fecha',
      'Concepto',
      'Categoría',
      'Comprobante',
      'Responsable',
      'Monto',
    ],
    ...out.map((e) => [
      e.id_egreso,
      stamp(e.fecha_egreso),
      e.concepto,
      e.categoria,
      e.comprobante_ref,
      e.responsable,
      e.monto,
    ]),
  ]
  return (
    '\uFEFF' +
    lines
      .map((row) =>
        row
          .map((cell) => {
            let s = String(cell ?? '')
            if (/^\s*[=+@-]/.test(s) && !/^-[0-9]+(\.\d+)?$/.test(s))
              s = "'" + s
            return '"' + s.replaceAll('"', '""') + '"'
          })
          .join(','),
      )
      .join('\r\n')
  )
}
module.exports = { local, stamp, day, mx, csv }
