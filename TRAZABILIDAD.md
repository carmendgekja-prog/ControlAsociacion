# Trazabilidad del planteamiento

| Apartado | Implementación | Evidencia en MATRIZ.md |
|---|---|---|
| 1 y 2. Administración, socio y confidencialidad | app.js configura express-session. src/middleware.js comprueba actividad, versión de clave, token y rol. src/routes.js separa /cuenta del bloque ADMIN. src/controllers.js toma el ID de la sesión para el miembro | 01–05 y 16 |
| 3.1. Padrón y obligaciones | /miembros, /acceso, /cargos, /mensuales y /extraordinarios. src/service.js aplica la cuota de cada activo. El índice único evita repetir periodos | 05–07 y 19 |
| 3.2. Pagos | /pagos y views/payments.ejs. payment valida centavos con BigInt, bloquea cargos por ID en orden y crea encabezado y aplicaciones. El disparador aplicar_abono actualiza cada cargo. validar_recibo y validar_detalle verifican la suma al confirmar | 07–10, 12, 15 y 18 |
| 3.3. Egresos y fondo | /egresos y /resumen. expense registra en transacción. dashboard consulta agregados históricos, estados, serie de seis meses y movimientos | 11, 13 y 17 |
| 3.4 y 5.1. Corte y exportación | /corte, src/reports.js, src/format.js y views/report.ejs. Lectura con instantánea consistente, desde el inicio inclusive hasta el día posterior exclusivo. El resumen suma encabezados y el desglose lista aplicaciones. CSV UTF-8 e impresión A4 horizontal | 12–14 y 20 |
| 4. Capas | Vistas EJS en views, recursos en public, enrutamiento y controladores en src, validación en validate.js, negocio en service.js, consultas en reports.js y conexión en db.js | 01–20 |
| 5. Esquema estándar | database/schema.sql contiene usuarios, cargos, pagos, detalle_pagos y egresos. SERIAL, NUMERIC(10,2), DATE, TIMESTAMPTZ y dominios mediante CHECK. Claves foráneas, índices y restricciones. Los cortes se calculan bajo demanda | 06–15 |
| 6. Entrega | database/seed.sql, README.md, tests/run.js, MATRIZ.md, código y repositorio portátil | Instalación local y reproducción del escenario |

El servidor sirve HTML y procesa formularios con redirección tras cada escritura. Las vistas de consulta del socio carecen de parámetros de selección de usuario. La única operación de escritura habilitada para ese perfil después del acceso es cerrar su propia sesión.
