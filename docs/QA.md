# Entornos: producción y QA

| | Producción | QA |
|---|---|---|
| Rama | `main` | `develop` |
| Web | sitio `efe-web` → app.efecapital.com.ar | sitio `efe-web-qa` → https://efe-web-qa.web.app |
| Publicación de la web | a mano: "Publicar web" | sola en cada push a `develop`: "Publicar QA" |
| Informes y ONs en la web | ocultas | visibles |
| Admin | `efecapitaladmin` ("Publicar admin") | no hay: se usa el de producción |
| API y base | `efe-api` en Render (sola desde `main`), Neon `efe-plataforma` | **las mismas de producción** |

QA usa la API y la base de producción (pedido de Elías, 28/12/2026): lo que se carga en QA queda en los datos reales de esa cuenta. Sirve para ver las secciones ocultas, no para probar cambios de la API ni migraciones: esos solo llegan a producción al pasar a `main`.

## Flujo de trabajo

1. Los cambios de la web van primero a `develop`. El CI corre y "Publicar QA" la sube a https://efe-web-qa.web.app.
2. Se mira en QA.
3. Con el ok, `develop` pasa a `main` y se publica con "Publicar web" (y "Publicar admin" si cambió el admin). Render despliega la API sola desde `main`.

## Secciones ocultas en producción

`apps/web/src/lib/secciones.ts`: Informes y Obligaciones negociables se ven solo en `pnpm dev` y en el build con `VITE_ENTORNO=qa`. En cualquier otro build (producción, o si falta la variable) no hay opción en "Más" ni rutas: por URL se ve "No encontramos esta página". "Publicar web" y `pnpm deploy:web` fuerzan `VITE_ENTORNO=produccion`.

La API no cambia: sus endpoints de informes y ONs siguen (los usan el admin y la web de QA) y el analizador de ONs sigue pidiendo Premium. Para mostrarlas en producción alcanza con cambiar `MOSTRAR_INVERSIONES`.

## Lo que hace falta para QA

- **Sitio:** "Publicar QA" crea `efe-web-qa` en el proyecto `efecapitaladmin` si no existe. Si el nombre estuviera tomado, cambiarlo en `.firebaserc` (target `web-qa`), en `SITIO_QA` del workflow y en `ORIGENES_QA`.
- **CORS:** la API acepta siempre `https://efe-web-qa.web.app` y `https://efe-web-qa.firebaseapp.com` (`ORIGENES_QA` en `apps/api/src/configurar-app.ts`), además de `CORS_ORIGINS`.
- **Login con Google (a mano, como en app.efecapital.com.ar):** Firebase console → Authentication → Settings → Dominios autorizados → `efe-web-qa.web.app` (hecho 28/12), y en Google Cloud console (proyecto `efecapitaladmin`) → APIs y servicios → Credenciales → cliente OAuth web → URIs de redireccionamiento autorizados → `https://efe-web-qa.web.app/__/auth/handler`. La web usa ese mismo dominio como `authDomain` (`apps/web/src/lib/firebase.ts`), porque en el celular el redirect por `efecapitaladmin.firebaseapp.com` pierde la sesión.
- **Recordatorios push:** QA no los ofrece (el build no lleva las claves de FCM), para no duplicar avisos con producción.
