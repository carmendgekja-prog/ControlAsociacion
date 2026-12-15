const { randomBytes, createHash } = require('node:crypto')
const { query } = require('./db')
const { check } = require('./validate')
const token = () => randomBytes(32).toString('hex')
const version = (hash) => createHash('sha256').update(hash).digest('hex')
async function context(req, res, next) {
  res.set('Cache-Control', 'no-store')
  const session = req.session
  res.locals.csrf = session.csrf ??= token()
  res.locals.user = null
  res.locals.notice = session.notice
  delete session.notice
  if (req.method === 'POST')
    check(
      req.body?._csrf === session.csrf,
      'Formulario vencido. Vuelve a abrir la página.',
      403,
    )
  if (session.uid) {
    const [u] = await query(
      'SELECT id_usuario,nombre_completo,rol,password_hash FROM usuarios WHERE id_usuario=$1 AND activo',
      [session.uid],
    )
    if (!u || version(u.password_hash) !== session.version)
      return req.session.destroy(() => res.redirect(303, '/login'))
    delete u.password_hash
    res.locals.user = u
  }
  next()
}
function auth(req, res, next) {
  if (!res.locals.user) return res.redirect(303, '/login')
  next()
}
const role = (expected) => (req, res, next) => {
  check(
    res.locals.user.rol === expected,
    'No tienes permiso para consultar este recurso.',
    403,
  )
  next()
}
module.exports = { context, role, auth, version, token }
