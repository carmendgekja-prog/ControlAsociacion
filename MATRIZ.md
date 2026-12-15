# Matriz de pruebas · Control Asociación v1.0

Ejecución local en Linux con Node.js 24.24.0, PostgreSQL 19.0 y Chromium sin interfaz gráfica. Se verificó también la reinstalación desde package-lock.json con npm ci usando la caché. Los casos 01 a 16 se reproducen con npm test. Las pruebas HTTP emplean sesiones y formularios reales. Los casos de navegador se ejecutaron por separado con Playwright.

| Caso | Acción y resultado esperado | Resultado observado | Estado |
|---|---|---|---|
| 01 | Clave incorrecta rechazada y administrador válido admitido | HTTP 401 y redirección 303 al iniciar correctamente, tablero accesible | Aprobada |
| 02 | Ana solicita /cuenta?id=3&socio=3 y /miembros/3. Solo debe ver su cuenta | Se mostró Ana sin Luis ni fondo global. Ruta del otro socio con 403 | Aprobada |
| 03 | Miembro intenta consultar y modificar módulos administrativos | 6 GET y 6 POST con token válido devolvieron 403 | Aprobada |
| 04 | Rechazar operación sin token correcto | Egreso rechazado con 403 | Aprobada |
| 05 | Crear, editar, restablecer clave y bloquear un miembro inactivo | Nombre actualizado, clave anterior rechazada, sesión invalidada al siguiente acceso y nuevo ingreso bloqueado | Aprobada |
| 06 | Emitir febrero dos veces para ocho activos y un inactivo | 8 cargos únicos, cuota de Ana por $500, inactivo excluido | Aprobada |
| 07 | Abonar $200 a un cargo de $500 | PARCIAL con $300 pendientes | Aprobada |
| 08 | Impedir $301 contra $300, cargo de otro socio y total desigual | Las tres solicitudes devolvieron 400 | Aprobada |
| 09 | Forzar error tras insertar recibo de $100 y detalle de $25 | PostgreSQL rechazó la confirmación. Sin encabezado persistido y saldo intacto de $300 | Aprobada |
| 10 | Completar con $300 en otro recibo | LIQUIDADO con saldo $0.00 | Aprobada |
| 11 | Registrar egreso de $150 | Fondo histórico disminuyó exactamente $150 | Aprobada |
| 12 | Repartir un recibo de $110 entre dos cargos | Dos aplicaciones de $99.99 y $10.01, ingreso agregado de $110 | Aprobada |
| 13 | Incluir el inicio y último segundo del periodo y excluir el día siguiente | Dos abonos en febrero y cierre de $1,350 en SQL y pantalla | Aprobada |
| 14 | Exportar resumen, miembro y gasto en CSV | Se verificaron los cinco indicadores, Ana Torres y Luz | Aprobada |
| 15 | Competir por $100 con dos cobros de $70 | Una confirmación y saldo final de $30 | Aprobada |
| 16 | Cargar vistas, salir y solicitar resumen | Vistas con 200 y redirección 303 tras salir | Aprobada |
| 17 | Evitar desplazamiento horizontal de página | Ancho del documento dentro de 360, 390, 768, 1024 y 1440 px en las 11 vistas indicadas abajo | Aprobada |
| 18 | Registrar pago desde navegador con Liquidar | Distribuido $500, pendiente de asignar $0, confirmación del recibo 34 | Aprobada |
| 19 | Filtrar cargos y abrir diálogo de cambio de clave | 6 cargos parciales y diálogo con Ana Torres | Aprobada |
| 20 | Imprimir un corte de demostración a PDF | Se leyó en el PDF el periodo, los cinco indicadores y los abonos, incluido el recibo 34 | Aprobada |
| 21 | Instalar en Windows y acceder desde un teléfono físico por Wi-Fi | No ejecutado en equipos físicos | Pendiente |

## Cuadre aislado de referencia

| Fecha y hora de Mazatlán | Movimiento | Efecto esperado | Efecto observado |
|---|---|---:|---:|
| 31/01/2001 23:59:59 | Cobro previo | $1,000 iniciales | $1,000 iniciales |
| 01/02/2001 00:00:00 | Primer pago | +$200 | +$200 |
| 15/02/2001 10:00:00 | Luz | −$150 | −$150 |
| 28/02/2001 23:59:59 | Segundo pago | +$300 | +$300 |
| 01/03/2001 00:00:00 | Recibo de dos cargos | Excluido de febrero | Excluido de febrero |

El cargo mensual de $500 queda liquidado. Ingresos de $500 menos egresos de $150 producen un flujo de $350. El saldo inicial de $1,000 más $350 da **$1,350**. El fallo inducido y los intentos rechazados dejan el resultado intacto.

## Revisión visual

Se midió el ancho del documento en inicio de sesión, resumen, padrón, edición, cuenta individual del administrador, cargos, pagos generales, pagos de un socio, egresos, corte y portal. Se inspeccionó el tablero en escritorio y móvil. Las tablas permiten desplazamiento interno. Se abrió el menú móvil para cerrar sesión. La emulación del ancho cubre la presentación en Chromium, no la conectividad de la red del aula.
