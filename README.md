# Control Asociación v1.0

Aplicación local para Interfaces Web, 7.º semestre de ISC. Un servidor Express sirve las vistas EJS, la fuente Inter, los iconos Lucide y las gráficas Chart.js. La única base de datos es PostgreSQL. Todos los importes están en MXN.

## Instalación en Windows

Usa Node.js 24 con npm, PostgreSQL local iniciado y pgAdmin o psql. Instala las dependencias con internet antes de la exposición. Después puedes trabajar sin conexión externa.

1. Descomprime el ZIP. Abre PowerShell **en la carpeta ControlAsociacion que contiene package.json**. Comprueba el entorno.

~~~powershell
Get-Location
Test-Path .\package.json
node --version
npm.cmd --version
npm.cmd ci
~~~

2. En pgAdmin conecta con tu servidor local. En Databases elige Create → Database, asigna el nombre **control_asociacion** y usa como propietario el usuario que pondrás en DB_USER. Guarda. Si prefieres usar psql, ejecuta una sola vez el equivalente con el administrador local.

~~~powershell
psql -h 127.0.0.1 -U postgres -d postgres -c "CREATE DATABASE control_asociacion;"
~~~

3. Genera el archivo local de configuración y un secreto aleatorio. El comando evita sobrescribir un archivo existente.

~~~powershell
node -e "const fs=require('node:fs');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('SESSION_SECRET=','SESSION_SECRET='+require('node:crypto').randomBytes(32).toString('hex')),{flag:'wx'})"
notepad.exe .env
~~~

Ajusta DB_USER y DB_PASSWORD a los de tu instalación de PostgreSQL. Si la contraseña contiene espacios o #, enciérrala entre comillas dobles. Verifica DB_HOST, DB_PORT y DB_NAME. Conserva el secreto generado. Guarda el archivo como .env, sin extensión adicional. Las credenciales de la base son independientes de los accesos de demostración.

4. Con la base vacía, crea las tablas y carga las muestras una sola vez.

~~~powershell
npm.cmd run setup
~~~

Espera los mensajes «schema aplicado» y «seed aplicado». Si ya cargaste ambos archivos manualmente, omite este comando. La estructura y las muestras se confirman por separado. Si solo falla la carga de muestras, corrige la causa y ejecuta únicamente seed.sql.

5. Arranca la aplicación y abre [http://127.0.0.1:3000](http://127.0.0.1:3000). Mantén abierta la terminal mientras la uses. Para detenerla pulsa Ctrl+C. En arranques posteriores solo necesitas PostgreSQL y npm.cmd start.

~~~powershell
npm.cmd start
~~~

### Alternativas al paso 4

En pgAdmin selecciona **control_asociacion**, abre Query Tool, carga y ejecuta database/schema.sql completo con F5. Luego abre database/seed.sql y ejecútalo en la misma base. Con psql desde la raíz del proyecto puedes usar estos comandos.

~~~powershell
psql -h 127.0.0.1 -U postgres -d control_asociacion -v ON_ERROR_STOP=1 -f database/schema.sql
psql -h 127.0.0.1 -U postgres -d control_asociacion -v ON_ERROR_STOP=1 -f database/seed.sql
~~~

### Acceso de demostración

| Perfil | Correo | Contraseña ficticia |
|---|---|---|
| Administrador | admin@isc.test | DemoISC26! |
| Socia ISC-001 | ana@isc.test | DemoISC26! |
| Socio ISC-002 | luis@isc.test | DemoISC26! |

También puedes usar sofia, mateo, carla, diego, elena y pablo con el mismo dominio y contraseña. Los datos iniciales cubren seis meses relativos a la fecha de instalación, ocho miembros y un administrador. Usa una ventana privada para mantener una segunda sesión simultánea.

## Demostración de clase

1. Abre Resumen y anota el fondo. En Miembros consulta la cuenta de Ana Torres.
2. En Pagos elige a Ana y pulsa Consultar cargos. En «Encuentro anual» de $350 registra $200 en Abono y $200 en Total recibido. Confirma. Verifica el saldo de $150 en la cuenta. Usa Liquidar para llenar el importe restante y captura $150 en el total del segundo recibo.
3. Para un recibo compartido entre cargos escribe un abono en cada fila que corresponda y la suma en Total recibido. Deja las demás vacías. Verifica el nombre del socio en «Distribución del recibo». El selector superior cambia el contexto al pulsar Consultar cargos.
4. Registra un egreso y comprueba el descuento en Resumen. En Corte de caja selecciona el intervalo y pulsa Calcular corte. Los botones de CSV e impresión corresponden al intervalo **ya calculado**. En el cuadro de impresión elige Guardar como PDF.
5. Abre el portal de Ana. Comprueba su saldo y sus abonos. Al visitar /miembros/3 desde ese perfil debes recibir un rechazo.
6. En Cuotas y cargos genera un mes nuevo dos veces. La segunda ejecución omite los cargos existentes. Los cargos colectivos se asignan a los miembros activos. La baja conserva el historial y permite al administrador cobrar deudas previas.

Las fechas y horas se interpretan en America/Mazatlan, incluso desde un móvil con otra zona. Revisa la hora propuesta al abrir cada formulario. El periodo de una cuota es independiente de su fecha de emisión. El saldo global considera todos los movimientos registrados. El corte usa las fechas capturadas.

## Acceso desde un teléfono

En .env cambia HOST a 0.0.0.0 y reinicia el servidor. Conecta computadora y móvil a la misma red privada de confianza. Ejecuta ipconfig en otra terminal y copia la dirección IPv4 del adaptador activo. Si fuera 192.168.1.25 abre http://192.168.1.25:3000 en el navegador del teléfono. Sustituye la IP y el puerto por los tuyos. Si Windows pregunta por Node, permite la conexión en la red privada de la demostración. Mantén PostgreSQL en la computadora y DB_HOST en 127.0.0.1. Una red de invitados puede aislar los dispositivos. Vuelve a HOST=127.0.0.1 al terminar.

## Verificación y alcance

Desde otra terminal en la misma carpeta ejecuta **npm.cmd test**. Las pruebas levantan Express en un puerto libre y crean un esquema PostgreSQL aleatorio que eliminan al terminar. El usuario de prueba necesita permiso CREATE en la base. Se recomienda una base local de desarrollo. El escenario de $1,350 existe solo durante las pruebas. El tablero de demostración tiene otros movimientos. Consulta MATRIZ.md y TRAZABILIDAD.md.

La sesión se guarda en la memoria del servidor y caduca a las cuatro horas. Reiniciar Express cierra sesiones y conserva los registros de PostgreSQL. Esta versión usa HTTP local con cuentas ficticias. Evita exponerla a internet o usarla con datos reales. El archivo .env queda excluido de Git.

Si recibes ECONNREFUSED revisa el servicio y el puerto de PostgreSQL. Si falla la autenticación revisa DB_USER y DB_PASSWORD. Si ya existen las tablas verifica DB_NAME y evita ejecutar setup de nuevo. EADDRINUSE indica un puerto ocupado. Detén la instancia anterior o cambia PORT.

El ZIP incluye el código listo para abrir y una copia Git portátil junto a la carpeta. Recuperar su historial es opcional. Desde el directorio que contiene el archivo .bundle ejecuta lo siguiente para obtener otra copia.

~~~powershell
git clone ControlAsociacion.bundle ControlAsociacionGit
~~~
