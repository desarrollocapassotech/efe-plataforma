# Entornos: producción y QA

| | Producción | QA |
|---|---|---|
| Rama | `main` | `develop` |
| Web | `efe-web` → app.efecapital.com.ar | `efe-web-qa` → https://efe-web-qa.web.app |
| Admin | `efecapitaladmin` → https://efecapitaladmin.web.app | `efecapitaladmin-qa` → https://efecapitaladmin-qa.web.app |
| Publicación web/admin | a mano: "Publicar web" y "Publicar admin" | sola en cada push a `develop`: "Publicar QA" |
| API (Render) | `efe-api` (`render.yaml`), sola desde `main` | `efe-api-qa` (`render-qa.yaml`), sola desde `develop` |
| Base (Neon) | proyecto `efe-plataforma`, rama `production` | proyecto `efe-plataforma-desarrollo` (ver abajo) |
| Informes y ONs en la web | ocultas | visibles |
| Jobs programados | sí (`jobs.yml`) | no |

## Flujo de trabajo

1. Todo cambio va primero a `develop`. El CI corre y "Publicar QA" sube web y admin de QA; Render despliega la API de QA.
2. Se prueba en QA.
3. Con el ok, `develop` se pasa a `main` (merge). Render despliega la API de producción sola; la web y el admin de producción se publican a mano con "Publicar web" y "Publicar admin".

Las migraciones nuevas se aplican primero en la base de QA (Render corre `prisma migrate deploy` en el build de `efe-api-qa`) y recién al pasar a `main` en producción.

## Secciones ocultas en producción

`apps/web/src/lib/secciones.ts`: Informes y Obligaciones negociables se ven solo en `pnpm dev` y en el build con `VITE_ENTORNO=qa`. En cualquier otro build (producción, o si falta la variable) no hay opción en "Más" ni rutas: por URL se ve "No encontramos esta página". "Publicar web" y `pnpm deploy:web` fuerzan `VITE_ENTORNO=produccion`.

La API no cambia: sus endpoints de informes y ONs siguen existiendo (los usa el admin de producción, que no se tocó) y el analizador de ONs sigue pidiendo Premium. Para mostrarlas en producción alcanza con cambiar `MOSTRAR_INVERSIONES`.

## Qué comparten QA y producción (ojo)

- **Firebase:** el mismo proyecto `efecapitaladmin`. Los usuarios y el login son los mismos (el que entra a QA con su cuenta de Google usa la misma cuenta), pero sus datos de la app quedan en la base de QA.
- **Admin, Mensajes y Documentos de clientes:** todavía se leen y escriben en Firestore y Storage del proyecto (Fase 11 pendiente). En el admin de QA esos datos **son los reales**: lo que se borre o mande ahí, pasa en producción.
- **Faktia:** el admin de QA solo factura si se cargan `QA_FAKTIA_API_URL` y `QA_FAKTIA_APP_URL`. Vacías, la sección Facturas queda apagada. No poner las de Faktia de producción: emitiría comprobantes reales en ARCA.

## Pasos a mano para crear QA (una sola vez)

### 1. Base de QA (Neon)
Opción recomendada: una rama `qa` dentro del proyecto `efe-plataforma-desarrollo`, creada desde `develop` (Neon → Branches → New branch). Así QA no se mezcla con lo que se prueba en local. Alternativa: usar la rama `develop` directamente. Ya está con las mismas migraciones que producción (al 27/12/2026) y las 112 ONs.
Copiar las dos connection strings de esa rama: con pooler (`DATABASE_URL`) y directa (`DIRECT_URL`).

### 2. Sitios de Firebase Hosting
Firebase console → proyecto `efecapitaladmin` → Hosting → "Agregar otro sitio": `efe-web-qa` y `efecapitaladmin-qa`. Si un nombre está tomado, elegir otro y cambiarlo en `.firebaserc` (targets `web-qa` y `admin-qa`) y en `CORS_ORIGINS` de `render-qa.yaml`.

### 3. Dominios autorizados para el login
Firebase console → Authentication → Settings → Dominios autorizados → agregar `efe-web-qa.web.app` y `efecapitaladmin-qa.web.app`.

### 4. API de QA en Render
New → Blueprint → `desarrollocapassotech/efe-plataforma`, rama `develop`, Blueprint Path `render-qa.yaml` (o New → Web Service con los mismos valores). Plan gratis. Variables:
- `DATABASE_URL` y `DIRECT_URL`: las del paso 1 (nunca las de producción).
- `FIREBASE_CLIENT_EMAIL` y `FIREBASE_PRIVATE_KEY`: las mismas de `efe-api` de producción.
- `JOBS_SECRET`: uno nuevo (`openssl rand -hex 32`).
- Sin `RESEND_API_KEY`: los mails de QA quedan en el log.
Verificar `https://<servicio>.onrender.com/api/v1/health/db` → `db: "ok"`.
Si la base es nueva, cargar los admins con el seed (ver DEPLOY.md, paso 4, con la `DATABASE_URL` de QA).

### 5. Variables del repo en GitHub
Settings → Secrets and variables → Actions → Variables:
- `QA_API_URL` = `https://<servicio>.onrender.com/api/v1`
- `QA_HABILITADO` = `true`
- Opcionales: `QA_FAKTIA_API_URL`, `QA_FAKTIA_APP_URL` (un Faktia de prueba).
Los secrets de Firebase ya están (son los de "Publicar web").

### 6. Primera publicación
Actions → "Publicar QA" → Run workflow, rama `develop`. Después publica sola con cada push a `develop`.

### Opcional
- Datos económicos en QA: correr una vez `curl -X POST -H "X-Jobs-Secret: <JOBS_SECRET de QA>" https://<servicio>.onrender.com/api/v1/internal/jobs/indicadores-historico`. QA no tiene crons: recurrentes, recordatorios y precios de ONs no corren solos.
- Proteger `main` en GitHub (Settings → Branches) para que solo entre por merge desde `develop`.
