BEGIN;
CREATE TABLE usuarios (
 id_usuario serial PRIMARY KEY,
 numero_socio varchar(20) UNIQUE,
 nombre_completo varchar(120) NOT NULL,
 correo varchar(100) NOT NULL UNIQUE,
 password_hash varchar(255) NOT NULL,
 rol varchar(7) NOT NULL CHECK(rol IN ('ADMIN','MIEMBRO')),
 cuota_mensual_base numeric(10,2) NOT NULL DEFAULT 0 CHECK(cuota_mensual_base BETWEEN 0 AND 99999999.99),
 activo boolean NOT NULL DEFAULT true,
 fecha_registro timestamptz NOT NULL DEFAULT now(),
 CHECK(rol='ADMIN' OR (numero_socio IS NOT NULL AND cuota_mensual_base>0))
);
CREATE UNIQUE INDEX correo_ci ON usuarios(lower(correo));
CREATE TABLE cargos (
 id_cargo serial PRIMARY KEY,
 id_usuario int NOT NULL REFERENCES usuarios,
 tipo_cargo varchar(16) NOT NULL,
 concepto varchar(150) NOT NULL,
 periodo_mes smallint, periodo_anio smallint,
 monto_total numeric(10,2) NOT NULL CHECK(monto_total>0 AND monto_total<=99999999.99),
 monto_pagado numeric(10,2) NOT NULL DEFAULT 0 CHECK(monto_pagado BETWEEN 0 AND monto_total),
 saldo_pendiente numeric(10,2) NOT NULL CHECK(saldo_pendiente=monto_total-monto_pagado AND saldo_pendiente>=0),
 estatus varchar(10) NOT NULL DEFAULT 'PENDIENTE',
 fecha_emision date NOT NULL, fecha_vencimiento date CHECK(fecha_vencimiento>=fecha_emision),
 CHECK(estatus=CASE WHEN monto_pagado=0 THEN 'PENDIENTE' WHEN saldo_pendiente=0 THEN 'LIQUIDADO' ELSE 'PARCIAL' END),
 CHECK((tipo_cargo='CUOTA_MENSUAL' AND periodo_mes IS NOT NULL AND periodo_anio IS NOT NULL
 AND periodo_mes BETWEEN 1 AND 12 AND periodo_anio BETWEEN 1900 AND 9999)
 OR (tipo_cargo='EXTRAORDINARIO' AND periodo_mes IS NULL AND periodo_anio IS NULL)),
 UNIQUE(id_usuario,periodo_anio,periodo_mes)
);
CREATE TABLE pagos (
 id_pago serial PRIMARY KEY, id_usuario int NOT NULL REFERENCES usuarios,
 registrado_por int NOT NULL REFERENCES usuarios, fecha_pago timestamptz NOT NULL,
 monto_total_recibido numeric(10,2) NOT NULL CHECK(monto_total_recibido>0 AND monto_total_recibido<=99999999.99),
 metodo_pago varchar(16) NOT NULL CHECK(metodo_pago IN ('EFECTIVO','TRANSFERENCIA','TARJETA')),
 referencia varchar(80)
);
CREATE TABLE detalle_pagos (
 id_detalle serial PRIMARY KEY, id_pago int NOT NULL REFERENCES pagos,
 id_cargo int NOT NULL REFERENCES cargos,
 monto_abonado numeric(10,2) NOT NULL CHECK(monto_abonado>0 AND monto_abonado<=99999999.99),
 UNIQUE(id_pago,id_cargo)
);
CREATE TABLE egresos (
 id_egreso serial PRIMARY KEY, registrado_por int NOT NULL REFERENCES usuarios,
 concepto varchar(150) NOT NULL, categoria varchar(60) NOT NULL,
 monto numeric(10,2) NOT NULL CHECK(monto>0 AND monto<=99999999.99),
 fecha_egreso timestamptz NOT NULL, comprobante_ref varchar(100)
);
CREATE INDEX pagos_fecha ON pagos(fecha_pago);
CREATE INDEX pagos_socio ON pagos(id_usuario);
CREATE INDEX aplicaciones ON detalle_pagos(id_cargo);
CREATE INDEX gastos_fecha ON egresos(fecha_egreso);

-- Cada aplicación actualiza su obligación dentro de la misma transacción.
CREATE FUNCTION aplicar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE cargos SET monto_pagado=monto_pagado+NEW.monto_abonado,
 saldo_pendiente=saldo_pendiente-NEW.monto_abonado,
 estatus=CASE WHEN saldo_pendiente=NEW.monto_abonado THEN 'LIQUIDADO' ELSE 'PARCIAL' END
 WHERE id_cargo=NEW.id_cargo AND saldo_pendiente>=NEW.monto_abonado
 AND id_usuario=(SELECT id_usuario FROM pagos WHERE id_pago=NEW.id_pago);
 IF NOT FOUND THEN RAISE EXCEPTION 'Aplicación inválida'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER aplicar_abono AFTER INSERT ON detalle_pagos FOR EACH ROW EXECUTE FUNCTION aplicar();

CREATE FUNCTION cuadrar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (SELECT monto_total_recibido FROM pagos WHERE id_pago=NEW.id_pago)
 IS DISTINCT FROM (SELECT sum(monto_abonado) FROM detalle_pagos WHERE id_pago=NEW.id_pago)
 THEN RAISE EXCEPTION 'Recibo sin cuadrar'; END IF;
 RETURN NEW;
END $$;
CREATE CONSTRAINT TRIGGER validar_recibo AFTER INSERT ON pagos DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION cuadrar();
CREATE CONSTRAINT TRIGGER validar_detalle AFTER INSERT ON detalle_pagos DEFERRABLE INITIALLY DEFERRED
 FOR EACH ROW EXECUTE FUNCTION cuadrar();
CREATE FUNCTION inmutable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'Historial inmutable'; END $$;
CREATE TRIGGER conservar_pago BEFORE UPDATE OR DELETE ON pagos FOR EACH ROW EXECUTE FUNCTION inmutable();
CREATE TRIGGER conservar_detalle BEFORE UPDATE OR DELETE ON detalle_pagos FOR EACH ROW EXECUTE FUNCTION inmutable();
COMMIT;
