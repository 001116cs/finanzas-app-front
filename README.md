# finanzas-app-front

Front de finanzas-app, una app web (pensada para el celular) para llevar tus finanzas personales: categorías, gastos e ingresos, y totales por mes. Next.js + Supabase Auth; consume la API de [finanzas-app-back](../finanzas-app-back/README.md).

## Puesta en marcha local

Requisitos: Node 22+ y el back corriendo en `http://localhost:3001`.

```bash
npm install
cp .env.example .env.local   # completa NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev                  # http://localhost:3000
```

| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL del proyecto Supabase. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key del proyecto Supabase. |
| `NEXT_PUBLIC_API_URL` | URL pública del back (local: `http://localhost:3001`). |

## Tipos de la API

```bash
npm run api:tipos
```

Genera `src/lib/api/esquema.d.ts` a partir de `../finanzas-app-back/openapi.json` (el back debe estar clonado al lado; se regenera con `npm run openapi:export` en el back).

## Importar desde Excel

En **Importar** puedes traer movimientos desde un archivo `.xlsx`, `.xls` o `.csv` (hasta 5 MB y 2.000 filas por importación).

1. **Archivo**: elige el archivo (y la hoja, si el libro tiene varias).
2. **Columnas**: indica cuáles son Descripción y Monto (obligatorias), y opcionalmente Fecha y Categoría. Elige el tipo del lote (gastos o ingresos) y revisa el recuadro de formato de montos (`1.234,56` o `1,234.50`) y de fechas (día/mes o mes/día). Si el formato es ambiguo, debes confirmarlo para continuar. Si hay montos positivos y negativos, elige con cuáles quedarte.
3. **Categorías**: si el archivo trae categorías que no existen, elige crearlas, usar la categoría del lote o dejarlas sin categoría.
4. **Vista previa**: se avisa de las filas que ya tienes registradas (misma fecha, monto, descripción y tipo) para revisarlas, incluirlas u omitirlas. Las filas excluidas por regla se ven tachadas con su motivo; puedes desmarcar las que no quieras.
5. **Confirmar**: se guarda todo el lote o nada. Una fila sin fecha se registra con la fecha de hoy en tu zona horaria.

Debajo del asistente está el **historial**: cada importación se puede **deshacer**, lo que elimina todos sus movimientos (aunque los hayas editado). Las categorías creadas por la importación se conservan. Archivos de ejemplo en `src/lib/importacion/__fixtures__/`.

## Tests

```bash
npm test
```

## Despliegue

Orden: Supabase, Railway (back), Vercel (front) y, al final, volver a Railway para fijar `FRONT_URL`.

### a) Supabase

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Authentication → Sign In / Providers → Email: deja **Confirm email** desactivado hasta configurar el correo (sección f).
3. Project Settings → JWT Keys: el proyecto debe usar claves de firma asimétricas (ES256/RS256); el secreto HS256 heredado no valida en el back.
4. Project Settings → API: copia el **Project URL** y la **anon key** (para el front).
5. Connect → Connection string → **Session pooler** (puerto 5432): copia la cadena Postgres (reemplaza la contraseña) para `DATABASE_URL` del back. Funciona desde hosts IPv4 como Railway y admite sentencias preparadas y migraciones. No uses el Transaction pooler (puerto 6543): no soporta sentencias preparadas y este back las usa.

### b) Railway (back)

1. New Project → Deploy from GitHub repo → elige `finanzas-app-back`. Railway detecta el `Dockerfile`.
2. En Variables añade:
   - `DATABASE_URL`: la cadena del Session pooler de Supabase.
   - `SUPABASE_URL`: el Project URL.
   - `FRONT_URL`: provisional (ej. `http://localhost:3000`); se actualiza en el paso d.
   - `NODE_ENV=production`.
3. Settings → Deploy → **Pre-deploy command**: `npm run db:migrate` (en la imagen ejecuta `node dist/scripts/migrar.js` y aplica las migraciones de `drizzle/`).
4. Settings → Networking: genera un dominio público.
5. Verifica: `curl https://<back>/health` devuelve `{"status":"ok"}`.

