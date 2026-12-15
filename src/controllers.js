const bcrypt = require('bcrypt')
const { query } = require('./db')
const { check, id, field } = require('./validate')
const reports = require('./reports')
const { version, token } = require('./middleware')
const { local, csv } = require('./format')
const render = (res, page, title, data = {}) =>
  res.render('layout', { page, title, ...data })
async function login(req, res) {
  const [u] = await query('SELECT * FROM usuarios WHERE lower(correo)=$1', [
    field(req.body.correo, 100).toLowerCase(),
  ])
  const key = req.body.clave
  if (
    !u ||
    !u.activo ||
    typeof key !== 'string' ||
    Buffer.byteLength(key) > 72 ||
    !(await bcrypt.compare(key, u.password_hash))
  ) {
    return render(res.status(401), 'login', 'Iniciar sesión', {
      error:
        'Revisa tu correo y contraseña o consulta tu acceso con la administración.',
    })
  }
  await new Promise((ok, fail) =>
    req.session.regenerate((err) => (err ? fail(err) : ok())),
  )
  Object.assign(req.session, {
    uid: u.id_usuario,
    version: version(u.password_hash),
    csrf: token(),
  })
  res.redirect(303, '/')
}
const save = (fn, path) => async (req, res) => {
  req.session.notice = await fn(req.body, req.session.uid)
  res.redirect(
    303,
    path + (path === '/pagos' ? '?socio=' + req.body.socio : ''),
  )
}
async function dashboard(req, res) {
  render(res, 'dashboard', 'Resumen financiero', await reports.dashboard())
}
async function account(req, res) {
  const uid = req.params.id ? id(req.params.id) : req.session.uid
  render(res, 'account', 'Estado de cuenta', await reports.account(uid))
}
async function members(req, res) {
  const people = await reports.list()
  const edit = req.query.editar
    ? people.find((p) => p.id_usuario === id(req.query.editar))
    : null
  check(!req.query.editar || edit)
  render(res, 'members', 'Miembros', { people, edit })
}
async function charges(req, res) {
  const rows = await query(
    `SELECT c.*,u.nombre_completo,u.numero_socio FROM cargos c JOIN usuarios u USING(id_usuario) ORDER BY fecha_emision DESC,id_cargo DESC`,
  )
  render(res, 'charges', 'Cuotas y cargos', {
    people: await reports.list(),
    charges: rows,
  })
}
async function payments(req, res) {
  const selected = req.query.socio ? id(req.query.socio) : null
  const charges = selected
    ? await query(
        'SELECT * FROM cargos WHERE id_usuario=$1 AND saldo_pendiente>0 ORDER BY fecha_emision,id_cargo',
        [selected],
      )
    : []
  const payments = await query(
    reports.receipts +
      ' WHERE ($1::int IS NULL OR p.id_usuario=$1) ORDER BY fecha_pago DESC,id_pago DESC',
    [selected],
  )
  render(res, 'payments', 'Pagos', {
    selected,
    charges,
    payments,
    people: await reports.list(),
  })
}
async function expenses(req, res) {
  render(res, 'expenses', 'Egresos', {
    out: await query(
      reports.expenses + ' ORDER BY fecha_egreso DESC,id_egreso DESC',
    ),
  })
}
async function report(req, res) {
  const today = local().slice(0, 10)
  const data = await reports.report(
    req.query.inicio ?? today.slice(0, 8) + '01',
    req.query.fin ?? today,
  )
  if (req.query.csv === '1')
    return res
      .attachment('corte-' + data.start + '-' + data.end + '.csv')
      .type('text/csv')
      .send(csv(data))
  render(res, 'report', 'Corte de caja', data)
}
module.exports = {
  render,
  login,
  save,
  dashboard,
  account,
  members,
  charges,
  payments,
  expenses,
  report,
}
