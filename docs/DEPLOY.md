# Deploy a producción (Fase 8)

> Web de QA (rama `develop`, contra la API de producción) y secciones ocultas en producción: ver [QA.md](QA.md).

Lo que está en el repo y lo que hay que hacer a mano. **Nada se despliega solo** hasta completar los pasos manuales: Render no conoce el repo hasta que se conecta el Blueprint, y los workflows de deploy y de jobs no hacen nada mientras la variable `DEPLOY_HABILITADO` del repo no sea `true`.

## API en Render (`render.yaml`)

En el repo: el Blueprint con el web service `efe-api` (plan pago `0.5c-512mb`, región Virginia, la más cercana a Neon São Paulo), build con Turbo + `prisma migrate deploy` al final (con el plan pago se puede mover a `preDeployCommand`), health check `/api/v1/health` y auto-deploy desde `main`.

A mano, en el dashboard de Render:

1. New → Blueprint → elegir `desarrollocapassotech/efe-plataforma` (rama `main`).
2. Cargar las variables marcadas `sync: false`:
   - `DATABASE_URL` y `DIRECT_URL`: connection strings pooled y directa del proyecto Neon **`efe-plataforma`**, rama **`production`** (nunca las de desarrollo).
   - `FIREBASE_CLIENT_EMAIL` y `FIREBASE_PRIVATE_KEY`: de la service account de `efecapitaladmin` (la clave con sus `\n`, la API los convierte).
   - `CORS_ORIGINS`: `https://app.<dominio>,https://admin.<dominio>` (y los `*.web.app` mientras no haya dominio).
   - `JOBS_SECRET`: largo y aleatorio (`openssl rand -hex 32`). El mismo valor va al secret `API_JOBS_SECRET` de GitHub.
   - `SENTRY_DSN`: el del proyecto `efe-api` (opcional).
3. Primer deploy. Verificar `https://efe-api-jgch.onrender.com/api/v1/health/db` → `db: "ok"` (hecho el 08/12/2026).
4. Seed de admins (Elías y Flor), desde una máquina con `DATABASE_URL` de producción en el entorno (sin guardarlo en archivos): `SEED_ADMIN_FIREBASE_UID=… SEED_ADMIN_EMAIL=… pnpm --filter @efe/api exec prisma db seed`.
5. Carga inicial de indicadores: `curl -X POST -H "X-Jobs-Secret: …" https://<api>/api/v1/internal/jobs/indicadores-historico`.
6. Dominio `api.<dominio>` en Render (Custom Domains).

## Web y admin en Firebase Hosting

**Web, hoy (manual):** `pnpm deploy:web` (necesita `firebase login`): build con la URL de la API de producción + deploy al sitio `efe-web` → `https://efe-web.web.app`. El workflow `deploy-web.yml` queda para cuando estén los secrets `VITE_*` y `FIREBASE_SERVICE_ACCOUNT_HOSTING` en GitHub y `DEPLOY_HABILITADO=true`.

**Web desde GitHub (manual, sin la PC):** workflow `publicar-web.yml` ("Publicar web"). Solo corre a mano (Actions → Publicar web → Run workflow, rama `main`); un push no publica. Hace lo mismo que `pnpm deploy:web`. Necesita estos secrets del repo (Settings → Secrets and variables → Actions → New repository secret):
- `FIREBASE_SERVICE_ACCOUNT_HOSTING`: el JSON completo de una clave de cuenta de servicio de `efecapitaladmin` (Firebase console → ⚙ Configuración del proyecto → Cuentas de servicio → Generar nueva clave privada). Pegar el contenido entero del archivo y después borrarlo de la compu.
- `VITE_FIREBASE_API_KEY`: el valor de `VITE_FIREBASE_API_KEY` del `.env.local` de `apps/web` (también está en Firebase console → Configuración del proyecto → General → Tus apps → la web app).
- `VITE_FIREBASE_WEB_APP_ID`: el valor de `VITE_FIREBASE_APP_ID` del mismo `.env.local` (o el "ID de la app" en el mismo lugar de la consola).
- `VITE_SENTRY_DSN_WEB` (opcional): el de `VITE_SENTRY_DSN`, si está cargado.
- `VITE_FIREBASE_MESSAGING_SENDER_ID` y `VITE_FIREBASE_VAPID_KEY` (opcionales, para los recordatorios push): Firebase console → ⚙ Configuración del proyecto → Cloud Messaging. El primero es el "ID del remitente"; el segundo, en "Certificados push web" → "Generar par de claves", la clave pública que aparece. En la misma página, "API de Firebase Cloud Messaging (V1)" tiene que estar habilitada. Sin estos dos la web no ofrece activar recordatorios.
La URL de la API, el dominio de auth y el projectId van fijos en el workflow (son los de producción y públicos).

**Admin, hoy (manual):** `pnpm deploy:admin`: build con las URLs de producción (API de EFE y Faktia) + deploy al sitio **`efecapitaladmin`** (`https://efecapitaladmin.web.app`, el mismo del admin viejo: el target `admin` de `.firebaserc` apunta ahí). Para que funcione del todo:
- `CORS_ORIGINS` de la API en Render tiene que incluir `https://efecapitaladmin.web.app` y `https://efecapitaladmin.firebaseapp.com`.
- Faktia (facturas): integración creada en Faktia y `FIREBASE_FEDERACION` en su backend con el projectId `efecapitaladmin`, el id de la integración y los emails que operan (ver `FAKTIA/faktia-backend/docs/PRODUCCION.md` §7). Sin eso, Faktia responde 401.

**Admin desde GitHub (manual, sin la PC):** workflow `publicar-admin.yml` ("Publicar admin"). Solo corre a mano (Actions → Publicar admin → Run workflow, rama `main`); un push no publica. Hace lo mismo que `pnpm deploy:admin`, con las mismas URLs de producción fijas. Usa el mismo secret `FIREBASE_SERVICE_ACCOUNT_HOSTING` que "Publicar web"; `VITE_SENTRY_DSN_ADMIN` es opcional (el `VITE_SENTRY_DSN` del `.env` de `apps/admin`, si está cargado).

**Jobs programados:** `jobs.yml` corre con la variable `JOBS_HABILITADO=true` y los secrets `API_URL` (`https://efe-api-jgch.onrender.com`) y `API_JOBS_SECRET`. Los recordatorios push salen de ahí (21:00 y 10:00 ART) y usan la misma cuenta de servicio de Firebase que ya tiene la API (`FIREBASE_*`).

Ver la sección del paso 8.3 en `docs/PROGRESS.md` (archivos `firebase.json`, `.firebaserc` y workflows).

## CI

`.github/workflows/ci.yml` corre en cada PR y push a `main`: archivos prohibidos, formato, lint, typecheck, tests, build, migraciones al día (`prisma migrate diff --exit-code`) y e2e contra un Postgres 18 del runner.
