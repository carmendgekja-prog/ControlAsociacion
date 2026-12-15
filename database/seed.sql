BEGIN;
SET LOCAL TIME ZONE 'America/Mazatlan';
-- Solo para una instalación nueva. Todos los usuarios son ficticios.
INSERT INTO usuarios(numero_socio,nombre_completo,correo,rol,cuota_mensual_base,password_hash)
SELECT numero,nombre,alias||'@isc.test',CASE WHEN numero IS NULL THEN 'ADMIN' ELSE 'MIEMBRO' END,cuota,
'$2b$10$nkzp/Y.eMLTt4OI1rbw2ieUBBCWazroSbFxIubrl2jDfOtc9pJ3bC'
FROM (VALUES (null,'Emilia Robles','admin',0),('ISC-001','Ana Torres','ana',500),
('ISC-002','Luis Medina','luis',500),('ISC-003','Sofía Vega','sofia',650),
('ISC-004','Mateo López','mateo',500),('ISC-005','Carla Díaz','carla',600),
('ISC-006','Diego Ríos','diego',550),('ISC-007','Elena Cruz','elena',500),
('ISC-008','Pablo Ruiz','pablo',450)) AS datos(numero,nombre,alias,cuota);

DO $$
DECLARE
 a int := (SELECT id_usuario FROM usuarios WHERE rol='ADMIN');
 f date; u record; c int; p int; abono numeric; gasto numeric;
BEGIN
 FOR i IN 0..5 LOOP
  f:=date_trunc('month',current_date)-make_interval(months=>i);
  FOR u IN SELECT * FROM usuarios WHERE rol='MIEMBRO' ORDER BY id_usuario LOOP
   INSERT INTO cargos(id_usuario,tipo_cargo,concepto,periodo_mes,periodo_anio,monto_total,saldo_pendiente,fecha_emision)
   VALUES(u.id_usuario,'CUOTA_MENSUAL','Cuota mensual '||to_char(f,'MM/YYYY'),extract(month from f),extract(year from f),
   u.cuota_mensual_base,u.cuota_mensual_base,f) RETURNING id_cargo INTO c;
   IF (u.id_usuario+i)%9 < (ARRAY[5,8,6,7,4,6])[i+1] THEN
    abono:=CASE WHEN (u.id_usuario+i)%4=0 THEN 200 ELSE u.cuota_mensual_base END;
    INSERT INTO pagos(id_usuario,registrado_por,fecha_pago,monto_total_recibido,metodo_pago,referencia)
    VALUES(u.id_usuario,a,least(f+u.id_usuario,current_date)+time '10:30',abono,
    (ARRAY['EFECTIVO','TARJETA','TRANSFERENCIA'])[1+u.id_usuario%3],'REC-'||c) RETURNING id_pago INTO p;
    INSERT INTO detalle_pagos(id_pago,id_cargo,monto_abonado) VALUES(p,c,abono);
   END IF;
  END LOOP;
  gasto:=(ARRAY[750,1300,650,900,550,1050])[i+1];
  INSERT INTO egresos(registrado_por,concepto,categoria,monto,fecha_egreso,comprobante_ref)
  VALUES(a,(ARRAY['Servicio de internet','Reparación de mobiliario','Material de oficina'])[1+i%3],
  (ARRAY['Servicios','Mantenimiento','Papelería'])[1+i%3],gasto,least(f+5,current_date)+time '12:15','FAC-'||(105-i));
 END LOOP;
END $$;
INSERT INTO cargos(id_usuario,tipo_cargo,concepto,monto_total,saldo_pendiente,fecha_emision)
SELECT id_usuario,'EXTRAORDINARIO','Encuentro anual',350,350,current_date FROM usuarios WHERE rol='MIEMBRO';
COMMIT;
