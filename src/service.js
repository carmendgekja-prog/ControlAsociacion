const { query, transaction } = require('./db')
const { check, field, id, money, cents, date, password } = require('./validate')
const bcrypt = require('bcrypt')

async function member(b) {
  const data = [
    field(b.numero, 20),
    field(b.nombre, 120),
    field(b.correo, 100).toLowerCase(),
    money(b.cuota),
  ]
  check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data[2]), 'Correo inválido.')
  if (b.id) {
    const rows = await query(
      "UPDATE usuarios SET numero_socio=$1,nombre_completo=$2,correo=$3,cuota_mensual_base=$4 WHERE rol='MIEMBRO' AND id_usuario=$5 RETURNING id_usuario",
      [...data, id(b.id)],
    )
    check(rows.length)
  } else
    await query(
      "INSERT INTO usuarios(numero_socio,nombre_completo,correo,cuota_mensual_base,password_hash,rol) VALUES($1,$2,$3,$4,$5,'MIEMBRO')",
      [...data, await bcrypt.hash(password(b.clave), 12)],
    )
  return 'Datos de miembro guardados.'
}
async function access(b) {
  const reset = b.accion === 'clave'
  check(reset || b.accion === 'estado')
  const rows = await query(
    'UPDATE usuarios SET ' +
      (reset ? 'password_hash=$2' : 'activo=NOT activo') +
      " WHERE rol='MIEMBRO' AND id_usuario=$1 RETURNING activo",
    reset ? [id(b.id), await bcrypt.hash(password(b.clave), 12)] : [id(b.id)],
  )
  check(rows.length)
  return reset
    ? 'Contraseña actualizada.'
    : rows[0].activo
      ? 'Miembro activado.'
      : 'Miembro desactivado.'
}
async function monthly(b) {
  check(typeof b.periodo === 'string' && /^\d{4}-\d\d$/.test(b.periodo))
  date(b.periodo + '-01')
  const [year, month] = b.periodo.split('-')
  const rows = await query(
    `INSERT INTO cargos(id_usuario,tipo_cargo,concepto,periodo_mes,periodo_anio,monto_total,saldo_pendiente,fecha_emision)
 SELECT id_usuario,'CUOTA_MENSUAL',$1,$2,$3,cuota_mensual_base,cuota_mensual_base,current_date FROM usuarios
 WHERE activo AND rol='MIEMBRO' ON CONFLICT(id_usuario,periodo_anio,periodo_mes) DO NOTHING RETURNING id_cargo`,
    ['Cuota mensual ' + month + '/' + year, month, year],
  )
  return rows.length + ' cuotas generadas. Se omitieron las existentes.'
}
async function extra(b) {
  const issue = date(b.fecha),
    due = b.vence ? date(b.vence) : null
  check(
    !due || due >= issue,
    'El vencimiento debe ser igual o posterior a la emisión.',
  )
  const rows = await query(
    `INSERT INTO cargos(id_usuario,tipo_cargo,concepto,monto_total,saldo_pendiente,fecha_emision,fecha_vencimiento)
 SELECT id_usuario,'EXTRAORDINARIO',$1,$2,$2,$3,$4 FROM usuarios WHERE rol='MIEMBRO' AND activo AND ($5::int IS NULL OR id_usuario=$5) RETURNING id_cargo`,
    [
      field(b.concepto, 150),
      money(b.monto),
      issue,
      due,
      b.socio === 'todos' ? null : id(b.socio),
    ],
  )
  check(rows.length, 'No hay miembros activos para esta asignación.')
  return rows.length + ' cargos emitidos.'
}
async function payment(b, admin) {
  const user = id(b.socio),
    total = money(b.total)
  check(['EFECTIVO', 'TRANSFERENCIA', 'TARJETA'].includes(b.metodo))
  const parts = Object.entries(b)
    .filter(([k, v]) => k.startsWith('abono_') && v !== '')
    .map(([k, v]) => [id(k.slice(6)), money(v)])
  check(
    parts.length &&
      parts.reduce((s, [, v]) => s + cents(v), 0n) === cents(total),
    'La distribución debe coincidir con el total recibido.',
  )
  return transaction(async (q) => {
    const debts = await q(
      `SELECT c.id_cargo,c.saldo_pendiente FROM cargos c JOIN usuarios u USING(id_usuario)
   WHERE c.id_usuario=$1 AND u.rol='MIEMBRO' AND id_cargo=ANY($2::int[]) ORDER BY id_cargo FOR UPDATE OF c`,
      [user, parts.map((p) => p[0])],
    )
    check(debts.length === parts.length, 'Algún cargo no pertenece al miembro.')
    for (const [k, v] of parts)
      check(
        cents(v) <= cents(debts.find((d) => d.id_cargo === k).saldo_pendiente),
        'El abono supera el saldo disponible. Actualiza los cargos.',
      )
    const [receipt] = await q(
      `INSERT INTO pagos(id_usuario,registrado_por,fecha_pago,monto_total_recibido,metodo_pago,referencia)
   VALUES($1,$2,$3,$4,$5,$6) RETURNING id_pago`,
      [
        user,
        admin,
        date(b.fecha, true),
        total,
        b.metodo,
        field(b.referencia, 80, true),
      ],
    )
    // El trigger aplicar_abono ajusta el saldo y el estado dentro de esta transacción.
    for (const [k, v] of parts)
      await q(
        'INSERT INTO detalle_pagos(id_pago,id_cargo,monto_abonado) VALUES($1,$2,$3)',
        [receipt.id_pago, k, v],
      )
    return 'Recibo #' + receipt.id_pago + ' registrado.'
  })
}
async function expense(b, admin) {
  return transaction(async (q) => {
    await q(
      'INSERT INTO egresos(registrado_por,concepto,categoria,monto,fecha_egreso,comprobante_ref) VALUES($1,$2,$3,$4,$5,$6)',
      [
        admin,
        field(b.concepto, 150),
        field(b.categoria, 60),
        money(b.monto),
        date(b.fecha, true),
        field(b.referencia, 100, true),
      ],
    )
    return 'Egreso registrado.'
  })
}
module.exports = { member, access, monthly, extra, payment, expense }