### c) Vercel (front)

1. Add New Project → importa `finanzas-app-front`.
2. Variables de entorno:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_API_URL`: el dominio público de Railway (con `https://`, sin barra final).
3. Deploy y copia la URL resultante.

### d) Cerrar el ciclo

En Railway cambia `FRONT_URL` por la URL de Vercel (sin barra final; es el único origen que permite CORS) y espera el redeploy.

### e) Prueba manual en el celular

Abre la URL de Vercel en el móvil:

- [ ] Registrarse y ver las 10 categorías sugeridas.
- [ ] Crear un gasto y un ingreso, y ver los totales.
- [ ] Cambiar a "mes anterior".
- [ ] Eliminar una categoría con movimientos usando "mover".
- [ ] Comprobar en Supabase (Table Editor) que los datos están guardados.

### f) Emails: verificación de cuenta y recuperación de contraseña

La app envía dos emails a través de Supabase Auth: el de **confirmación de cuenta** al registrarse y el de **recuperar contraseña**. Supabase necesita un SMTP propio para enviar a cualquier usuario (su servicio por defecto sólo entrega a los miembros del proyecto y con pocos envíos por hora).

**Orden importante:** despliega primero el front con estos cambios y después activa la confirmación (paso 5). El front funciona con la confirmación activada o desactivada.

1. **Contraseña de aplicación de Gmail** (requiere la verificación en dos pasos activada en tu cuenta de Google): Cuenta de Google → Seguridad → Verificación en dos pasos → Contraseñas de aplicaciones → crea una llamada "finanzas-app" y copia los 16 caracteres. No la pegues en ningún archivo del repositorio.
2. **SMTP en Supabase**: Authentication → Emails → SMTP Settings → *Enable Custom SMTP*:
   - Sender email: tu Gmail · Sender name: `Finanzas`
   - Host: `smtp.gmail.com` · Port: `465`
   - Username: tu Gmail · Password: la contraseña de aplicación
   - Gmail permite unos 500 envíos al día; para algo más serio, usa un servicio transaccional (Brevo, Resend) con dominio propio.
3. **URLs**: Authentication → URL Configuration:
   - Site URL: la URL de Vercel (ej. `https://finanzas-app-front.vercel.app`).
   - Redirect URLs: añade `https://finanzas-app-front.vercel.app/auth/confirmar` y, para desarrollo, `http://localhost:3000/auth/confirmar`.
4. **Plantillas**: Authentication → Emails → Templates. Los enlaces deben llevar a `/auth/confirmar` con `token_hash` (la app verifica el enlace en el servidor).
   - **Confirm signup** — Asunto: `Confirma tu cuenta de Finanzas`
     ```html
     <h2>Confirma tu cuenta</h2>
     <p>Hola, gracias por registrarte en Finanzas.</p>
     <p><a href="{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=email&next=/">Confirmar mi cuenta</a></p>
     <p>Si no creaste esta cuenta, ignora este correo.</p>
     ```
   - **Reset Password** — Asunto: `Cambia tu contraseña de Finanzas`
     ```html
     <h2>Cambia tu contraseña</h2>
     <p>Recibimos una solicitud para cambiar la contraseña de tu cuenta.</p>
     <p><a href="{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=recovery&next=/nueva-contrasena">Elegir una contraseña nueva</a></p>
     <p>Si no lo pediste, ignora este correo: tu contraseña no cambia.</p>
     ```
5. **Activa la confirmación**: Authentication → Sign In / Providers → Email → activa **Confirm email**. Las cuentas que ya existían siguen funcionando (ya figuran como confirmadas).
6. **Prueba**:
   - [ ] Registrarse con un email real → aparece "Revisa tu correo" → el enlace del email lleva al dashboard con la moneda elegida.
   - [ ] Intentar entrar antes de confirmar → aviso y botón "Reenviar".
   - [ ] "¿Olvidaste tu contraseña?" → email → elegir una nueva → entrar con ella.
   - [ ] Ajustes → "Cambiar contraseña".
