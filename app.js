const express = require('express')
const session = require('express-session')
const routes = require('./src/routes')
const { render } = require('./src/controllers')
const app = express(),
  env = process.env
if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32)
  throw Error('Configura SESSION_SECRET con al menos 32 caracteres en .env')
app.disable('x-powered-by')
app.set('views', __dirname + '/views')
app.set('view engine', 'ejs')
Object.assign(app.locals, require('./src/format'))
app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy':
      "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'",
    'X-Content-Type-Options': 'nosniff',
  })
  next()
})
app.use(express.static(__dirname + '/public'))
for (const [url, file] of Object.entries({
  'icons.js': 'lucide/dist/umd/lucide.min.js',
  'chart.js': 'chart.js/dist/chart.umd.min.js',
  'inter.woff2':
    '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
}))
  app.get('/' + url, (req, res) =>
    res.sendFile(__dirname + '/node_modules/' + file),
  )
app.use(
  express.urlencoded({ extended: false, limit: '256kb', parameterLimit: 5000 }),
)
app.use(
  session({
    name: 'ca.sid',
    secret: env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: 'lax', maxAge: 4 * 3600000 },
  }),
)
app.use(routes)
app.use((req, res) =>
  render(res.status(404), 'error', 'Página no encontrada', {
    message: 'Verifica la dirección solicitada.',
  }),
)
app.use((err, req, res, next) => {
  const duplicate = err.code === '23505'
  if (!err.public && !duplicate) console.error(err.message)
  const status = duplicate
    ? 409
    : err.public
      ? err.status
      : err.status === 413
        ? 413
        : 500
  render(
    res.status(status),
    'error',
    status === 403 ? 'Acceso restringido' : 'No se completó la operación',
    {
      user: res.locals.user || null,
      csrf: res.locals.csrf || '',
      notice: null,
      message: duplicate
        ? 'El correo o número de socio ya está registrado.'
        : err.public
          ? err.message
          : 'Revisa el formulario y la conexión con PostgreSQL.',
    },
  )
})
if (require.main === module)
  app.listen(+env.PORT || 3000, env.HOST || '127.0.0.1', () =>
    console.log('Control Asociación en http://localhost:' + (env.PORT || 3000)),
  )
module.exports = app
