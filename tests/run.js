// Usa un esquema temporal independiente. Nunca limpia las tablas de la aplicación.
const assert = require('node:assert/strict')
const schema =
  'prueba_' + require('node:crypto').randomBytes(10).toString('hex')
process.env.TEST_SCHEMA = schema
const app = require('../app')
const { pool, query, transaction } = require('../src/db')
const reports = require('../src/reports')
const setup = require('../database/setup')
const server = app.listen(0, '127.0.0.1')
let count = 0
function pass(name) {
  console.log(++count, 'OK', name)
}
function browser() {
  let cookie = '',
    csrf = ''
  return async (path, body, status = 200) => {
    const res = await fetch(
      'http://127.0.0.1:' + server.address().port + path,
      {
        headers: { cookie },
        redirect: 'manual',
        method: body ? 'POST' : 'GET',
        body: body ? new URLSearchParams({ _csrf: csrf, ...body }) : undefined,
      },
    )
    const html = await res.text()
    assert.equal(
      res.status,
      status,
      path + ' ' + res.status + ' ' + html.slice(-350),
    )
    cookie = res.headers.get('set-cookie')?.split(';')[0] || cookie
    csrf = html.match(/name="_csrf" value="([^"]+)"/)?.[1] || csrf
    return html
  }
}
async function run() {
  await query('CREATE SCHEMA ' + schema)
  try {
    await setup()
    const a = browser(),
      m = browser(),
      key = 'DemoISC26!'
    const login = (alias) => ({ correo: alias + '@isc.test', clave: key })
    await a('/login')
    await a('/login', { ...login('admin'), clave: 'incorrecta' }, 401)
    await a('/login', login('admin'), 303)
    assert.match(await a('/resumen'), /Fondo disponible/)
    pass('Inicio inválido 401 y administrador válido')
    await m('/login')
    await m('/login', login('ana'), 303)
    const portal = await m('/cuenta?id=3&socio=3')
    assert.match(portal, /Ana Torres/)
    assert.doesNotMatch(portal, /Luis Medina|Fondo disponible/)
    await m('/miembros/3', null, 403)
    pass('Cuenta propia y bloqueo cruzado')
    for (const path of [
      '/resumen',
      '/miembros',
      '/corte',
      '/pagos',
      '/egresos',
      '/cargos',
    ])
      await m(path, null, 403)
    for (const path of [
      '/pagos',
      '/egresos',
      '/mensuales',
      '/extraordinarios',
      '/acceso',
      '/miembros',
    ])
      await m(path, { id: 3 }, 403)
    pass('6 consultas y 6 escrituras administrativas bloqueadas')
    await a('/egresos', { _csrf: 'incorrecto' }, 403)
    pass('CSRF')
    const person = {
      numero: 'X-9',
      nombre: 'Prueba Nueve',
      correo: 'prueba@isc.test',
      cuota: '500',
      clave: key,
    }
    await a('/miembros', person, 303)
    await a('/miembros', { ...person, id: 10, nombre: 'Prueba Editada' }, 303)
    assert.match(await a('/miembros/10'), /Prueba Editada/)
    await a('/acceso', { id: 10, accion: 'clave', clave: 'NuevaClave19' }, 303)
    const x = browser()
    await x('/login')
    await x('/login', login('prueba'), 401)
    await x('/login', { correo: person.correo, clave: 'NuevaClave19' }, 303)
    await a('/acceso', { id: 10, accion: 'estado' }, 303)
    await x('/cuenta', null, 303)
    await x('/login')
    await x('/login', { correo: person.correo, clave: 'NuevaClave19' }, 401)
    pass('Alta, edición, cambio de clave, baja y sesión inactiva')
    const monthly = { periodo: '2001-02' }
    await a('/mensuales', monthly, 303)
    await a('/mensuales', monthly, 303)
    const debts = await query(
      'SELECT * FROM cargos WHERE periodo_anio=2001 ORDER BY id_usuario',
    )
    assert.equal(debts.length, 8)
    const cid = debts[0].id_cargo
    assert.equal(debts[0].monto_total, '500.00')
    pass('8 cuotas únicas al ejecutar dos veces, inactivo excluido')
    const extra = {
      socio: '2',
      concepto: 'Inicial',
      fecha: '2001-01-01',
      monto: 1000,
    }
    await a('/extraordinarios', extra, 303)
    const [{ id_cargo: first }] = await query(
      "SELECT id_cargo FROM cargos WHERE concepto='Inicial'",
    )
    const pay = (charge, amount, fecha = '2001-02-01T00:00:00') => ({
      socio: 2,
      metodo: 'EFECTIVO',
      fecha,
      total: amount,
      ['abono_' + charge]: amount,
    })
    await a('/pagos', pay(first, 1000, '2001-01-31T23:59:59'), 303)
    await a('/pagos', pay(cid, 200), 303)
    const debt = async () =>
      (
        await query(
          'SELECT estatus,saldo_pendiente FROM cargos WHERE id_cargo=$1',
          [cid],
        )
      )[0]
    assert.deepEqual(await debt(), {
      estatus: 'PARCIAL',
      saldo_pendiente: '300.00',
    })
    pass('Primer abono de 200, saldo 300')
    await a('/pagos', pay(cid, 301), 400)
    await a('/pagos', pay(debts[1].id_cargo, 10), 400)
    await a('/pagos', { ...pay(cid, 10), total: 20 }, 400)
    pass('Exceso, cargo ajeno y total desigual rechazados')
    // Provoca un fallo al confirmar después de insertar encabezado y detalle.
    await assert.rejects(
      transaction(async (q) => {
        const [p] = await q(
          "INSERT INTO pagos(id_usuario,registrado_por,fecha_pago,monto_total_recibido,metodo_pago) VALUES(2,1,'2001-02-02',100,'TARJETA') RETURNING id_pago",
        )
        await q(
          'INSERT INTO detalle_pagos(id_pago,id_cargo,monto_abonado) VALUES($1,$2,25)',
          [p.id_pago, cid],
        )
      }),
      /Recibo sin cuadrar/,
    )
    assert.equal((await debt()).saldo_pendiente, '300.00')
    assert.equal(
      (await query("SELECT * FROM pagos WHERE fecha_pago='2001-02-02'")).length,
      0,
    )
    pass('Rollback diferido sin cambios de saldo ni encabezado')
    await a('/pagos', pay(cid, 300, '2001-02-28T23:59:59'), 303)
    assert.deepEqual(await debt(), {
      estatus: 'LIQUIDADO',
      saldo_pendiente: '0.00',
    })
    pass('Segundo abono de 300, liquidado')
    const fund = async () => Number((await reports.dashboard()).stats.fondo)
    const before = await fund()
    await a(
      '/egresos',
      {
        monto: 150,
        categoria: 'Prueba',
        concepto: 'Luz',
        fecha: '2001-02-15T10:00',
      },
      303,
    )
    assert.equal(before - (await fund()), 150)
    pass('Fondo disminuyó 150')
    await a(
      '/extraordinarios',
      { ...extra, concepto: 'Doble', monto: '99.99', socio: 'todos' },
      303,
    )
    await a(
      '/extraordinarios',
      { ...extra, concepto: 'Segundo', monto: '10.01' },
      303,
    )
    const [one, two] = await query(
      "SELECT * FROM cargos WHERE concepto IN ('Doble','Segundo') AND id_usuario=2 ORDER BY id_cargo",
    )
    await a(
      '/pagos',
      {
        ...pay(one.id_cargo, '99.99', '2001-03-01T00:00'),
        ['abono_' + two.id_cargo]: '10.01',
        total: '110.00',
      },
      303,
    )
    const march = await reports.report('2001-03-01', '2001-03-01')
    assert.equal(march.parts.length, 2)
    assert.equal(march.stats.ingresos, '110.00')
    pass('Recibo con dos abonos, ingreso único 110.00')
    const feb = await reports.report('2001-02-01', '2001-02-28')
    assert.deepEqual(feb.stats, {
      inicial: '1000.00',
      ingresos: '500.00',
      egresos: '150.00',
      neto: '350.00',
      final: '1350.00',
    })
    assert.equal(feb.parts.length, 2)
    const url = '/corte?inicio=2001-02-01&fin=2001-02-28'
    assert.match(await a(url), /1,350.00/)
    pass('Ambos extremos incluidos y marzo excluido, cierre 1350')
    const file = await a(url + '&csv=1')
    assert.match(file, /"1000.00","500.00","150.00","350.00","1350.00"/)
    assert.match(file, /Ana Torres/)
    assert.match(file, /Luz/)
    pass('CSV con resumen, abonos y gasto')
    const change = { ...extra, concepto: 'Carrera', monto: 100 }
    await a('/extraordinarios', change, 303)
    const [target] = await query(
      "SELECT id_cargo FROM cargos WHERE concepto='Carrera'",
    )
    const race = await Promise.allSettled(
      [1, 2].map(() =>
        require('../src/service').payment(
          Object.fromEntries(
            Object.entries(pay(target.id_cargo, 70)).map(([k, v]) => [
              k,
              String(v),
            ]),
          ),
          1,
        ),
      ),
    )
    assert.equal(race.filter((r) => r.status === 'fulfilled').length, 1)
    assert.equal(
      (
        await query('SELECT saldo_pendiente FROM cargos WHERE id_cargo=$1', [
          target.id_cargo,
        ])
      )[0].saldo_pendiente,
      '30.00',
    )
    pass('Dos cobros concurrentes de 70 contra 100, solo uno confirmado')
    for (const path of [
      '/miembros?editar=2',
      '/pagos?socio=2',
      '/egresos',
      '/cargos',
      '/corte',
    ])
      await a(path)
    await a('/salir', {}, 303)
    await a('/resumen', null, 303)
    pass('Vistas administrativas y cierre de sesión')
  } finally {
    await query('DROP SCHEMA ' + schema + ' CASCADE')
  }
}
run()
  .catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
  .finally(() => {
    server.close()
    pool.end()
  })
