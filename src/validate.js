function check(ok, message = 'Revisa los datos del formulario.', status = 400) {
  if (!ok) throw Object.assign(Error(message), { public: true, status })
}
function field(v, n, optional = false) {
  if (optional && (v == null || v === '')) return null
  check(
    typeof v === 'string' &&
      v.trim() &&
      v.trim().length <= n &&
      !v.includes('\0'),
  )
  return v.trim()
}
function id(v) {
  check(typeof v === 'string' && /^[1-9]\d{0,9}$/.test(v) && +v <= 2147483647)
  return +v
}
function money(v) {
  check(
    typeof v === 'string' && /^\d{1,8}(\.\d{1,2})?$/.test(v) && cents(v) > 0n,
    'Ingresa una cantidad positiva con hasta dos decimales.',
  )
  return v
}
function cents(v) {
  const [a, b = ''] = v.split('.')
  return BigInt(a + b.padEnd(2, '0'))
}
function date(v, time = false) {
  check(
    typeof v === 'string' &&
      (time
        ? /^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/
        : /^\d{4}-\d\d-\d\d$/
      ).test(v),
    'Fecha incorrecta.',
  )
  const d = new Date(v.slice(0, 10))
  check(
    d.getUTCFullYear() >= 1900 &&
      d.toISOString().slice(0, 10) === v.slice(0, 10),
    'Fecha incorrecta.',
  )
  return v
}
function password(v) {
  check(
    typeof v === 'string' && v.length >= 8 && Buffer.byteLength(v) <= 72,
    'Utiliza al menos 8 caracteres y hasta 72 bytes.',
  )
  return v
}
module.exports = { check, field, id, money, cents, date, password }
