const router = require('express').Router()
const { context, auth, role } = require('./middleware')
const c = require('./controllers')
const s = require('./service')
router.use(context)
router.get('/login', (req, res) =>
  res.locals.user
    ? res.redirect('/')
    : c.render(res, 'login', 'Iniciar sesión'),
)
router.post('/login', c.login)
router.use(auth)
router.post('/salir', (req, res) =>
  req.session.destroy(() => res.clearCookie('ca.sid').redirect(303, '/login')),
)
router.get('/', (req, res) =>
  res.redirect(res.locals.user.rol === 'ADMIN' ? '/resumen' : '/cuenta'),
)
router.get('/cuenta', role('MIEMBRO'), c.account)
router.use(role('ADMIN'))
router.get('/resumen', c.dashboard)
router.get('/miembros', c.members)
router.get('/miembros/:id', c.account)
router.post('/miembros', c.save(s.member, '/miembros'))
router.post('/acceso', c.save(s.access, '/miembros'))
router.get('/cargos', c.charges)
router.post('/mensuales', c.save(s.monthly, '/cargos'))
router.post('/extraordinarios', c.save(s.extra, '/cargos'))
router.get('/pagos', c.payments)
router.post('/pagos', c.save(s.payment, '/pagos'))
router.get('/egresos', c.expenses)
router.post('/egresos', c.save(s.expense, '/egresos'))
router.get('/corte', c.report)
module.exports = router
