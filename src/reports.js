const { query, transaction } = require('./db')
const { check, date } = require('./validate')
const members =
  "SELECT id_usuario,numero_socio,nombre_completo,correo,activo,cuota_mensual_base FROM usuarios WHERE rol='MIEMBRO'"
const receipts = `SELECT p.*,u.nombre_completo,a.nombre_completo responsable FROM pagos p JOIN usuarios u USING(id_usuario) JOIN usuarios a ON a.id_usuario=p.registrado_por`
const expenses =
  'SELECT e.*,a.nombre_completo responsable FROM egresos e JOIN usuarios a ON a.id_usuario=e.registrado_por'
const details = `SELECT p.id_pago,p.fecha_pago,u.nombre_completo,p.metodo_pago,p.referencia,c.concepto,d.monto_abonado
 FROM pagos p JOIN usuarios u USING(id_usuario) JOIN detalle_pagos d USING(id_pago)
 JOIN cargos c ON c.id_cargo=d.id_cargo AND c.id_usuario=p.id_usuario`
const list = () => query(members + ' ORDER BY nombre_completo')
async function dashboard() {
  return transaction(async (q) => {
    const [stats] = await q(`SELECT *,ingresos-egresos fondo FROM
   (SELECT coalesce(sum(monto_total_recibido),0) ingresos FROM pagos) i,
   (SELECT coalesce(sum(monto),0) egresos FROM egresos) e,
   (SELECT count(*) activos FROM usuarios WHERE activo AND rol='MIEMBRO') u,
   (SELECT coalesce(sum(saldo_pendiente),0) deuda,count(*) filter(where estatus='PENDIENTE') pendientes,
   count(*) filter(where estatus='PARCIAL') parciales,count(*) filter(where estatus='LIQUIDADO') liquidados FROM cargos) c`)
    const months = await q(`SELECT to_char(m,'MM/YYYY') mes,
   coalesce((SELECT sum(monto_total_recibido) FROM pagos WHERE fecha_pago>=m AND fecha_pago<m+interval '1 month'),0) ingresos,
   coalesce((SELECT sum(monto) FROM egresos WHERE fecha_egreso>=m AND fecha_egreso<m+interval '1 month'),0) egresos
   FROM generate_series(date_trunc('month',now())-interval '5 months',date_trunc('month',now()),interval '1 month') m ORDER BY m`)
    return {
      stats,
      months,
      payments: await q(
        receipts + ' ORDER BY fecha_pago DESC,id_pago DESC LIMIT 4',
      ),
      out: await q(
        expenses + ' ORDER BY fecha_egreso DESC,id_egreso DESC LIMIT 4',
      ),
    }
  }, true)
}
async function account(uid) {
  return transaction(async (q) => {
    const [person] = await q(members + ' AND id_usuario=$1', [uid])
    check(person, 'Miembro inexistente.', 404)
    const [stats] = await q(
      'SELECT coalesce(sum(monto_total),0) total,coalesce(sum(monto_pagado),0) abonado,coalesce(sum(saldo_pendiente),0) saldo FROM cargos WHERE id_usuario=$1',
      [uid],
    )
    return {
      person,
      stats,
      charges: await q(
        'SELECT * FROM cargos WHERE id_usuario=$1 ORDER BY fecha_emision DESC,id_cargo DESC',
        [uid],
      ),
      parts: await q(
        details +
          ' WHERE p.id_usuario=$1 ORDER BY fecha_pago DESC,id_pago DESC',
        [uid],
      ),
    }
  }, true)
}
async function report(start, end) {
  check(
    date(start) <= date(end),
    'El inicio debe ser anterior o igual al final.',
  )
  const range = [start, end]
  return transaction(async (q) => {
    const [stats] = await q(
      `WITH caja AS (SELECT
   coalesce((SELECT sum(monto_total_recibido) FROM pagos WHERE fecha_pago<$1::date),0)-
   coalesce((SELECT sum(monto) FROM egresos WHERE fecha_egreso<$1::date),0) inicial,
   coalesce((SELECT sum(monto_total_recibido) FROM pagos WHERE fecha_pago>=$1::date AND fecha_pago<$2::date+1),0) ingresos,
   coalesce((SELECT sum(monto) FROM egresos WHERE fecha_egreso>=$1::date AND fecha_egreso<$2::date+1),0) egresos)
   SELECT *, ingresos-egresos neto,inicial+ingresos-egresos final FROM caja`,
      range,
    )
    return {
      stats,
      start,
      end,
      parts: await q(
        details +
          ' WHERE fecha_pago>=$1::date AND fecha_pago<$2::date+1 ORDER BY fecha_pago,id_pago',
        range,
      ),
      out: await q(
        expenses +
          ' WHERE fecha_egreso>=$1::date AND fecha_egreso<$2::date+1 ORDER BY fecha_egreso',
        range,
      ),
    }
  }, true)
}
module.exports = { list, dashboard, account, report, expenses, receipts }
