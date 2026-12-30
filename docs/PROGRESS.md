# Progreso

Bitácora de los pasos de `docs/PLAN.md`. Al terminar un paso: marcarlo, y anotar debajo lo que quedó pendiente o se decidió distinto.

## Fase 0 — Preparación (manual)

- [ ] 0.1 Seguridad del repo `gastos` (sacar keystores)
- [ ] 0.2 GitHub (repo `desarrollocapassotech/efe-plataforma`, archivar `efecapital-portal-customer`)
- [x] 0.3 Neon (`efe-plataforma` producción + `efe-plataforma-desarrollo` con `develop` y `test`)
- [ ] 0.4 Firebase `efecapitaladmin` (Auth, service account, web app "EFE Web", sitios de Hosting)
- [ ] 0.5 Otros (Render, Sentry, Docker Desktop)
- [ ] 0.6 Con Flor: wireframes y decisiones 1–3 de `ARCHITECTURE.md` §11

## Fase 1 — Base del monorepo

- [x] 1.1 Scaffold del monorepo
- [x] 1.2 `packages/shared`: dinero, fechas y features
- [x] 1.3 Scaffold de la API
- [x] 1.4 Schema Prisma del Lanzamiento 1 + seed
- [x] 1.5 Autenticación, roles y features
- [x] 1.6 Scaffold de la web
- [x] 1.7 Mover el admin al monorepo

## Fase 2 — Finanzas personales (Módulo 1)

- [x] 2.1 Cuentas y categorías (API)
- [x] 2.2 Movimientos y transferencias (API)
- [x] 2.3 Recurrencias + job
- [x] 2.4 Resumen mensual y evolución (API)
- [x] 2.5 Web: onboarding, cuentas y categorías
- [x] 2.6 Web: movimientos y carga rápida
- [x] 2.7 Web: dashboard

## Fase 3 — Tarjetas de crédito (Módulo 2)

- [x] 3.1 Cálculos de tarjeta en `shared`
- [x] 3.2 Tarjetas, compras y pagos (API)
- [x] 3.3 Web: tarjetas

## Fase 4 — Objetivos financieros (Módulo 3)

- [x] 4.1 Objetivos (shared + API + web)

## Fase 5 — Indicadores económicos (Módulo 4)

- [x] 5.1 Fuentes e ingesta
- [x] 5.2 Web: panel de indicadores

## Fase 6 — Admin: módulos de la plataforma

- [x] 6.1 Usuarios, métricas, auditoría e indicadores en el admin

## Fase 7 — Seguridad, privacidad y cumplimiento

- [x] 7.1 Auditoría, límites y datos del usuario

## Fase 8 — Deploy a producción

- [x] 8.1 CI
- [ ] 8.2 API en Render (archivos listos; falta lo manual)
- [ ] 8.3 Web y admin en Firebase Hosting (archivos listos; falta lo manual)
- [ ] 8.4 Smoke test de producción (script listo; falta correrlo)

## Fase 9 — Migrar datos de `gastos`

- [x] 9.1 Script de migración

## Fase 10 — Lanzamiento 1.5: test de perfil de inversor con IA

- [ ] 10.1 Cuestionario y motor de reglas
- [ ] 10.2 Capa de IA

## Fase 11 — Migrar el admin de Firestore a la API

- [x] 11.1 Modelos y API de asesoramiento
- [x] 11.2 Script de migración Firestore → Postgres (falta correrlo con los datos reales)
- [x] 11.3 Admin contra la API (falta publicarlo, después de migrar)

---

## Notas por paso

### 1.1 Scaffold del monorepo

- pnpm 10 fijado en `packageManager` (usar vía Corepack: `corepack enable` o `corepack pnpm ...`).
- TypeScript `~5.9`: typescript-eslint 8 todavía no soporta TS ≥ 6.1 y Nest 11 / ts-jest van más probados con 5.x.
- ESLint 10 (la 9 ya está fuera de soporte); config flat con `defineConfig`. Turbo necesita `pnpm` en el PATH: correr `corepack enable pnpm` una vez por máquina.
- `packages/config` exporta: `@efe/config/tsconfig/{base,node,react}.json`, `@efe/config/eslint`, `@efe/config/eslint/react` y `@efe/config/tailwind` (preset vacío, se completa en 1.6).
- `tsconfig/node.json` usa `NodeNext`; la API (1.3) va a necesitar su propio override (CommonJS + decoradores para Nest).
- Prettier no formatea `*.md` (los docs se escriben a mano).
- Se trabaja directo en `main` (sin ramas por paso ni PRs), por pedido de Elías.

### 1.2 `packages/shared`

- Build con tsup en **ESM + CJS** (el plan decía solo ESM): la API Nest compila a CommonJS y Jest no carga ESM sin configuración extra. Subpaths: `@efe/shared`, `/dinero`, `/fechas`, `/features`, `/schemas`.
- **Sin `date-fns`**: las fechas se manejan como strings con aritmética de enteros y `Date.UTC`, que no depende de la zona del proceso. Una dependencia menos. Si más adelante hace falta algo complejo, se evalúa.
- Extras en `fechas`: `esFechaValida`, `esPeriodoValido`, `diasEnPeriodo`, `sumarDias`, `compararFechas` y `hoy(zona = 'America/Argentina/Buenos_Aires')` (para jobs y para "no generar movimientos futuros" en 2.3). Años válidos desde 1900.
- `formatearMoneda` es manual (no usa `Intl`) para dar el mismo resultado en Node y en cualquier navegador. Usa espacio no separable (U+00A0) entre símbolo y número, igual que Intl es-AR. Opciones: `decimales: 0 | 2`, `signo`.
- `dividirEnCuotas` exige un total string no negativo con hasta 2 decimales; redondeo general half up.
- `MontoSchema`: positivo (> 0), hasta 16 dígitos enteros y 2 decimales (entra en `Decimal(18, 2)`). Rechaza números: los montos viajan como string.
- zod 4 (compatible con `nestjs-zod` 5).
- Tests en Vitest con `TZ=America/Sao_Paulo` para detectar dependencias de la zona horaria.
- `pnpm-workspace.yaml` permite el script de instalación de `esbuild` (pnpm 10 los bloquea por defecto). Prisma se va a sumar en 1.3.

### 0.3 Neon

- Como en Vialto: producción y desarrollo en **proyectos separados** (la cuota de cómputo es por proyecto). Detalle en `ARCHITECTURE.md` §10.
  - `efe-plataforma` (`plain-shadow-50025502`): solo rama `production`, compute limitado a 2 CU. Sus connection strings son para Render (paso 8.2); no están en ningún archivo del repo ni de la máquina.
  - `efe-plataforma-desarrollo` (`rapid-recipe-19586937`): rama `develop` (en `apps/api/.env`) y rama `test` (en `apps/api/.env.test`), máx. 1 CU. Creado vía Neon MCP.
- No se usó `neon init` / `neon deploy`: escriben `neon.ts` y un `.env.local` en la raíz, y la arquitectura define Prisma con `DATABASE_URL`/`DIRECT_URL` en `apps/api/.env`.

### 1.3 Scaffold de la API

- NestJS **11** (ya salió la 12, pero `nestjs-zod` 5 solo soporta hasta 11 y la arquitectura dice 11). Prisma 6.19.
- Dependencias y para qué:
  - `@nestjs/{common,core,platform-express}`: framework. `@nestjs/swagger`: docs en `/api/docs` (solo fuera de producción). `@nestjs/throttler`: rate limit (100/min por IP).
  - `prisma` (en `dependencies`, porque Render corre `prisma migrate deploy` en el pre-deploy) + `@prisma/client`.
  - `nestjs-zod` + `zod`: validación global con los schemas de `@efe/shared`.
  - `nestjs-pino` + `pino` + `pino-http`: logs JSON con redacción de `Authorization`, cookies y `X-Jobs-Secret`. `pino-pretty` (dev) para leerlos en consola.
  - `helmet`: headers de seguridad.
  - Dev: `@nestjs/cli`, `@nestjs/testing`, `jest` + `ts-jest` (default de Nest), `supertest`.
- **Sin `@nestjs/config` ni `dotenv`**: el `.env` se carga con `process.loadEnvFile` (nativo de Node 22) y se valida con zod (`src/config/env.ts`). `ConfigService` propio y tipado. Si falta algo, la API no arranca y lista qué falta, sin mostrar valores.
- Firebase y `JOBS_SECRET` son opcionales hasta 1.5 / 2.3, pero **obligatorias si `NODE_ENV=production`**.
- `Decimal` → string con un interceptor global: siempre al menos 2 decimales (`"1234.50"`), pero conserva la precisión de columnas con más decimales (indicadores, `Decimal(18, 6)`).
- Errores: filtro global → `{ error: { code, message, details? } }`. Validación zod → 400 `VALIDACION` con los issues; P2002 → 409 `CONFLICTO`; P2025 → 404 `NO_ENCONTRADO`; 429 `DEMASIADAS_SOLICITUDES`; lo desconocido → 500 `ERROR_INTERNO` sin filtrar el mensaje interno.
- `GET /api/v1/health` responde 503 si la base no responde (Render lo usa como health check). Marcarlo `@Public()` en 1.5.
- `configurarApp()` es compartida entre `main.ts` y los e2e, para que los e2e prueben la misma configuración HTTP que producción.
- `prisma generate` es una tarea de Turbo propia (`prisma:generate`) de la que dependen build, typecheck, test y dev: en Windows, dos `generate` en paralelo chocan con la DLL del motor bloqueada.
- e2e (`pnpm --filter @efe/api test:e2e`) contra la rama `test` de Neon vía `.env.test`. `docker-compose.yml` queda como alternativa (Postgres 18, puerto 5433).
- Tsconfig de la API: `NodeNext` (CommonJS + respeta `exports` de `@efe/shared`), decoradores, `isolatedModules: false`. ESLint de la API desactiva `consistent-type-imports`: un `import type` de una clase inyectada rompe la DI de Nest.
- Ojo en esta máquina: la extensión **Console Ninja** de VS Code modifica `@nestjs/core` en `node_modules` y hace que Jest avise "A worker process has failed to exit gracefully". No es del código (no pasa en CI ni con una instalación limpia).

### 1.4 Schema Prisma + seed

- Schema de §5.2 copiado tal cual: `prisma validate` sin errores, no hizo falta corregir nada. Migración `20261126150730_init` aplicada en `develop` (y en `test` por el global setup de los e2e): 17 tablas + `_prisma_migrations`.
- Para revisar en 5.1: `indicadores` tiene `@@unique([codigo, fecha])` y además `@@index([codigo, fecha(sort: Desc)])`. El índice único ya sirve para leer en orden descendente, así que el segundo sobra (más costo de escritura). Se puede sacar con una migración cuando se implemente el módulo.
- Plantilla de categorías en `apps/api/src/modules/categorias/plantilla.ts` (13 de gasto, 5 de ingreso). Paleta: azul marino y dorado de EFE + colores categóricos; dentro de cada tipo no se repite color. `categoriasDefaultPara(usuarioId)` la reusa el guard de 1.5.
- Seed (`pnpm --filter @efe/api prisma db seed`): corre con Node 22 directo (type stripping), sin `tsx`/`ts-node`. Admins por `SEED_ADMIN_FIREBASE_UID` y `SEED_ADMIN_EMAIL` (coma separada, emparejados por posición). Idempotente: si el usuario existe lo actualiza a ADMIN; si no, lo crea con sus categorías default (igual que un registro normal). Corrido dos veces en `develop`: 1 usuario, 18 categorías.
- Admin cargado en `develop`: Elías (UID y email en `apps/api/.env`, no en el repo). Falta el de Flor.
- Prisma avisa que `package.json#prisma` (donde está el comando del seed) se depreca en Prisma 7. Se queda así hasta migrar a Prisma 7 (ARCHITECTURE §2).
- e2e: `test/global-setup.ts` corre `prisma migrate deploy` contra la base de tests antes de empezar. `.env.test` ahora **pisa** las variables del entorno (antes `loadEnvFile` no lo hacía, y un `DATABASE_URL` exportado en la shell podía mandar los e2e a otra base).

### 1.5 Autenticación, roles y features

- `firebase-admin` 14 (verificación de ID tokens, ARCHITECTURE §4). Depende de `jose` (solo ESM): Node 22 lo carga, Jest no. Por eso `VerificadorFirebase` vive en su propio archivo y se carga con `import()` dinámico solo fuera de tests.
- Guards globales en orden: throttler → `FirebaseAuthGuard` → `RolesGuard` → `FeatureGuard`. Todo es privado salvo `@Public()` (por ahora solo `/health`).
- Códigos de error: `NO_AUTENTICADO` (sin token), `TOKEN_INVALIDO` (token malo o vencido), `TOKEN_SIN_EMAIL` (usuario nuevo sin email en Firebase), `CUENTA_ELIMINADA` (403), `PROHIBIDO` (rol), `FEATURE_NO_INCLUIDA` (403, con `details.feature`).
- Usuario nuevo: se crea en una transacción con sus 18 categorías default. Si dos requests del mismo usuario nuevo llegan juntos, el segundo choca con el unique de `firebaseUid` (P2002) y lee el que creó el primero.
- `ultimoAccesoEn` se actualiza como máximo una vez por hora. Decisión agregada: si el email del token cambió en Firebase, se sincroniza en `Usuario.email`.
- Tokens de prueba `test:<uid>:<email>`: solo con `NODE_ENV=test`. `main.ts` se niega a arrancar con `NODE_ENV=test`, así que un servidor real nunca los acepta (verificado: el server real responde 401 a un token de prueba).
- Firebase ahora es obligatorio en el entorno salvo en tests.
- `GET /me` → usuario + `features` del plan. `PATCH /me` → `nombre`, `monedaPrincipal`, `onboardingCompletado` (`ActualizarMeSchema` en `@efe/shared/schemas`, estricto: rechaza `rol`, `plan` o cualquier otro campo). `MeSchema` también en shared para el front.
- Verificado con un ID token real: custom token del UID de Elías con la service account, canjeado en la REST API de Firebase (`signInWithCustomToken`) y usado contra la API compilada (conectada a `develop`).
- Tests: unit del guard, la sesión y los guards de permisos (11); e2e de auth y `/me` (9), con un controller de prueba definido solo en el test para `@Roles` y `@RequiresFeature`. Los usuarios de los e2e usan UIDs únicos por corrida y se borran al final.
- Admins en `develop`: Elías y Flor (seed).

### 1.6 Scaffold de la web

- Stack: Vite 8, React 18.3 (lo que pide la arquitectura), React Router 7 (`react-router-dom`), TanStack Query 5, Firebase 13, Tailwind 3.4 + shadcn/ui (componentes escritos a mano en `src/components/ui`: button, input, label, card, sonner), react-hook-form + zod 4, `vite-plugin-pwa` 2. Tests con Vitest + Testing Library + jsdom.
- Dependencias nuevas y para qué: `firebase` (auth cliente), `@tanstack/react-query` (estado del servidor), `react-router-dom` (rutas), `react-hook-form` + `@hookform/resolvers` (formularios con los schemas zod), `@radix-ui/react-slot`/`react-label` + `class-variance-authority` + `clsx` + `tailwind-merge` (base de shadcn/ui), `lucide-react` (íconos, como el admin), `sonner` (toasts), `tailwindcss-animate` (animaciones de shadcn, en el preset).
- **Preset de Tailwind** (`packages/config/tailwind`): además de colores, fuentes y radius, define las variables CSS de los tokens (claro y `.dark`), `.brand-bar` y `.eyebrow` con un plugin. Así web y admin comparten los valores y cada app pone solo su `--radius` (web: `0.625rem`; admin seguirá con 2px). En 1.7 el admin tiene que sacar esas variables de su `index.css` y usar el preset.
- **Firebase**: por ahora usa la Web app del admin (`.env.local`, no versionado). Pendiente del paso 0.4: registrar "EFE Web" y cambiar `VITE_FIREBASE_APP_ID`.
- Login con Google: popup en desktop, redirect en móvil (como pide el plan). Ojo: el redirect necesita que el `authDomain` sea del mismo sitio que la app en navegadores que bloquean cookies de terceros (Safari, Chrome nuevo). En producción hay que resolverlo con el dominio de auth propio (pendiente cosmético de ARCHITECTURE §2) o pasando a popup también en móvil.
- Al registrarse se manda el email de verificación de Firebase (no bloquea el uso).
- `apiClient` (`src/lib/api-client.ts`): agrega el ID token, convierte `{ error: { code, message } }` en `ApiError`, reintenta una vez con el token refrescado si la API responde 401, y da `SIN_CONEXION` si no hay red. Tests unitarios.
- QueryClient: `staleTime` 30 s, sin reintentos en 4xx, mutaciones sin reintentos. El cache se vacía en el logout y cuando cambia el usuario de Firebase.
- Rutas: públicas `/login`, `/registro`, `/recuperar` (si hay sesión, redirigen a la app); privadas bajo `RequiereSesion`, que carga `/me` (crea el usuario la primera vez) y manda a `/onboarding` si no está completo. Cuenta eliminada → pantalla propia (la restauración llega en 7.1). Error de API → pantalla con Reintentar y Cerrar sesión.
- `/onboarding` es provisorio: un botón "Empezar" marca `onboardingCompletado` para poder entrar. El onboarding real es el paso 2.5.
- Layout: móvil con barra superior azul (logo blanco + barra dorada) y navegación inferior fija (Inicio, Movimientos, Tarjetas, Objetivos, Más), con safe areas de iOS; desktop con sidebar azul y el ítem activo marcado en dorado, como el admin. "Más" tiene la cuenta, el plan y Cerrar sesión.
- PWA: manifest "EFE Capital" con los colores de marca, íconos generados desde `logo-mark.png` (192, 512, maskable con margen, apple-touch, favicon) sin dependencias extra, service worker `autoUpdate` que precachea solo el shell (nunca respuestas de la API). Firebase y React van en chunks propios.
- Para instalar la PWA en el celular hace falta HTTPS (o localhost): con `vite --host` por IP de la red el navegador no ofrece instalar. Probarlo con un túnel HTTPS o después del deploy (8.3).
- Falta probar a mano: registro con email y con Google en el navegador (necesita Email/contraseña y Google habilitados en Firebase Auth, paso 0.4).

### 1.7 Mover el admin al monorepo

- Copiado de `efecapital-portal-admin` a `apps/admin` sin `.git`, `node_modules`, `dist`, `.firebase`, `bun.lockb`, `package-lock.json` ni `.env` (sí `.env.example`). Paquete `@efe/admin`, puerto 5174, sin `lovable-tagger`.
- Versiones unificadas con la web: React Router 7, Firebase 13, TanStack Query 5, lucide-react 1.x, sonner 2, Vite 8 + `@vitejs/plugin-react` (en vez de `plugin-react-swc`), TypeScript 5.9, ESLint 10. Compila sin errores de tipos.
- Usa `@efe/config`: tsconfig de React, ESLint de React y el preset de Tailwind. Los tokens salieron de su `index.css` (quedan en el preset); el admin conserva `--radius: 0.125rem` y en su `tailwind.config.ts` resuelve `xl`/`2xl`/`3xl` a ese radius, así la UI queda igual.
- Concesiones al código heredado (Lovable): TypeScript **sin modo estricto** (overrides en su `tsconfig.json`) y las reglas nuevas de `react-hooks` 7 (React Compiler: `set-state-in-effect`, `immutability`, `static-components`, `purity`) en *warning* (20 avisos, sobre todo `ClientForm` y `Billing`). Se corrigen al reescribir esas pantallas contra la API en la Fase 11.
- **No se borró nada** (decisión de Elías): Mensajes, Informes, notificaciones push, `mockData.ts`, componentes de shadcn sin uso y archivos de Lovable (`README.md`, `App.css`, `placeholder.svg`) quedan como estaban. Mensajes e Informes siguen ocultos detrás del switch "En desarrollo". ARCHITECTURE §3.3 actualizado.
- `firebase.json` y `.firebaserc` quedaron en `apps/admin`, pero el deploy sigue saliendo del repo viejo hasta la Fase 8 (ahí va un `firebase.json` multi-sitio en la raíz).
- `apps/admin/CLAUDE.md`: comandos del monorepo, sección "Migración en curso", rutas a Faktia (`../../../../FAKTIA`) y a los logos (`../../../Imagenes`) actualizadas, tokens en el preset.
- Para correrlo hace falta `apps/admin/.env` con `VITE_FAKTIA_API_URL` y `VITE_FAKTIA_APP_URL` (copiarlo del repo viejo). Falta la prueba manual de login, clientes, facturas y facturación mensual contra Firestore y Faktia.
- Arreglos de pasos anteriores: la web pasó a `tailwind-merge` 2.x (la 3 es para Tailwind 4) y el test del guard de la API dejó de depender de la hora.

### 2.1 Cuentas y categorías (API)

- Schemas en `@efe/shared/schemas` (`cuentas.ts`, `categorias.ts`) y nuevos en `base.ts`: `ImporteSchema` (con signo, para saldos iniciales), `ColorSchema` (`#RRGGBB`, se guarda en mayúsculas), `BooleanoQuerySchema` (`z.stringbool()`, para `?incluirArchivadas=true`), `IdSchema`. Todos estrictos: rechazan campos desconocidos (incluido `usuarioId`).
- Cuentas: `GET /cuentas?incluirArchivadas`, `POST`, `PATCH /:id`, `DELETE /:id`. Con `@RequiresFeature('finanzas')`.
  - `saldoActual` se calcula con un `$queryRaw` (subconsultas agrupadas por cuenta) y nunca trae filas: saldo inicial + ingresos − gastos + transferencias entrantes (`montoDestino`) − salientes (`montoOrigen`) − pagos de resumen. Las cuotas no afectan saldos.
  - Para revisar: el saldo incluye movimientos con fecha futura si el usuario los carga. Si se prefiere "saldo a hoy", es un filtro `fecha <= hoy` en la consulta.
  - `DELETE` con movimientos, transferencias (origen o destino), recurrencias o pagos → 409 `CUENTA_CON_MOVIMIENTOS`. Cambiar la moneda con operaciones → 409 `CUENTA_MONEDA_BLOQUEADA` (mandar la misma moneda no cuenta como cambio).
  - Orden nuevo = máximo + 1. Archivar es `PATCH { archivada: true }`.
- Categorías: `GET /categorias?tipo&incluirArchivadas`, `POST`, `PATCH /:id`, `DELETE /:id`, `PUT /categorias/orden`.
  - Nombre único por usuario y tipo **sin distinguir mayúsculas** ("Café" = "café"), con chequeo previo y el unique de la base como respaldo ante carreras → 409 `CATEGORIA_DUPLICADA`.
  - El tipo no se puede cambiar (rompería movimientos ya cargados).
  - `DELETE` en uso (movimientos, recurrencias o compras) → 409 `CATEGORIA_EN_USO`.
  - `PUT /orden`: si alguna categoría no es del usuario → 404 y no se toca nada.
- Recurso de otro usuario o inexistente → 404 `NO_ENCONTRADO` (helpers `noEncontrado` / `conflicto` en `common/errors/errores.ts`).
- Agregado `GET /categorias?incluirArchivadas` (el plan solo pedía `?tipo`) para que la pantalla de gestión pueda mostrar y desarchivar.
- e2e: `test/helpers.ts` (levantar la app, crear usuarios de prueba, borrarlos). Cuentas (7 tests) y categorías (8 tests): CRUD, validaciones, aislamiento entre dos usuarios, saldo con todos los tipos de operación (insertados con Prisma: movimientos, transferencias ARS→USD, pago de resumen y una compra en cuotas que no debe contar).

### 2.2 Movimientos y transferencias (API)

- Movimientos: `GET /movimientos` (filtros `desde`, `hasta`, `tipo`, `cuentaId`, `categoriaId`, `q` en la descripción sin distinguir mayúsculas; paginación por cursor), `POST`, `PATCH /:id`, `DELETE /:id`. Cada item trae `cuenta` y `categoria` resumidas.
  - La moneda no se manda: es la de la cuenta.
  - Categoría de otro tipo → 422 `CATEGORIA_TIPO_INVALIDO`. Agregado: categoría archivada → 422 `CATEGORIA_ARCHIVADA`; cuenta archivada → 422 `CUENTA_ARCHIVADA` (solo al crear o al mover a otra cuenta: editar un movimiento viejo de una cuenta archivada sí se puede).
  - `PATCH` no deja cambiar el tipo. Cambiar a una cuenta de otra moneda → 422 `CUENTA_MONEDA_DISTINTA`.
  - **Editar un movimiento generado por una recurrencia lo desvincula** (`recurrenciaId` y `periodoRecurrencia` a null), así el job de 2.3 no lo regenera ni pisa la edición.
- Transferencias: `GET /transferencias` (filtros `desde`, `hasta`, `cuentaId` como origen o destino; paginado), `POST`, `PATCH /:id`, `DELETE /:id`.
  - Misma moneda: sin `montoDestino` llega lo mismo que sale; si viene distinto → 422 `MONTO_DESTINO_INVALIDO`. Monedas distintas: `montoDestino` obligatorio → 422 `MONTO_DESTINO_REQUERIDO`.
  - La respuesta trae `cotizacion` implícita (pesos por dólar, en cualquier sentido) calculada con `cotizacionImplicita` de `@efe/shared/dinero` (con tests). null si las monedas son iguales.
  - `PATCH` revalida el resultado completo: si sigue siendo entre monedas distintas y no se manda `montoDestino`, conserva el anterior; si pasa a misma moneda, el destino vuelve a igualar al origen. Origen = destino → 422 `CUENTAS_IGUALES` (al crear es 400 de validación).
- Paginación por cursor (`common/pagination/cursor.ts`): keyset sobre `fecha desc, creadoEn desc, id desc`. El cursor guarda esos tres valores (base64url), así sigue funcionando aunque se borre el último item de la página. Cursor inválido → 400 `CURSOR_INVALIDO`. Respuesta `{ items, nextCursor }` (`paginaSchema` en shared).
- `common/fechas.ts`: conversión `YYYY-MM-DD` ↔ `@db.Date` en UTC.
- `exigirCuentaActiva` vive en el módulo de cuentas y lo usan movimientos y transferencias.
- e2e: movimientos (11 tests: 120 movimientos recorridos en páginas de 50/50/20 sin repetir ni saltear y en orden, cursor con item borrado, cada filtro y combinados, validaciones, recurrencia desvinculada, aislamiento) y transferencias (6 tests: ARS→USD con cotización y saldos, reglas de monto de destino, PATCH con cambio de moneda, aislamiento, paginación y filtro por cuenta).
- Arreglo de infraestructura: ESLint ignora los temporales que crean tsup/vite al cargar su config (`*.bundled_*.mjs`); con lint y build en paralelo hacían fallar el lint de forma intermitente.

### 2.3 Recurrencias + job

- Cálculo en `@efe/shared/recurrencias` (subpath nuevo): `ocurrenciasRecurrencia(regla, limite, despuesDePeriodo)` y `proximaOcurrencia(regla, desdeFecha, despuesDePeriodo)`, con `fechaConDia` para el clamp (31 → último día). 16 tests: meses cortos, bisiestos, desde a mitad de mes, hasta, cruce de año, anual (incluido 29/2) y último generado.
- **Cambio de schema**: `Recurrencia.ultimoPeriodoGenerado String?` (migración `recurrencia_ultimo_periodo`, aplicada en `develop` y `test`). Motivo: deducir "lo último generado" de los movimientos falla si el usuario borra uno o lo edita (se desvincula, regla de 2.2): el job lo volvería a crear o lo duplicaría. La columna solo avanza. ARCHITECTURE §5.1 y §5.2 actualizados.
- CRUD `/recurrencias` (`?incluirInactivas`), con las mismas validaciones que movimientos (cuenta activa y propia, categoría del mismo tipo y no archivada, moneda de la cuenta). La respuesta trae `proximaFecha`.
  - Al crear se genera en el momento lo que corresponde hasta hoy.
  - `PATCH` valida la regla resultante (anual con mes, `hasta >= desde`) → 422 `RECURRENCIA_INVALIDA`; volver a mensual limpia el mes. Los cambios rigen hacia adelante.
  - **Reactivar no recupera los meses en que estuvo inactiva**: lo que habría tocado hasta ayer se da por procesado. Decisión para no cargar de golpe meses atrasados; revisar con Flor si se prefiere lo contrario.
  - Borrar la recurrencia deja los movimientos generados (`recurrenciaId` → null).
- Job: `POST /internal/jobs/:job` (`@Public`, sin throttle), protegido por `X-Jobs-Secret` comparado en tiempo constante (sha256 + `timingSafeEqual`). Sin `JOBS_SECRET` configurado rechaza todo. Job desconocido → 404 `JOB_DESCONOCIDO`. Job `recurrencias`: `materializarTodas(hoy)` (hoy en Argentina), una transacción por recurrencia, `createMany` con `skipDuplicates`; si una falla se loguea y sigue. Respuesta `{ job, duracionMs, recurrencias, generados, errores }`; loguea inicio, fin y duración.
- La regla "categoría válida para el tipo" pasó al módulo de categorías (`exigirCategoriaValida`), la usan movimientos y recurrencias.
- `apps/api/.env` local tiene un `JOBS_SECRET` aleatorio para probar el job (`curl -X POST -H "X-Jobs-Secret: ..." localhost:3000/api/v1/internal/jobs/recurrencias`).
- Tests: unit del guard del secreto (3) y e2e (10): generación al crear sin fechas futuras, validaciones, 401 sin secreto o con token de usuario, idempotencia (job dos veces), borrar/editar un generado no lo recrea, desactivar y reactivar sin recuperar atrasados, anual, borrar la recurrencia conserva los movimientos, PATCH, aislamiento.
- El cron que llama al job es el paso 8.3 (`jobs.yml`).

### 2.4 Resumen mensual y evolución (API)

- `GET /resumen/mensual?periodo=YYYY-MM` (sin período: mes actual en Argentina) → `{ periodo, monedas: [...] }`, una entrada por moneda con datos en el mes (ARS primero), sin mezclar monedas. Cada una: `ingresos`, `gastos` (= `gastosMovimientos` + `gastosTarjeta`), `saldo`, `porcentajeGastado` (null sin ingresos), `porCategoria` (solo gastos, de mayor a menor; las cuotas suman a la categoría de su compra; "Sin categoría" con `categoriaId`, `color` e `icono` en null) y `comparacionMesAnterior` (`ingresosAnterior`, `gastosAnterior`, `variacionIngresos`, `variacionGastos`; variación null si el anterior fue cero). El plan pedía `comparacionMesAnterior: { ingresos, gastos }`: se agregaron los valores absolutos del mes anterior para que el dashboard pueda mostrarlos.
- `GET /resumen/evolucion?meses=12&hasta=YYYY-MM` (1 a 36 meses, default 12 hasta el mes actual) → por moneda, todos los meses del rango (en cero si no hubo datos) con `ingresos`, `gastos`, `gastosMovimientos`, `gastosTarjeta`, `saldo`.
- Criterio caja (ARCHITECTURE §5.1, **sigue pendiente de validar con Flor**, decisión #1 de §11): gastos del mes = movimientos GASTO con fecha en el mes + cuotas con `periodoResumen` = mes. Transferencias y pagos de resumen no cuentan.
- Agregados en SQL: `groupBy` de Prisma (movimientos por moneda × tipo y moneda × categoría, cuotas por moneda) y `$queryRaw` con `GROUP BY` (cuotas × categoría de la compra, serie de evolución por mes). En memoria solo se combinan grupos ya sumados.
- **Índices**: no hizo falta agregar ninguno. Las consultas filtran por `usuarioId` + rango de `fecha` (índice `movimientos(usuarioId, fecha)`), por `usuarioId` + `categoriaId` + `fecha` (`movimientos(usuarioId, categoriaId, fecha)`) y por `usuarioId` + `periodoResumen` (`cuotas(usuarioId, periodoResumen)`); el join de cuotas con compras va por la PK de `compras_tarjeta`.
- `porcentaje(parte, total)` y `variacionPorcentual(actual, anterior)` en `@efe/shared/dinero`, con tests.
- e2e (7 tests) con un set armado a mano y resultados exactos: dos monedas, cuotas del período y de otros períodos, movimientos en los bordes del mes (30/11, 31/10, 01/12), una transferencia y un pago de resumen que no deben contar, datos de otro usuario, mes sin datos, evolución con meses en cero.

### 2.5 Web: onboarding, cuentas y categorías

- **Sin wireframes (paso 0.6 sin hacer)**. Guía de Elías: basarse en la app `gastos` pero mucho más simple, **apta para todo público, muy intuitiva, lo más limpia posible y sin tantas opciones**, con los colores del admin de EFE (tokens del preset, azul marino + dorado). Aplicado así:
  - Acción principal grande y a mano del pulgar; lo secundario (archivar, eliminar, ordenar) escondido en el panel de edición o detrás de un botón.
  - Lenguaje cotidiano ("¿Dónde tenés tu plata?", "¿Cuánta plata tenías al empezar?"), sin jerga.
  - Defaults en vez de preguntas: tipo Efectivo, moneda principal, si no elige cuentas se crea "Efectivo".
  - Crear y editar en un **panel** que en el celular es una hoja desde abajo y en desktop un diálogo (Radix Dialog).
  - Las cuentas no tienen selector de color (el ícono del tipo alcanza); las categorías sí (paleta cerrada).
- **Onboarding** (`/onboarding`), 3 pasos con barra de progreso dorada: (1) nombre + moneda principal con dos botones grandes; (2) "¿Dónde tenés tu plata?" con opciones tocables (Efectivo, Banco, Mercado Pago y la otra moneda) — "Saltear" crea Efectivo; si ya tiene cuentas (recargó a mitad), no crea nada; (3) listo → `onboardingCompletado`.
- **Cuentas** (`/mas/cuentas`): totales por moneda arriba (tarjeta azul), lista con ícono del tipo, nombre, tipo · moneda y saldo actual (rojo si es negativo). Tocar abre el panel de edición (nombre, tipo con íconos, moneda, saldo inicial con `MoneyInput` que admite negativos). Archivar/restaurar/eliminar al pie del panel con confirmación; si la API responde `CUENTA_CON_MOVIMIENTOS`, se ofrece archivar. Archivadas colapsadas al final.
- **Categorías** (`/mas/categorias`): pestañas Gastos/Ingresos, grilla con emoji sobre círculo de su color, mosaico "Nueva". Modo **Ordenar** con flechas subir/bajar y "Listo" (`PUT /categorias/orden`) — **sin dnd-kit** (una dependencia menos, y las flechas funcionan igual en móvil y desktop). Panel con vista previa, nombre, emoji y color; `CATEGORIA_EN_USO` ofrece archivar; `CATEGORIA_DUPLICADA` muestra el error en el formulario.
- **"Más"**: lista de accesos (Cuentas, Categorías) con descripción corta + tu cuenta + Cerrar sesión. `Pagina` admite flecha de volver y acción a la derecha.
- Componentes compartidos: `MoneyInput` (teclado numérico, formato es-AR mientras se escribe, coma decimal y punto final tomado como coma, devuelve el decimal para la API; lógica en `lib/montos.ts` con tests), `CurrencyAmount`, `ColorPicker` (paleta), `EmojiPicker` (54 emojis frecuentes, sin librería), `Panel`, `Confirmacion`, estados `Cargando`/`ErrorCarga`/`Vacio`.
- `PALETA_CATEGORIAS` pasó a `@efe/shared/categorias` (subpath nuevo): la usan la plantilla de la API y el selector de color de la web. El seed sigue andando (importa `@efe/shared` ya compilado).
- Dependencias nuevas (web): `@radix-ui/react-dialog` (panel) y `@radix-ui/react-alert-dialog` (confirmaciones): las de shadcn, accesibles (foco, Escape, lector de pantalla).
- TanStack Query: `['cuentas']` y `['categorias']` traen todo (incluidas archivadas) y la pantalla separa; cada mutación invalida su clave.
- Tests nuevos: `lib/montos` (7) y `MoneyInput` (3). Total web: 27.
- Falta probar a mano en el navegador y en el celular (no hay herramienta de navegador en esta sesión).

### 2.6 Web: movimientos y carga rápida

- **Carga rápida**: botón flotante "+" en toda la zona privada (arriba de la barra inferior en móvil, abajo a la derecha en desktop). Abre un único panel (`CargaRapidaProvider` + `useCargaRapida()`, cualquier pantalla puede abrirlo) con: Gasto/Ingreso, `MoneyInput` grande y enfocado, categorías como grilla de emojis en el orden del usuario (Categorías → Ordenar = "las más usadas primero"), cuenta (la última usada, recordada en `localStorage` con `efe:ultimaCuenta`; el selector solo aparece si hay más de una cuenta), fecha con atajos Hoy / Ayer / Otro día, nota opcional y "Se repite todos los meses". **Guardar** queda fijo al pie del panel (`PieFijo`): tocar "+", escribir el monto y Guardar (la categoría es opcional).
  - **Alta optimista**: el movimiento aparece en las listas cacheadas que coinciden con sus filtros apenas se toca Guardar (atenuado hasta que responde la API) y el panel se cierra; si la API falla, se saca y se avisa con un toast. Después se invalidan movimientos, transferencias, cuentas, resumen y recurrencias.
  - "Se repite todos los meses" (gasto o ingreso; el plan lo pedía para ingresos, se habilitó para los dos porque alquiler y servicios son el caso típico) crea una **recurrencia** mensual con el día de la fecha elegida; la API genera en el momento el movimiento de este mes. Descripción por defecto: la nota, o el nombre de la categoría.
  - Opciones secundarias del mismo botón: **"Pasar plata entre tus cuentas"** (link al pie del panel, cambia el panel a transferencia). "Con tarjeta" se suma en la Fase 3.
- **Transferencias**: origen y destino como chips; si las monedas difieren se pide cuánto llegó y se muestra "Te quedó un dólar a $ X" (`cotizacionImplicita` de shared). También desde Cuentas ("Pasar plata entre cuentas", si hay 2 o más).
- **Movimientos** (`/movimientos`): navegador de mes (`components/MesNavigator`), lista agrupada por día ("Hoy", "Ayer", "Lunes 23 de noviembre") con el neto del día por moneda (las transferencias no cuentan), scroll infinito con el cursor de la API (IntersectionObserver + botón "Ver más" de respaldo). Tocar un item abre el mismo panel en modo edición, con Eliminar al pie.
  - **Filtros en un panel** (botón "Filtrar" con contador): búsqueda en notas, Todo / Gastos / Ingresos / Entre cuentas, cuenta y categoría. Los filtros activos se ven como chips que se quitan con un toque. **Los filtros y el mes viven en la URL** (`?mes=2026-11&categoria=…`): el dashboard (2.7) puede linkear a la lista filtrada (`linkMovimientos`).
  - Transferencias en la lista: se piden todas las del mes (son pocas; se recorren las páginas de a 100) y se mezclan por fecha con los movimientos. Con scroll infinito, las transferencias más viejas que el último movimiento cargado se muestran recién cuando llega esa página (`agruparPorDia`, con tests). Se ocultan si se filtra por categoría o texto.
  - Editar un movimiento generado por una recurrencia muestra el aviso de que los meses siguientes se siguen cargando (la API lo desvincula, regla de 2.2).
- **Recurrentes** (Más → Recurrentes, `/mas/recurrentes`): agrupados en Gastos fijos / Ingresos fijos / Pausados, con "Cada mes, el día 10" y la próxima fecha. Panel de alta/edición (nombre, monto, cada mes o una vez por año, día y mes, categoría, cuenta), **Pausar/Reanudar** y Eliminar al pie. Las altas desde acá arrancan hoy (`desde` = hoy). Reactivar no recupera meses atrasados (decisión abierta de 2.3, sin cambios).
- Helpers nuevos: `lib/fechas-ui.ts` (nombres de mes y día en español, sin `Intl`, con tests) y `lib/preferencias.ts` (localStorage con try/catch: en modo privado se usan los defaults).
- Sin dependencias nuevas.
- Tests nuevos (web): `fechas-ui` (4), `agruparPorDia` (3), formulario de carga rápida (5: defaults y última cuenta, validación, cambio de tipo, alta que crea recurrencia). Total web: 39.
- Revisado en Chromium a 360 px con una API simulada (arnés local, no versionado): lista, carga, transferencia entre monedas, filtros, edición, recurrentes y el alta optimista. Falta probar a mano contra la API real y en el celular.

### 2.7 Web: dashboard

- Hecho con la skill de dataviz (forma primero, color al final y validado con su script).
- **Inicio** (`/`), de arriba hacia abajo, legible en 360 px:
  1. Navegador de mes y, solo si el mes tiene datos en las dos monedas, Pesos / Dólares (**sin convertir**, decisión #2 de §11 sigue abierta). La moneda elegida se deriva: la elegida si tiene datos, si no la principal, si no la primera.
  2. **Tarjeta principal** (azul): "Te queda este mes" como cifra protagonista (saldo del mes, sin centavos), "Entró" y "Gastaste" (con "$ X con tarjeta" si hay cuotas) y un medidor "Gastaste el 82 % de lo que entró" (dorado hasta 80 %, `warning` de 80 a 100 %, `destructive` + ícono de alerta arriba de 100 %). **Distinto al plan**: las 4 tarjetas que pedía (ingresos, gastos, saldo, % gastado) quedaron en una sola tarjeta con jerarquía, por la guía de "pocas tarjetas, claras".
  3. **¿En qué se fue la plata?**: barras horizontales ordenadas (en vez de donut: las barras se comparan mejor, anti-patrón de la skill), cada una con el color de su categoría, monto y %; las 5 primeras + "Otras N" (`resumirCategorias`, con tests). Tocar una fila abre Movimientos filtrado por ese mes y categoría (con `linkMovimientos` de 2.6).
  4. **Comparado con el mes anterior**: "Subió 13 %" / "Bajó…" con flecha + color semántico (gastos que suben = `destructive`, ingresos que suben = `success`) y el valor del mes anterior.
  5. **Últimos 12 meses**: barras agrupadas Entró vs Gastaste, un solo eje, ticks compactos ("$ 1,1 M", "$ 350 mil"), tooltip con los montos exactos, leyenda siempre visible, "Ver los números" (tabla) para lectores de pantalla y para quien no quiera el gráfico. Tocar un mes del gráfico lo elige arriba. Termina siempre en el mes actual.
  6. Accesos "Tarjetas" y "Objetivos" con "Muy pronto" (placeholders hasta las fases 3 y 4).
- **Tokens nuevos en el preset**: `--chart-ingresos` (azul) y `--chart-gastos` (dorado), clases `bg-chart-ingresos`/`bg-chart-gastos`. El azul marino de `--primary` no sirve como serie (muy oscuro, casi gris para el validador): se usaron el azul y el dorado de EFE con más brillo, validados con `validate_palette.js` en claro (sobre blanco) y oscuro (sobre la tarjeta oscura): bandas de luminosidad, croma, separación con daltonismo (ΔE ≥ 27) y contraste ≥ 3:1.
- **Recharts 3** (dependencia nueva en la web, permitida por el plan): la librería de gráficos más usada en React, declarativa, con SVG accesible y tooltips; la usaba `gastos`. Se carga **lazy** (chunk propio de ~118 kB gzip) para que no pese en la carga inicial ni en las otras pantallas. Recharts pinta con atributos SVG (no lee `var()`), así que los colores se leen de los tokens con `getComputedStyle`.
- Plata: los montos se pasan a `number` **solo para la geometría** (alto de barras, ancho del medidor); todo lo que se muestra sale del string con `formatearMoneda`/`montoCompacto` (`lib/formato.ts`, con tests).
- Al cambiar de mes, el resumen anterior queda atenuado hasta que llega el nuevo (`keepPreviousData`), sin saltos.
- Tests nuevos (web): `formato` (2), `resumirCategorias` (2). Total web: 43.
- Revisado en Chromium a 360 px con la API simulada (tarjeta, categorías, comparación, gráfico con tooltip). Falta probar con datos reales y en el celular.

### 3.1 Cálculos de tarjeta en `shared`

- **Tests primero**: la tabla de casos se commiteó sola (`test(shared): casos de período de resumen…`) contra un esqueleto que tiraba "No implementado", y después la implementación. Ese primer commit quedó con un error de tipos en el test (un parámetro de menos en un `it.each`), corregido en el commit de la implementación.
- `@efe/shared/tarjetas` (subpath nuevo): `calcularResumen(fechaCompra, tarjeta, overrides)`, `generarCuotas(compra, tarjeta, overrides)`, `resumenDelPeriodo(periodo, tarjeta, overrides)` (fechas de un período, para el detalle del resumen y la API) y `proximoResumen(hoy, tarjeta, overrides)` (el primero que vence hoy o después: "sin período → el próximo a vencer" de 3.2).
- **Distinto al plan en los overrides**: el plan decía "si hay override cuyo fechaCierre cae en ese mes, usarlo". Se aplicó **por período** (un override reemplaza al resumen calculado de su mismo `periodo`), que es la clave única de `CierreTarjeta` en el schema (`tarjetaId + periodo`). Con la regla por mes de cierre, un override que adelanta el cierre de diciembre al 28/11 taparía el cierre normal de noviembre. ARCHITECTURE §5.1 actualizado.
- La cuota *n* va en `periodo de la cuota 1 + (n − 1)`: con días normales cada período tiene exactamente un resumen.
- Caso límite documentado en el código: si cierre y vencimiento están a 1–2 días al final del mes (ej. 28 y 29), el clamp de febrero puede hacer que dos cierres venzan el mismo mes. No pasa con tarjetas reales (el vencimiento es ~10 días después del cierre); `resumenDelPeriodo` tiene un fallback para que siempre devuelva algo.
- Valida días 1..31 enteros, fechas `YYYY-MM-DD` reales y cantidad de cuotas entera ≥ 1 (la de `dividirEnCuotas`).
- Tests (33): mismo día del cierre / día siguiente, cruce de año, vencimiento el mismo mes o el siguiente, vencimiento igual al cierre, cierre 31 en febrero (común y bisiesto) y en meses de 30, overrides que adelantan, atrasan y de otro período, `resumenDelPeriodo`, `proximoResumen` (incluido "vence hoy"), 1/3/18 cuotas con suma exacta, centavos (0,05 en 3), cuotas con override, entradas inválidas. Total shared: 131.

### 3.2 Tarjetas, compras y pagos (API)

- Módulo `tarjetas` con tres controllers (todos con `@RequiresFeature('tarjetas')`): `TarjetasController` (`/tarjetas`), `ComprasController` (`/tarjetas/compras`) y `PagosController` (`/tarjetas/pagos`). Schemas en `@efe/shared/schemas/tarjetas.ts` (con tests).
- **Tarjetas**: `GET` (`?incluirArchivadas`), `POST`, `PATCH /:id`, `DELETE /:id`. Días 1..31, `ultimos4` de exactamente 4 números, color `#RRGGBB`. Cada tarjeta viene con su **`proximoResumen`** (período y fechas del primero que vence hoy o después) y sus `saldos` por moneda (`total`, `pagado`, `pendiente`): lo que necesita el listado de 3.3. `DELETE` con compras o pagos → 409 `TARJETA_CON_COMPRAS` (archivar). Tarjeta archivada → 422 `TARJETA_ARCHIVADA` al cargarle compras (pagar un resumen de una archivada sí se puede).
- **Overrides**: `PUT /tarjetas/:id/cierres/:periodo` `{ fechaCierre, fechaVencimiento }` (el vencimiento tiene que ser posterior al cierre y caer en el mes del período → 422 `CIERRE_INVALIDO`). **Agregado**: `DELETE /tarjetas/:id/cierres/:periodo` para volver a las fechas calculadas (la pantalla de 3.3 permite deshacer una corrección).
- **Recálculo** (`recalcularPeriodos`, en la misma transacción): al guardar/borrar un override se recalculan las cuotas con período ≥ ese período; al cambiar `diaCierre`/`diaVencimiento`, desde **el próximo resumen a pagar con el calendario anterior** (los resúmenes ya vencidos no se tocan). Usa `generarCuotas` de shared y solo actualiza las cuotas que cambian.
- **Compras**: `GET` (paginado por cursor, `?tarjetaId&desde&hasta`), `POST`, `PATCH /:id` (regenera todas las cuotas), `DELETE /:id` (cuotas en cascada). Categoría solo de gastos y no archivada. Moneda ARS o USD por compra (una tarjeta puede tener las dos). Hasta 72 cuotas.
- **`GET /tarjetas/resumen?tarjetaId&periodo`** → **una lista** con un resumen por tarjeta (todas las activas si no se pasa `tarjetaId`; sin `periodo`, el próximo a vencer **de cada tarjeta**, que puede ser distinto entre tarjetas): fechas, `fechasManuales`, cuotas (descripción, n/total, categoría), `saldos` por moneda y pagos.
- **`GET /tarjetas/compromisos?meses=12`** → desde el mes actual, cada período con `totales` por moneda y `porTarjeta`. Suma las cuotas (no descuenta pagos parciales del período en curso: es "lo comprometido", el detalle de lo pagado está en el resumen).
- **Pagos**: `GET` (`?tarjetaId&periodo`), `POST`, `DELETE /:id`. La cuenta tiene que ser propia, activa y de la moneda del pago (422 `CUENTA_MONEDA_DISTINTA`). Verificado en el e2e: el pago descuenta del saldo de la cuenta y `/resumen/mensual` cuenta las cuotas pero no el pago.
- Agregados en SQL: saldos y compromisos con `groupBy` (cuotas por tarjeta × período × moneda, pagos igual). El detalle del resumen sí trae las cuotas (se muestran una por una).
- e2e `tarjetas.e2e-spec.ts` (10 tests): validaciones, compra en 3 cuotas en 3 resúmenes, cambio de cierre que mueve cuotas y vuelve, override que mueve cuotas y al borrarlo vuelven, edición de compra que regenera cuotas, paginación, pagos (moneda, saldo de cuenta, resumen mensual, borrar), próximo a vencer, compromisos, archivar/borrar, **aislamiento** entre dos usuarios. Suite completa contra Postgres 16 local: 71 tests verdes.
- Sin migraciones: los modelos ya estaban en el schema.

### 3.3 Web: tarjetas

- **Tarjetas** (`/tarjetas`): una tarjeta grande por cada una con su color, "A pagar el sábado 5 de diciembre", lo que falta pagar del próximo resumen por moneda ("$ 412.350 + US$ 25") y una barra del ciclo con "Cierra en 6 días" o "Ya cerró: lo que compres ahora va al resumen siguiente. Vence en 9 días". Botón "Comprometido" arriba, "Agregar tarjeta" abajo, archivadas colapsadas.
- **Alta/edición** (panel): nombre, marca (chips), día de cierre y de vencimiento con una explicación corta, últimos 4 opcionales, color (paleta cerrada). Archivar/eliminar al pie; `TARJETA_CON_COMPRAS` ofrece archivar.
- **Compra con tarjeta**: desde el "+" → "Fue con tarjeta de crédito" (opción secundaria, solo en modo Gasto). Tarjeta (la última usada), monto grande con Pesos/Dólares, cuotas en chips 1 pago/3/6/12/18 + "Otra", "Puse el total / Puse cada cuota" (si es por cuota calcula el total con `multiplicar`), **vista previa** "La primera cuota en el resumen que vence el 5 de enero y la última en marzo 2027 ($ 45.000 por mes)" con `generarCuotas`/`resumenDelPeriodo` de shared en el front, categoría, fecha y "¿Qué compraste?" (si queda vacío se usa el nombre de la categoría: la API lo exige). La vista previa **no conoce las fechas corregidas a mano** (la API no las expone en el listado); la API sí las usa al guardar.
- **Detalle del resumen** (`/tarjetas/:id?periodo=`): navegador de período (sin `?periodo`, el próximo a vencer), tarjeta azul con vencimiento, cierre y "Te falta pagar" por moneda (o "Pagado"), "¿El banco cambió las fechas? Corregilas" (panel con las dos fechas → `PUT cierres`, y "Volver a las fechas de siempre" → `DELETE`), botón **Registrar pago** por moneda pendiente (panel: monto = lo que falta, cuenta de esa moneda, fecha), compras del resumen ("Cuota 2 de 12", tocar → editar o eliminar la compra en el mismo panel del "+") y pagos (con eliminar). Para editar desde el resumen se agregó `montoTotal` a cada cuota de `GET /tarjetas/resumen`.
- **Comprometido** (`/tarjetas/comprometido`): barras apiladas por tarjeta de los próximos 12 meses (color de cada tarjeta, leyenda, tooltip con montos exactos, un solo eje), detalle del mes elegido con link al resumen de cada tarjeta y la lista "Mes por mes". Moneda a elegir si hay compras en las dos. Gráfico lazy (reusa el chunk de Recharts).
- **Inicio**: el placeholder de tarjetas pasó a "Próximo resumen" (el que vence primero con saldo pendiente en la moneda elegida) y "Comprometido en los próximos 3 meses". Sin tarjetas, un acceso "¿Usás tarjeta de crédito?".
- Los colores de las tarjetas son del usuario (dato que identifica a cada una), de la misma paleta cerrada que las categorías; no pasan por el validador de dataviz (no son una paleta categórica del sistema), por eso el gráfico siempre tiene leyenda y la lista con los números.
- Tests nuevos (web): vista previa de cuotas (3). Total web: 46.
- Revisado en Chromium a 360 px con la API simulada (listado, resumen con pagos, comprometido, compra con vista previa). Falta probar contra la API real y en el celular.

### 4.1 Objetivos (shared + API + web)

- **`@efe/shared/objetivos`** (subpath nuevo): `calcularAvance` → `acumulado`, `porcentaje` (0 a 100 con tope), `faltante` (≥ 0), `mesesRestantes`, `aporteMensualSugerido`, `ritmoMensual`, `fechaEstimada`, `enCamino`. Más `mesesHasta`, `resumirAportes` e `inicioRitmo`. 10 tests (en camino / atrasado, planeado vs promedio, sin aportes, cumplido, fecha pasada, retiros que dejan el acumulado negativo, centavos).
  - **Distinto al plan en la firma**: el plan pedía `calcularAvance({ ..., aportes, ... })`. Recibe `acumulado` y `aportadoUltimosMeses` ya sumados, así la API los calcula con **agregados en SQL** (regla del repo) en vez de traer todos los aportes. `resumirAportes(aportes, hoy)` arma esos dos valores desde una lista (front/tests).
  - Definiciones que el plan no fijaba (documentadas en ARCHITECTURE §5.1): meses restantes = meses calendario entre el mes actual y el de la fecha objetivo, mínimo 1 si no pasó (0 si pasó; el sugerido es entonces todo lo que falta); ritmo = planeado o lo aportado en el mes actual y los 2 anteriores / 3; fecha estimada = hoy + ⌈faltante / ritmo⌉ meses (mismo día, con clamp); "en camino" sin fecha objetivo = está aportando (ritmo > 0).
- **API** (`@RequiresFeature('objetivos')`): `GET /objetivos` (activos primero, cada uno con `avance`), `GET /objetivos/:id` (agregado: con el historial de aportes), `POST`, `PATCH /:id`, `DELETE /:id`, `POST /:id/aportes` (monto con signo; negativo = retiro; cero → 400), `DELETE /:id/aportes/:aporteId`. `estado: 'CUMPLIDO'` solo con el 100 % → 422 `OBJETIVO_INCOMPLETO` (no es automático). Cambiar la moneda con aportes → 409 `OBJETIVO_MONEDA_BLOQUEADA`. Archivado no recibe aportes → 422 `OBJETIVO_ARCHIVADO`. Avance con dos `groupBy` (total y últimos meses) por objetivo.
- e2e `objetivos.e2e-spec.ts` (6 tests): validaciones, aportes y retiros contra el cálculo de shared, cumplido solo al 100 %, borrar aporte, moneda bloqueada, archivado, **aislamiento**. Suite completa: 77 verdes.
- **Web**:
  - `/objetivos`: tarjeta por objetivo con ícono, "% · $ juntado de $ meta", barra dorada, "Aportá $ X por mes hasta mayo 2027" o "A este ritmo llegás en julio 2027" y estado en palabras con ícono ("En camino", "Atrasado", "Sin aportes recientes", "Cumplido"). Cumplidos y archivados colapsados.
  - Alta: primero "¿Para qué querés ahorrar?" con plantillas (Fondo de emergencia 🛟, Viaje ✈️, Auto 🚗, Vivienda 🏠, Proyecto 🚀, Patrimonio 📈, Otro 🎯), después nombre, monto con Pesos/Dólares, fecha opcional y aporte mensual opcional. **Fondo de emergencia**: explicación + "Gastás en promedio $ X por mes" (promedio de los meses cerrados con gastos de los últimos 6, de `/resumen/evolucion`) y botones "3 meses: $ …" / "6 meses: $ …" que completan el monto.
  - `/objetivos/:id`: tarjeta azul con lo juntado, %, meta y fecha; "¿Cómo venís?" en lenguaje simple (te faltan, cuánto aportar por mes, cuándo llegás a este ritmo); **Aportar** (panel: Pongo plata / Saco plata, monto con el sugerido por defecto, fecha, nota) e historial con eliminar. Editar, marcar cumplido (al 100 %), archivar y eliminar desde el lápiz.
  - Los aportes **no mueven plata de las cuentas** (son seguimiento, como en el schema): se aclara en el panel.
  - Inicio: bloque con hasta 3 objetivos activos (o un acceso "¿Para qué querés ahorrar?").
- Tests nuevos (web): promedio de gastos y fondo sugerido (2). Total web: 48.
- Revisado en Chromium a 360 px con la API simulada. Falta probar contra la API real y en el celular.

### 5.1 Fuentes e ingesta

- **Investigación**: `docs/fuentes-indicadores.md`. Elías confirmó la propuesta tal cual: DolarApi para el oficial, el MEP y el CCL; Series de Tiempo de datos.gob.ar (INDEC) para el IPC, con ArgentinaDatos de respaldo; cada 3 horas.
- **Shared**: `@efe/shared/indicadores` (subpath nuevo) con `CODIGOS_INDICADOR`, `brecha()`, `ipcAcumulado()` (compuesto, no sumado), `valorIndicador()` (hasta 6 decimales) y `FUENTE_MANUAL`. Schemas en `schemas/indicadores.ts`. 4 tests.
- **API** (`modules/indicadores`):
  - Adaptadores: `ProveedorDolarApi`, `ProveedorSeriesTiempo`, `ProveedorInflacionArgentinaDatos` (respaldo del IPC) y `ProveedorHistoricoDolaresArgentinaDatos`, más `ProveedorConRespaldo`. `ClienteHttp`: `fetch` nativo con timeout de 10 s y validación zod (`ErrorFuente` si la fuente no responde, responde con error o cambia el formato). Sin dependencias nuevas.
  - `ingestar()`: `Promise.allSettled`, guarda por `(codigo, fecha)` sin duplicar, conserva las correcciones manuales y reporta las fallas al logger. **Sentry no está instalado todavía** (Fase 8): cuando se configure, `reportarFalla` es el único lugar a cambiar.
  - Jobs `indicadores` e **`indicadores-historico`**: la carga inicial del plan (punto 7) quedó como job y no como script suelto, para reusar la app, la validación y el secreto de jobs. Se corre una vez con `curl -X POST -H "X-Jobs-Secret: …" <api>/api/v1/internal/jobs/indicadores-historico`.
  - `GET /indicadores` (público): último valor de cada código con fecha, fuente, `obtenidoEn`, valor anterior y variación %; brecha MEP y CCL; IPC acumulado del año. `GET /indicadores/:codigo/historico?desde&hasta` (público; por defecto 90 días, y 24 meses para el IPC). Cache en memoria de 5 minutos, invalidado al ingestar o corregir. Los dos últimos valores por código salen con una sola consulta (`ROW_NUMBER()` en SQL).
  - `GET /admin/indicadores?codigo&desde&hasta` y `PUT /admin/indicadores` (`@Roles('ADMIN')`): corrección manual con fuente "Carga manual EFE", registrada en `auditoria` (valor anterior y nuevo, IP). La ingesta no pisa esos valores.
- **Tests**: unit de los proveedores con fixtures guardados en `test/fixtures/indicadores` (8 tests: mapeo, fechas en Argentina, fracción → %, nulls, cambio de formato, HTTP de error, sin conexión, timeout y respaldo). e2e `indicadores.e2e-spec.ts` (6 tests) con las fuentes simuladas: ingesta, cálculos, idempotencia, fuente caída (conserva el último valor; el IPC pasa al respaldo), histórico, corrección manual auditada que la ingesta no pisa, permisos (401/403) y variación diaria. Suite completa: 83 verdes.
- **Sin verificar contra las fuentes reales**: la red de la sesión bloquea los tres hosts. Los fixtures siguen el formato documentado. **Primera prueba en local**: correr `pnpm --filter @efe/api dev`, después el job `indicadores` y revisar que todos los proveedores den `ok: true`. Si alguno dice "cambió el formato", el mensaje indica el campo; hay que ajustar el schema zod del adaptador y el fixture. Lo que más conviene confirmar es el ID de la serie del IPC (`148.3_INIVELNAL_DICI_M_26`).
- Pendientes: el cron del job va en `jobs.yml` (paso 8.3, con el horario de ARCHITECTURE §8). El índice duplicado de `indicadores` (nota del 1.4) sigue ahí. Confirmar con el autor de DolarApi el uso comercial.

### 5.2 Web: panel de indicadores

- **`/indicadores`, pública y privada a la vez**: sin sesión se ve con un encabezado propio (logo + "Ingresar") y una invitación "Crear mi cuenta". Con sesión se ve dentro de la app (`AppLayout` acepta `children` para esto), con flecha a Más. Ruta de primer nivel en el router, fuera de `RequiereSesion` y `SoloPublico`.
- Una tarjeta por indicador, en este orden: MEP (el que más se mira), oficial y CCL. Cada una con venta grande, compra, variación contra el día anterior (flecha, **sin rojo/verde**: que el dólar suba no es bueno ni malo para todos), brecha contra el oficial para MEP y CCL, una línea corta de qué es cada dólar, un mini gráfico de 30 días y **fecha del dato + fuente** (con link a la fuente). Inflación: último mes, mes anterior, acumulada del año, mini gráfico de 12 meses, fuente INDEC. Al pie, la aclaración de que es información de referencia y no una recomendación de inversión.
- Mini gráficos con un SVG propio (`Sparkline`, sin Recharts: es solo la forma de la serie y no hace falta cargar la librería). El punto final va en HTML para que no se deforme.
- **Inicio**: widget "Dólar e inflación" con MEP, oficial, brecha y la última inflación, con la fecha y la fuente.
- **Más**: acceso "Dólar e inflación".
- `formatearPorcentaje` ("3,7 %") con tests. Test de la página sin sesión (datos, fecha y fuente, invitación). Total web: 50.
- Revisado en Chromium a 360 px con la API simulada. Falta verlo con los datos reales (después del primer job de indicadores) y en el celular.

### 6.1 Usuarios, métricas, auditoría e indicadores en el admin

- **API** (`modules/admin`, todo con `@Roles('ADMIN')`; schemas en `@efe/shared/schemas/admin.ts`):
  - `GET /admin/usuarios`: búsqueda por email o nombre, plan, rol, activos en los últimos N días, registro desde/hasta, `incluirEliminados`; orden por registro, último acceso, email, nombre o plan (desempate por email); cada usuario con la **cantidad** de movimientos (`groupBy`).
  - `GET /admin/usuarios/:id`: **solo contadores** (cuentas, movimientos, recurrentes, tarjetas, compras, objetivos), nunca montos.
  - `PATCH /admin/usuarios/:id/plan` `{ plan, motivo? }`: auditado (`admin.cambiar_plan`, con plan anterior, nuevo, motivo e IP).
  - `GET /admin/metricas`: usuarios, activos 7/30 días, con al menos un movimiento, % con onboarding completo, registros y movimientos cargados por día (30 días, en días de Argentina, con `GROUP BY` en SQL y ceros donde no hubo nada) y uso por módulo (con tarjetas, objetivos y recurrentes). **Decisión**: las métricas cuentan solo usuarios con rol `USUARIO` y sin baja (los admins y las cuentas eliminadas distorsionan los números).
  - `GET /admin/auditoria`: filtro por acción, usuario (afectado o actor), fechas; paginado. Trae el email del usuario y del actor (la tabla no tiene relaciones, así sobrevive a usuarios borrados: aparecen como "(eliminado)").
  - **Distinto a ARCHITECTURE §6**: el admin pagina **por página** (`pagina`, `limite`, `total`) y no por cursor, porque sus tablas ordenan por cualquier columna y muestran el total. La web sigue con cursor.
- e2e `admin.e2e-spec.ts` (5 tests): 401/403 para no admins en todos los endpoints, búsqueda, filtros, orden y paginación, detalle solo con contadores, cambio de plan auditado (y el usuario ve el plan nuevo en `/me`), métricas. Suite completa: 88 verdes.
- **Admin** (`apps/admin`), cuatro secciones nuevas en el menú, después de Facturas: **Usuarios plataforma** (`/platform-users`), **Métricas** (`/metrics`), **Indicadores** (`/indicators`) y **Auditoría** (`/audit`). Siguen el patrón de listados de `apps/admin/CLAUDE.md`: `PageHeader`, filtros en una tarjeta con Buscar (borrador vs aplicados), badges removibles, tabla con `SortableHead` (en Usuarios y Auditoría el orden lo resuelve la API), badges de ancho fijo, acciones con íconos (ojo → `Sheet` lateral, después las específicas), tarjetas en móvil con select de orden, y estados de carga/error/vacío dentro de la tarjeta.
  - Usuarios plataforma: tabla con registro, email, nombre, plan, último acceso y movimientos; marcas "Admin" y "Baja" en la línea del email. Panel con los contadores y la aclaración de privacidad. "Cambiar plan" (ícono de suscripción, el mismo de Planes) abre un `AlertDialog` con plan y motivo. El email se muestra porque es el identificador del usuario de la app (la regla de no mostrar contacto es para los clientes de asesoramiento).
  - Métricas: cifras en una grilla con bordes finos (`gap-px bg-border`) y dos gráficos de barras de una serie (30 días) con tooltip y "Ver los números". Usa Recharts (ya era dependencia del admin) y el token validado `--chart-ingresos`.
  - Indicadores: valores guardados con filtros por indicador y fechas, origen "Automático"/"Manual", panel con la fuente y la URL, "Corregir valor" y "Cargar valor" (`PUT /admin/indicadores`, con la aclaración de que queda auditado y la ingesta no lo pisa).
  - Auditoría: fecha, acción (badge), hecho por, usuario afectado y entidad; panel con IP y los datos en JSON.
  - Cliente HTTP nuevo `src/lib/api-efe.ts` (como `faktia.ts`: ID token de Firebase, reintento con token refrescado si responde 401, mensaje claro si el usuario no es ADMIN en la API). Config: **`VITE_API_URL`** (agregada a `apps/admin/.env.example`; hay que sumarla al `.env` local del admin). `@efe/shared` pasa a ser dependencia del admin (`workspace:*`) para reusar tipos y códigos sin duplicarlos.
- Revisado en Chromium con la API simulada (desktop y móvil): listado y panel de usuarios, métricas, indicadores en móvil. Falta probarlo contra la API real con el usuario admin del seed.

### 7.1 Auditoría, límites y datos del usuario

- **Auditoría**: `AuditoriaService` global (`common/auditoria`) con códigos estables (`cuenta.eliminar`, `cuenta.restaurar`, `cuenta.purgar`, `usuario.exportar`, `usuario.aceptar_terminos`, `admin.cambiar_plan`, `admin.corregir_indicador`) e IP. Se escribe dentro de la transacción de la acción. Admin e indicadores pasaron a usarlo. **Distinto al plan**: llamadas explícitas al servicio en vez de un decorador `@Auditar` (cada acción necesita datos distintos: plan anterior, valor anterior; un interceptor no los tiene).
- **Límites**: `@Throttle` 3 por hora en `GET /me/exportar` y `DELETE /me`; 60/min en los controllers admin (`common/auth/limites.ts`). Ojo: el throttler cuenta **por IP y por ruta**.
- **`GET /me/exportar`**: JSON con usuario (sin `firebaseUid`), cuentas, categorías, movimientos, transferencias, recurrencias, tarjetas (con cierres), compras (con cuotas), pagos, objetivos (con aportes), perfiles y suscripciones, con `Content-Disposition` de descarga. Se arma en memoria (alcanza para los volúmenes de una persona; anotado pasar a streaming si crece).
- **`DELETE /me`** `{ confirmacion: "ELIMINAR" }`: marca `eliminadoEn`, audita y revoca los refresh tokens de Firebase (`CuentasFirebase`, con implementación de prueba en los e2e). Si Firebase falla, la baja queda igual (las sesiones vencen en 1 h) y se loguea. Con la cuenta dada de baja, todo responde 403 `CUENTA_ELIMINADA` con `details.purgaEn`, salvo **`POST /me/restaurar`** (decorador `@PermitirCuentaEliminada`).
- **Job `purgar-cuentas`**: a los 30 días (`DIAS_PARA_PURGAR`) borra el usuario en Firebase y después en Postgres (cascada) y deja la fila de auditoría. Si Firebase falla, se reintenta al día siguiente.
- **Términos**: migración **`20261128120000_terminos_usuario`** (`terminosVersion`, `terminosAceptadosEn` en `usuarios`), generada con `prisma migrate diff` contra una base sombra local. `TERMINOS_VERSION = '2026-11-borrador'` en shared; `POST /me/terminos` (solo acepta la versión vigente). Web: checkbox obligatorio en el registro (también antes de "Continuar con Google"), y al entrar, si `me.terminosVersion` no es la vigente, pantalla "Antes de seguir" (si se tildó en el registro, se registra sola). Así también se vuelve a pedir cuando cambie la versión. `/terminos` y `/privacidad` públicas, renderizan `apps/web/src/legal/*.md` con un renderer de Markdown mínimo propio (`components/Markdown.tsx`, sin dependencia). **Los textos son placeholders marcados como BORRADOR: los tiene que entregar EFE.**
- **Web**: Más → **Tu perfil** (`/mas/perfil`): nombre, moneda principal, "Descargar mis datos" (JSON), fecha de aceptación de términos y **Eliminar mi cuenta** (doble confirmación: botón → panel con qué pasa → escribir ELIMINAR). Pantalla "Tu cuenta está programada para eliminarse" con la fecha de purga y **Recuperar mi cuenta**.
- **Sentry** en API (`@sentry/node`), web y admin (`@sentry/react`), versión 11.20: solo con `SENTRY_DSN` / `VITE_SENTRY_DSN`. Limpieza de PII en `beforeSend`/`beforeBreadcrumb` con `ocultarDatosSensibles`/`limpiarProfundo` (`@efe/shared/privacidad`, con tests): emails y montos fuera; usuario solo por id; sin IP, cookies, headers ni bodies. La API reporta los 500 desde el filtro global y las fallas de fuentes de indicadores. En el navegador se carga con import dinámico (chunk aparte). Dependencias nuevas: `@sentry/node` (API: el SDK oficial para Node; `@sentry/nestjs` agrega módulos que no hacen falta porque ya hay un filtro global) y `@sentry/react` (web y admin).
- **Tests**: e2e `privacidad.e2e-spec.ts` (6: términos, exportación completa y solo propia, límite de 3 por hora, baja con confirmación y revocación, recuperación, purga a los 30 días con auditoría que sobrevive) y **`aislamiento.e2e-spec.ts`** (3: el genérico que recorre los 25 endpoints con id usando recursos de otro usuario y espera 404, crear con recursos ajenos, listados). Suite: 97 e2e verdes. Web: registro con términos (3) y Markdown (1).
- **Revisión de endpoints que no filtran por `usuarioId`** (punto 9): solo los que corresponde por diseño: `GET /health` y `GET /indicadores*` (públicos, datos de mercado), `POST /internal/jobs/:job` (secreto de jobs; procesan todos los usuarios) y `/admin/*` (rol ADMIN; los usuarios solo con contadores). Todos los demás filtran por el usuario del token (lo verifica el test genérico).
- Pendiente: textos legales definitivos (EFE); el DSN de Sentry (paso 0.5/8.2); `jobs.yml` con `purgar-cuentas` diario (8.3). El bundle inicial de la web pasa los 500 kB sin comprimir (148 kB gzip) con todas las secciones: conviene cargar las rutas con `lazy()` en la Fase 8.

### 8.1 CI

- `.github/workflows/ci.yml` en PR y push a `main`, con dos jobs: **archivos prohibidos** (`scripts/verificar-archivos-prohibidos.sh`: falla si hay versionado un `.env` que no sea `.env.example`, un `*.keystore`/`*.jks` o una service account de Firebase) y **CI**: `pnpm install --frozen-lockfile` (con cache de pnpm, Node de `.nvmrc`), `format:check`, `turbo lint typecheck test build`, **migraciones al día** (`prisma migrate diff --from-migrations --to-schema-datamodel --exit-code` contra una base sombra del servicio) y **e2e de la API** contra un servicio `postgres:18` (el `.env.test` se arma en el runner con la URL del servicio: no hay secretos).
- Primer run en GitHub (commit `36f1c6f`): **verde** en los dos jobs, incluidos los e2e y el chequeo de migraciones.

### 8.2 API en Render (parte del repo)

- `render.yaml` (Blueprint): web service `efe-api`, plan Starter, **región Virginia** (la más cercana a Neon São Paulo entre las de Render: Oregon, Ohio, Virginia, Frankfurt, Singapur; conviene confirmarlo en el dashboard al crear), build con Turbo, `prisma migrate deploy` como pre-deploy, health check, auto-deploy desde `main`, variables con `sync: false` para los secretos.
- `docs/DEPLOY.md`: qué cargar a mano en Render (variables de Neon **producción**, Firebase, CORS, `JOBS_SECRET`, Sentry), primer deploy, seed de admins y carga inicial de indicadores. **No se tocó Render ni Neon.**

### 8.3 Web y admin en Firebase Hosting (parte del repo)

- `firebase.json` en la raíz, multi-sitio: targets `web` → `apps/web/dist` y `admin` → `apps/admin/dist`, rewrite SPA, cache de un año para `/assets/**` (con hash) y `no-cache` para `index.html`, `sw.js`, `registerSW.js` y el manifest. Headers: `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` y una **CSP en modo `Report-Only`** (permite Firebase Auth/Firestore/Storage, `*.onrender.com` para la API y Faktia, Sentry, Google Fonts). **Decisión**: Report-Only al principio para no romper nada en producción; cuando la consola no muestre avisos, pasarla a `Content-Security-Policy` (checklist en `docs/SMOKE.md`). Cuando haya dominio propio de la API, sumarlo a `connect-src`.
- `.firebaserc`: proyecto `efecapitaladmin`, targets `web` → `efe-web`, `admin` → `efe-admin`. El `firebase.json`/`.firebaserc` viejos de `apps/admin` quedan sin uso (el deploy actual sale del repo viejo); borrarlos cuando se migre el deploy.
- `deploy-web.yml` y `deploy-admin.yml`: en push a `main` con cambios en la app, `packages/**`, el lockfile o `firebase.json` (y a mano), build con las `VITE_*` de GitHub Secrets y `FirebaseExtended/action-hosting-deploy@v0` al canal `live`. `jobs.yml`: `recurrencias` 03:00 ART, `purgar-cuentas` 04:00 ART, `indicadores` 10/13/16/19 h ART en días hábiles (UTC en el cron), más ejecución manual eligiendo el job (incluye `indicadores-historico`); `curl -f` con reintentos.
- **Seguro**: los tres workflows tienen `if: vars.DEPLOY_HABILITADO == 'true'`. Hasta que Elías cree esa variable en el repo, un push a `main` **no despliega nada ni llama a la API** (el admin de producción sigue saliendo del repo viejo). Secrets a cargar: `FIREBASE_SERVICE_ACCOUNT_HOSTING`, `VITE_API_URL`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_WEB_APP_ID`, `VITE_FAKTIA_API_URL`, `VITE_FAKTIA_APP_URL`, `VITE_SENTRY_DSN_WEB`, `VITE_SENTRY_DSN_ADMIN`, `API_URL`, `API_JOBS_SECRET`.
- `apps/admin/.env.example` suma `VITE_SENTRY_DSN`.

### 8.4 Smoke test (parte del repo)

- `docs/SMOKE.md` (checklist manual de web, admin, CSP y jobs) y `scripts/smoke.ts` (Node 22, sin dependencias): health con base, login por REST de Firebase, `/me`, crear cuenta, gasto, tarjeta y compra en 3 cuotas (verifica las 3 cuotas), resumen de la tarjeta, resumen del mes, indicadores, y después borra todo lo creado. Sale con 1 si algo falla. Probado en seco (sin credenciales reporta las fallas). **No se corrió contra producción**: no hay producción desplegada ni credenciales en esta sesión (y no corresponde que estén).

### Fases 9 y 10: bloqueadas (no se hicieron)

- **9.1 Migración de `gastos`**: necesita leer el código de `../../gastos` (no está en esta sesión remota) y una service account del proyecto Firebase `mis-gastos-mes`. Se hace en local con `--add-dir ../../gastos`.
- **10.1 Perfil de inversor**: el plan dice frenar si no existe `docs/perfil-inversor-v1.md` con el cuestionario de Flor (preguntas, opciones, puntajes por eje y perfiles). No existe. La 10.2 además necesita la decisión #8 (proveedor de IA).

### 11.1 Modelos y API de asesoramiento

- **Schema**: los modelos de ARCHITECTURE §5.3 tal cual (`ClienteAsesoramiento`, `Broker`, `ClienteBroker`, `PlanAsesoramiento`, `ServicioAsesoramiento`, `SuscripcionAsesoramiento`, `MontoSuscripcion`, enum `PerfilRiesgo`), más la **relación** `ClienteAsesoramiento.usuario → Usuario` (§5.3 tenía el `usuarioId` sin relación; con `onDelete: SetNull`, si se purga el usuario el cliente queda). Migración **`20261128150000_asesoramiento`** (7 tablas), generada con `prisma migrate diff` y verificada sin diferencias pendientes; **sin aplicar en develop**.
- **`@efe/shared/asesoramiento`** (subpath nuevo, 11 tests): las reglas de `apps/admin/src/lib/{suscripciones,clientes,brokers}.ts` (mes vencido, monto vigente por historial, `conNuevoMonto`, facturable, activa, atrasado, baja hoy, asignar plan, baja lógica, normalización de brokers con alias y acentos) **con montos como string decimal** (el admin hoy usa `number`) y el mes en curso como parámetro (el admin usaba `new Date()` local). Se agregó `errorSuscripcion` para validar una suscripción completa. El admin sigue con su propia copia hasta el 11.3 (lee Firestore con números); ahí pasa a usar esta.
- **API** `modules/asesoramiento` (`@Roles('ADMIN')`, 60/min), bajo `/admin/asesoramiento`: clientes (listar con filtros por texto, estado, broker, plan y perfil; ver; crear; editar con brokers; deshabilitar con baja de la suscripción al mes vencido; habilitar sin reactivarla; `PUT :id/suscripcion` completa; `PUT :id/usuario` para vincular con un usuario de la plataforma, que le pone plan ASESORAMIENTO y queda en auditoría como `admin.vincular_cliente`), brokers (nombre único sin mayúsculas, renombrar sin batch, no se borra con clientes), planes (CRUD, asignar a varios clientes con reporte de omitidos, nuevo precio aplicado solo a los tildados) y servicios. Cada cliente trae su suscripción con `montoActual`, `activa` y `atrasado` calculados en shared.
- **Decisiones**: los clientes y brokers **nuevos** (creados desde la API) tienen `faktiaReferencia` = UUID / `broker:<uuid>` (los migrados del 11.2 conservan el id de Firestore, que es lo que Faktia ya conoce). Listados sin paginación (decenas de clientes). Borrar un plan deja a sus clientes con monto propio (`planId` → null).
- e2e `asesoramiento.e2e-spec.ts` (9 tests): solo ADMIN, brokers, clientes con filtros, broker con clientes, asignar plan y precio a los tildados (el otro queda atrasado), suscripción inválida, deshabilitar/habilitar, vincular usuario (plan ASESORAMIENTO, auditoría, usuario ya vinculado) y servicios. Suite completa: 106 e2e verdes.
- **Pendiente**: 11.2 (script Firestore → Postgres: necesita la service account de `efecapitaladmin` y probar contra datos reales; **crítico conservar `faktiaReferencia`**) y 11.3 (admin contra la API, con prueba de facturación contra Faktia de homologación). No se hicieron en esta sesión.

### 11.2 Migración Firestore → Postgres y 11.3 Admin contra la API (17/12/2026)

- **API**: `DELETE /admin/asesoramiento/clientes/:id` (borrado definitivo en cascada, auditado `admin.eliminar_cliente`; el admin ya lo tenía con Firestore desde el 15/12) y `DELETE :id/suscripcion`. Sin cambios de esquema: producción ya tenía las 9 migraciones y las tablas del asesoramiento vacías.
- **Migración** (`pnpm --filter @efe/api migrar:admin`, `scripts/migracion-admin.ts` + `src/migracion-admin/`): lee `clients`, `brokers`, `planes` y `servicios` de Firestore `efecapitaladmin` (credenciales `FIREBASE_*` del `.env` de la API o `ADMIN_SERVICE_ACCOUNT`) y no lo modifica. **Ids de Postgres = ids de Firestore**, así `faktiaReferencia` = id (y `broker:<id>`) y mensajes y documentos siguen apuntando al cliente. Brokers: de `brokers[]` o del `broker` viejo, unificados por nombre (si hay repetidos gana el que tiene datos fiscales; se avisa porque Faktia puede tener el otro como receptor). Sin `--ejecutar` es un dry-run: imprime la base destino, cantidades, lo que se facturaría por el mes vencido y avisos (`--detalle` lista cada cliente). Con `--ejecutar` crea **solo lo que falta**, en una transacción, y deja `migracion.admin` en auditoría: se puede correr de nuevo sin duplicar ni pisar lo editado. Tests: 7 unit del plan y 2 e2e (escritura leída por la API, y re-ejecución). Probado con datos de mentira contra un Postgres local; **no se corrió contra Firestore real** (la sesión no tiene la credencial).
- **Admin**: `src/lib/asesoramiento.ts` (API ↔ tipos del admin, con tests) y `dataStore` contra la API para clientes, brokers, planes y servicios (tests con la API simulada). Facturación, Dashboard y Facturas usan `faktiaReferencia` en vez del id. Mensajes y documentos siguen en Firestore. `addMessage` actualiza `ultimoContacto` por la API.
- **Orden para salir**: 1) correr el dry-run contra producción y revisar los avisos; 2) `--ejecutar`; 3) mergear y publicar API y admin juntos (el admin nuevo con la base vacía mostraría cero clientes). Mientras tanto, lo que se cargue en el admin viejo después de migrar se trae corriendo la migración otra vez (solo crea lo que falta; **no** trae ediciones de clientes ya migrados).
- **Pendiente**: probar la facturación mensual contra Faktia de homologación antes de publicar; sacar Firestore del admin cuando mensajes y documentos pasen a la API.

---

## Para revisar en local (sesión remota del 26–27/11/2026)

### Pasos hechos
- 2.6 Web: movimientos, carga rápida, transferencias y recurrentes.
- 2.7 Web: dashboard.
- 3.1 Cálculos de tarjeta en shared (los tests se commitearon primero, solos).
- 3.2 API de tarjetas, compras, resúmenes, compromisos y pagos.
- 3.3 Web: tarjetas.
- 4.1 Objetivos (shared + API + web).
- 5.1 Fuentes e ingesta de indicadores (después de que Elías confirmara las fuentes).
- 5.2 Web: panel de indicadores (`/indicadores`, pública y privada) y widget en el inicio.
- 6.1 Admin: usuarios de la plataforma, métricas, indicadores y auditoría (API + 4 secciones del admin).
- 7.1 Seguridad y privacidad: auditoría, límites, exportar/eliminar/recuperar cuenta, purga, términos y Sentry.
- 11.1 Modelos y API de asesoramiento (Fases 9 y 10 bloqueadas por falta de acceso y de definiciones).
- 8.1 CI en GitHub Actions. 8.2, 8.3 y 8.4: todo lo que vive en el repo (`render.yaml`, `firebase.json`, `.firebaserc`, workflows de deploy y jobs desactivados por `DEPLOY_HABILITADO`, `docs/DEPLOY.md`, `docs/SMOKE.md`, `scripts/smoke.ts`); faltan los pasos manuales.

Todo está en `main`, un commit (o dos en el 3.1) por paso.

### Decisiones que tomé sin poder consultar
- **Carga rápida**: "se repite todos los meses" se habilitó también para gastos, no solo para ingresos. Transferencias y "Fue con tarjeta de crédito" quedaron como links secundarios dentro del mismo panel del "+". El botón Guardar queda fijo al pie del panel.
- **Movimientos**: los filtros y el mes viven en la URL (el dashboard linkea a la lista filtrada). En la lista se mezclan las transferencias del mes.
- **Dashboard**: las 4 tarjetas del plan (ingresos, gastos, saldo, % gastado) quedaron en **una** tarjeta con jerarquía. Las categorías se muestran como barras ordenadas en vez de donut. No hay conversión entre monedas: se elige cuál ver (decisión #2 sigue abierta).
- **Tokens nuevos** en el preset: `--chart-ingresos` y `--chart-gastos` (azul y dorado de EFE más brillantes, validados para daltonismo y contraste).
- **Dependencia nueva**: `recharts` 3 en la web, cargada lazy.
- **Overrides de cierre**: se aplican **por período** (la clave del schema), no "por mes de cierre" como decía el plan. Está en ARCHITECTURE §5.1.
- **Recálculo de cuotas** al cambiar el cierre o el vencimiento: desde el próximo resumen a pagar (los vencidos no se tocan). Se agregó `DELETE /tarjetas/:id/cierres/:periodo` para volver a las fechas calculadas.
- `GET /tarjetas/resumen` devuelve **una lista** (un resumen por tarjeta, cada una con su próximo período). Compromisos no descuenta pagos parciales.
- **Objetivos**: `calcularAvance` recibe sumas ya hechas (agregados en SQL) en vez de la lista de aportes. Definí meses restantes, ritmo (últimos 3 meses), fecha estimada y "en camino" (está en ARCHITECTURE §5.1). Los aportes no mueven plata de las cuentas. Agregué `GET /objetivos/:id` con el historial.
- **Fondo de emergencia**: el monto sugerido son 3 o 6 meses del promedio de gastos de los meses cerrados (últimos 6).
- La vista previa de cuotas en el front no conoce las fechas corregidas a mano (la API sí las usa al guardar).

### Tests
- Todos corrieron: `pnpm turbo lint typecheck test build` y `pnpm format:check` en verde. El lint del admin sigue con sus 20 warnings heredados.
- **Los e2e corrieron contra un Postgres 16 local de la sesión** (no contra Neon): 77 tests, 10 suites, todos verdes. El `apps/api/.env.test` de esa sesión apuntaba a la base local y no se commiteó. Conviene correrlos una vez más contra la rama `test` de Neon: `pnpm --filter @efe/api test:e2e`.
- Unit: shared 144, web 48, API sin cambios.

### Migraciones
- **`20261128150000_asesoramiento` (11.1), sin aplicar en `develop`**: las 7 tablas del asesoramiento. Mismo procedimiento que la de abajo.
- **`20261128120000_terminos_usuario` (7.1), sin aplicar en `develop`**: agrega `terminosVersion` y `terminosAceptadosEn` a `usuarios`. Aplicarla con `pnpm --filter @efe/api exec prisma migrate deploy` (con el `.env` de develop) o `prisma migrate dev`. En `test` la aplican solos los e2e. Las demás tablas usadas en esta sesión ya estaban en el schema.

### Qué probar a mano (navegador y celular)
No había navegador contra la API real. Lo visual se revisó en Chromium a 360 px con una API simulada.
1. **Carga rápida**: tocar "+", escribir un monto, elegir categoría y Guardar. Tiene que aparecer al instante en Movimientos. Probar que recuerde la última cuenta, Hoy/Ayer/Otro día y "Se repite todos los meses" (crea el recurrente y el movimiento del mes). En el celular: que el teclado numérico no tape el botón Guardar.
2. **Movimientos**: cambiar de mes, filtros (chips para quitar), scroll infinito con más de 50 movimientos, editar y eliminar, transferencia entre pesos y dólares (cotización implícita).
3. **Recurrentes** (Más → Recurrentes): alta mensual y anual, pausar/reanudar, eliminar.
4. **Inicio**: tarjeta del mes con el medidor, categorías (tocar una lleva a Movimientos filtrado), comparación, gráfico de 12 meses (tooltip y tocar un mes), Pesos/Dólares si hay datos en las dos monedas.
5. **Tarjetas**: alta con día de cierre y de vencimiento. Compra en cuotas desde "+" → "Fue con tarjeta de crédito": revisar la vista previa del resumen y el modo "Puse cada cuota". Detalle del resumen: navegar períodos, corregir fechas (las cuotas se mueven) y volver a las de siempre, registrar un pago (el saldo de la cuenta baja; el gasto del mes no cambia), eliminar el pago. Abrir Comprometido.
6. **Objetivos**: plantilla "Fondo de emergencia" (sugerencia de 3 y 6 meses si hay meses de gastos cargados), aportar y retirar, marcar cumplido al 100 %, archivar. Bloque de objetivos en el Inicio.
7. **Admin (6.1)**: agregar `VITE_API_URL=http://localhost:3000/api/v1` al `.env` del admin, levantar API y admin, entrar con tu usuario (tiene que ser ADMIN en la base: seed) y revisar Usuarios plataforma (cambiar el plan de un usuario de prueba y verlo en Auditoría), Métricas e Indicadores (corregir un valor).
8. **Privacidad (7.1)**: registrarse con el checkbox de términos (y ver que no lo vuelva a pedir al entrar), Más → Tu perfil → Descargar mis datos (abrir el JSON) y Eliminar mi cuenta (escribir ELIMINAR) → volver a entrar → Recuperar mi cuenta. Revisar en Auditoría del admin que quedó todo registrado.
9. **Indicadores**: con la API local corriendo, `POST /internal/jobs/indicadores` y después `indicadores-historico` (con `X-Jobs-Secret`). Todos los proveedores tienen que responder `ok: true`. Revisar `GET /api/v1/indicadores` (brechas e IPC acumulado razonables).

### Cambio de producto: todo en pesos y una sola cuenta (30/11/2026)

Pedido de Elías después de probar el onboarding: "lo de la moneda quitalo, todo se va a manejar en pesos (salvo cosas muy específicas); lo de las cuentas directamente quitarlo, que todo se maneje en una sola cuenta".

- **Modelo y API**: el modelo `Cuenta` se conserva (saldos, pagos de resumen, migración de `gastos`, reversible). Cada usuario nuevo nace con **"Mi plata"** (ARS) en la misma transacción que sus categorías. `cuentaId` pasó a ser **opcional** en `POST /movimientos`, `POST /recurrencias` y `POST /tarjetas/pagos`: sin él se usa la **cuenta principal de la moneda** (`CuentasService.obtenerOCrearPrincipal`: la primera activa de esa moneda o una nueva — "Mi plata" en pesos, "Mis dólares" si alguna vez se paga un resumen en dólares). Con `cuentaId` explícito funciona como antes (datos viejos, migración). ARCHITECTURE §5.1 actualizado.
- **Web**:
  - Onboarding de **2 pasos**: nombre → listo (sin moneda ni "¿Dónde tenés tu plata?").
  - Sin Más → Cuentas (se borraron `CuentasPage` y `CuentaPanel`), sin selector de cuenta en la carga rápida, en recurrentes ni en el pago de resumen, sin filtro de cuenta en Movimientos.
  - **Sin transferencias** en la web (con una cuenta no hay entre qué pasar plata): se sacaron del "+", de la lista y de los filtros; se borró `FormularioTransferencia`. La API las conserva.
  - Sin "moneda principal" en Tu perfil. Inicio usa pesos por defecto (si hay datos en dólares, sigue el selector Pesos/Dólares). Objetivos arrancan en pesos (se puede elegir dólares para ahorrar en dólares, caso puntual).
- Tests: e2e nuevo `cuenta-unica` (6: usuario nuevo con "Mi plata", movimiento y recurrencia sin cuenta, pago en dólares crea "Mis dólares" una sola vez, "Mi plata" archivada → se crea otra, cuenta explícita y aislamiento). Ajustados 6 e2e que contaban cuentas (ahora +1 por "Mi plata") y el unit del guard. Test del formulario: sin cuenta en el body y sin selector. **Suite e2e completa contra la rama `test` de Neon: 16 suites, 112 tests en verde** (verifica también lo hecho en la sesión remota, que había corrido contra un Postgres local).

### Carga rápida: pasar a tarjeta sin cargar todo de nuevo (30/11/2026)

- Problema reportado por Elías: "Fue con tarjeta de crédito" estaba al final del formulario de gasto y abría otro formulario vacío.
- Ahora, en un gasto nuevo, **debajo del monto** aparece "¿Cómo pagaste? · Efectivo o débito / Tarjeta de crédito". Elegir tarjeta cambia al formulario de compra **llevando lo ya cargado** (monto, categoría, fecha y nota: `BorradorCarga` en `carga-rapida-context.ts`); la compra muestra el mismo selector con "Tarjeta de crédito" marcada y permite volver con lo que haya. Si no hay tarjetas cargadas, además de "Agregar tarjeta" ofrece "Fue en efectivo o débito". El panel sigue titulándose "Cargar".
- Test nuevo `CambioATarjeta.test.tsx` (ida y vuelta conservando los datos).

### QA de UX de la web: menos texto, menos repeticiones (08/12/2026)

Pedido de Elías: revisar toda la web pensando en gente que no suele usar sistemas (texto justo, pocos botones, nada repetido).

- **Inicio**: la comparación con el mes anterior pasó adentro de la tarjeta principal ("↑ 20 % más que en octubre" debajo de Entró/Gastaste) y se borró la tarjeta `Comparacion` (repetía las mismas cifras y mostraba "Sin datos del mes anterior"). El gráfico de evolución va al final y solo aparece con 2 meses o más con datos; su tabla quedó solo para lectores de pantalla. Tarjetas: "Nada por pagar ✓" y la fila de cuotas solo si hay cuotas. Invitaciones a tarjeta y objetivo en una línea.
- **Tarjetas**: "Comprometido" → **"Próximas cuotas"** (sin párrafo de explicación; el detalle por tarjeta solo con varias tarjetas). En la lista, la fecha de vencimiento ya no se repite. En el resumen, "Corregir fechas" bajó al final (era una acción rara en el bloque principal) y sin cuotas no se muestra una lista vacía. Nueva tarjeta: últimos 4 y color en "Más opciones".
- **Objetivos**: "¿Cómo venís?" sin la línea "todavía no hay aportes…"; el ahorro mensual pensado solo se pide si no hay fecha (con fecha sobra). Textos de ayuda más cortos.
- **Más**: "Recurrentes" → **"Gastos e ingresos fijos"**.
- Textos de ayuda, vacíos y confirmaciones recortados en carga rápida, pago de resumen, aportes, categorías, perfil y fijos.

### QA mobile-first de la web (08/12/2026)

La web se va a usar sobre todo en el celular y después se va a convertir en app: se revisó cada pantalla a 390 px y 320 px.

- **Sin barra de logo en el celular**: ocupaba un renglón entero en todas las pantallas. Ahora cada pantalla arranca con su título **fijo arriba** (con la flecha de volver y la acción), como la barra de una app; respeta el notch (`safe-area-inset-top`). Títulos largos en hasta 2 renglones. En desktop no cambia (sidebar con logo).
- **Botón "+" solo donde cargar es lo principal**: Inicio y Movimientos (gasto/ingreso) y Tarjetas (abre directo una compra con tarjeta). Se sacó de Objetivos y Más: tapaba contenido (la categoría "Mascotas", el botón "Aportar") y competía con el "+" propio de esas pantallas.
- **Montos sin ",00"** cuando son redondos (`montoLegible` en `lib/formato.ts`, con test): "$ 15.000" en vez de "$ 15.000,00" en listas, resúmenes y cuotas.
- Resumen de tarjeta: fechas cortas ("10 de diciembre") para que no ocupen dos renglones.
- Compra con tarjeta: mismo orden que un gasto (primero el monto, después "¿Cómo pagaste?").

### Objetivo sin aportes: "Sin empezar" (08/12/2026)

- Un objetivo con ahorro mensual planeado pero sin ningún aporte figuraba "En camino" y "A este ritmo llegás en agosto 2028" con US$ 0 juntados. Decisión de Elías: mientras no haya aportes, etiqueta neutra **"Sin empezar"** y la fecha como plan: "Si ahorrás US$ 200 por mes, llegás en agosto 2028". Desde el primer aporte, todo igual que antes.
- `calcularAvance` (shared) devuelve `sinEmpezar` (acumulado y aportes recientes en 0); `enCamino` es false si `sinEmpezar`. Agregado al `AvanceSchema`. Tests: unit nuevo + ajustes; e2e de objetivos en verde. ARCHITECTURE §5.1 actualizado.

### Inicio más limpio + "Ingresos" y "Egresos" (08/12/2026)

Pedidos de Elías mirando Inicio en el celular:

- **Tarjeta del mes**: solo la cifra de lo que queda, Ingresos y Egresos (y el medidor si hay ingresos). Se sacaron la etiqueta "Gastaste más de lo que entró" (en negativo la cifra lleva el signo menos), la comparación contra el mes anterior y el texto "Cargá lo que te entró…".
- **Tarjetas en Inicio**: "Nada por pagar este mes ✓" y, si hay, **"Cuotas de enero"** (las del mes que viene) en lugar del total de los próximos 3 meses.
- **Sin gráfico de evolución** en Inicio (se borraron `Evolucion` y `GraficoEvolucion`). El endpoint `/resumen/evolucion` sigue: lo usa el fondo de emergencia.
- **Terminología**: en toda la web se dice **Ingreso / Egreso** (antes "Entró / Gastaste" y "Gasto"): selector de tipo, toasts, "Ingresos y egresos fijos", categorías de egresos, onboarding, fondo de emergencia. También el mensaje de error `CATEGORIA_TIPO_INVALIDO` de la API. Los nombres internos (`GASTO`, `gastos`) no cambian.

### Por venir: cuotas y fijos que todavía no pasaron (08/12/2026)

Pedido de Elías: la plata comprometida (cuotas) y los ingresos/egresos fijos que todavía no llegaron tienen que verse, aparte y en amarillo suave.

- **API**: `GET /resumen/previstos?periodo=` lista las cuotas del mes (fecha = vencimiento del resumen, `porVenir` si vence después de hoy) y los fijos que todavía no se cargaron (solo mes actual y futuros). `GET /resumen/mensual` suma los fijos por venir a ingresos/egresos/categorías y devuelve `ingresosPorVenir` y `gastosPorVenir`. Cálculo de la ocurrencia pendiente en `@efe/shared/recurrencias` (`ocurrenciaPendiente`, con tests). e2e nuevo (`previstos.e2e-spec.ts`) con aislamiento.
- **Web**: Movimientos muestra arriba el bloque **"Por venir"** (amarillo suave, del más cercano al más lejano; toca y va a la tarjeta o a los fijos). Las cuotas ya vencidas aparecen en el día de su vencimiento. Inicio: bajo Ingresos y Egresos, "$ X por venir" (o "Todo por venir") en amarillo.
- **Tarjetas en Inicio** según el mes elegido ("A pagar en enero" / "Nada por pagar en enero ✓", en verde), "con tarjeta" solo si no es todo el egreso.
- **Fijos**: verificado (y con e2e nuevo) que editar uno no cambia lo ya cargado; el formulario lo dice.

### Login y registro renovados (08/12/2026)

Pedido de Elías: más interactivo y atractivo, con animaciones, y sin scroll (ni horizontal ni vertical) en celular ni en desktop.

- **Marco nuevo** (`AuthLayout` + `Hero`): fondo azul con manchas de luz que se mueven y grilla tenue; logo y frase que va cambiando ("sabé cuánto te queda", "seguí tus cuotas", "llegá a tus metas"); mini tarjeta de ejemplo con la cifra que sube, la barra que se llena y chips flotando (en desktop y en celulares altos). En el celular el formulario va en una hoja blanca que sube desde abajo; en desktop, tarjeta a la derecha.
- **Formulario**: campos con ícono y brillo dorado al enfocar, entrada escalonada, botón con brillo y flecha, error que tiembla en cada intento, medidor de fuerza de la contraseña (`fuerza-clave.ts`, con tests) y tilde verde cuando las contraseñas coinciden. Recuperar: ícono animado al mandar el link.
- **Sin scroll**: alto exacto de la pantalla y variantes por alto (`bajo` ≤ 760 px, `minimo` ≤ 620 px, `alto` ≥ 860 px en `tailwind.config.ts`): en pantallas bajas las etiquetas pasan al placeholder (siguen para lectores de pantalla) y todo se compacta. Verificado con errores visibles en 1127×674, 1366×620, 390×844, 375×667, 360×740 y 320×568.
- Títulos "Ingresar" / "Crear cuenta" sin descripción. Sin dependencias nuevas (CSS + tailwindcss-animate); con `prefers-reduced-motion` no hay animaciones.

### API en producción (Render, 08/12/2026)

- Blueprint `efe-plataforma` en Render con el web service `efe-api` (plan **Free** por ahora, decisión de Elías: se duerme a los 15 min sin uso). URL: `https://efe-api-jgch.onrender.com`.
- Primer deploy OK: migraciones aplicadas en Neon `efe-plataforma` / `production` (al final del build: Free no tiene pre-deploy), `/api/v1/health` → `db: "ok"`, CORS acepta `efe-web.web.app`, sin token → 401.
- `API_JOBS_SECRET` cargado en GitHub.
- **Web publicada** en `https://efe-web.web.app`: sitio `efe-web` creado en Firebase Hosting (`efecapitaladmin`), build local con `VITE_API_URL=https://efe-api-jgch.onrender.com/api/v1` y `firebase deploy --only hosting:web`. `efe-web.web.app` agregado a los dominios autorizados de Firebase Auth (login con Google).
- `pnpm deploy:web` para desplegar la web a mano (script `scripts/deploy-web.mjs`).
- **Jobs programados activos**: `jobs.yml` pasó a depender de su propia variable `JOBS_HABILITADO` (= `true`) y del secret `API_URL`; corren recurrencias, purga de cuentas e indicadores. Carga inicial hecha (`indicadores-historico`): 570 filas (dólar oficial/MEP/CCL desde 09/09/2026, IPC desde 11/2024).
- Admins en producción: Elías y Flor (`rol = ADMIN`, 08/12/2026).
- Pendiente: deploy automático de web/admin (secrets `VITE_*` y `FIREBASE_SERVICE_ACCOUNT_HOSTING` en GitHub; el sitio `efe-admin` no existe, revisar antes de `DEPLOY_HABILITADO=true`).

### 9.1 Migración de `gastos` (08/12/2026, script listo)

- Decisiones de Elías: todo a **una sola cuenta** (las transferencias entre cuentas de la app vieja se descartan de a pares) y las **cuotas como compras** de una tarjeta "Tarjeta migrada" (las que no se pueden agrupar con certeza, como egresos sueltos).
- Lógica pura con tests en `apps/api/src/migracion-gastos/plan.ts` (agrupado de cuotas, pares de transferencias, categorías por nombre con equivalencias Casa→Vivienda y Comida→Alimentación, colores con nombre a hex, totales por mes antes/después).
- Runner `apps/api/scripts/migracion-gastos.ts` (`pnpm --filter @efe/api migrar:gastos --email …`): lee Firestore con la service account de `mis-gastos-mes` (`GASTOS_SERVICE_ACCOUNT`), dry-run por defecto con el reporte; `--ejecutar` escribe en una transacción y deja una fila en `auditoria` (`migracion.gastos`) para no migrar dos veces. Las cuotas conservan el mes de la app vieja como período (los totales por mes coinciden) y los resúmenes ya vencidos se registran como pagados.
- Ubicación: en `apps/api` (y no en `scripts/` de la raíz) porque usa Prisma y firebase-admin de la API.
- **Ejecutada (08/12/2026)** para la cuenta de Elías, primero en `develop` y después en producción: 912 movimientos (890 egresos, 22 ingresos), 38 compras en cuotas (148 cuotas) en "Tarjeta migrada", 14 resúmenes vencidos como pagados, 4 categorías nuevas, 0 transferencias. Los 26 meses (10/2025 a 11/2027) coinciden con la app vieja. Quedaron como egresos sueltos las cuotas de "revestimiento pvc pared" (grupo incompleto: faltaba la cuota 2). Correrla de nuevo no hace nada (marca en `auditoria`). Desde acá, `gastos` deja de usarse.
- **Ingresos reemplazados por la ganancia de CapassoTech** (decisión de Elías, 08/12/2026): se borraron los 22 ingresos migrados de la app vieja (oct 2025 a feb 2026) y se cargó un ingreso "Ganancia CapassoTech" por mes (último día del mes) con la "Ganancia de {mes}" del Panel admin del tracker en pesos, de oct 2025 a dic 2026 (13 meses). Los meses con ganancia negativa (ago, sep y nov 2025, ene 2026) quedan sin ingreso.

### Objetivos sin meta y con porcentaje de ingresos (08/12/2026)

- Pedido de Elías: ahorra un porcentaje de lo que gana (Jubilación 10 %, Viajes 8 %, Salud 2 %) y quiere que al aportar la app le recomiende ese monto. Decisiones: el % se calcula sobre los ingresos **del mes del aporte**, y los objetivos pueden ser **sin meta**.
- Migración `objetivos_sin_meta_y_porcentaje`: `montoObjetivo` opcional y `porcentajeIngresos` (Decimal 5,2). Shared: `calcularAvance` sin meta (porcentaje/faltante null) y `aportePorPorcentaje`, schemas con `PorcentajeIngresosSchema` (fecha sin meta → inválido), tests. API: valida fecha sin meta (`OBJETIVO_FECHA_SIN_META`) y no deja marcar CUMPLIDO sin meta; e2e nuevo.
- Web: el formulario pide el porcentaje (opcional) y el monto pasa a opcional (la fecha solo aparece con monto). Al aportar, el monto arranca en el sugerido ("Te toca $ X: el 10 % de tus ingresos de diciembre"); la tarjeta muestra "Juntaste $ X" + el % y "Este mes te toca…"; el detalle dice cuánto se aportó en el mes contra lo sugerido.
- **Admin publicado** (08/12/2026) en `https://efecapitaladmin.web.app` (reemplaza al admin viejo; target `admin` de `.firebaserc` → sitio `efecapitaladmin`), con `pnpm deploy:admin`. Pendiente del lado de configuración: agregar los dominios del admin a `CORS_ORIGINS` de la API en Render, y en Faktia crear la integración + `FIREBASE_FEDERACION` (hoy Faktia responde 401 al admin).

### Correcciones etapa 1 (Flor, 08/12/2026)

- **Login**: bloque "Ya disponible" (ingresos y gastos, tarjetas y cuotas, objetivos) + "Próximamente" (informes, carteras, ON y acciones, asistente con IA). En desktop reemplaza a la mini tarjeta del hero; en el celular es un botón "Qué hay y qué se viene" que lo abre en una hoja (así la pantalla sigue sin scroll).
- **Términos y privacidad** reescritos con lo que hace la app (Ley 25.326, proveedores, derechos, contacto). `TERMINOS_VERSION` = `2026-12-08`: la app vuelve a pedir la aceptación. Conviene que los valide un abogado.
- **Datos económicos** (antes "Dólar e inflación"): en Inicio, grilla con dólar oficial, MEP y CCL (con "Brecha con dólar oficial"), canje CCL/MEP, riesgo país e inflación acumulada del año, sin la fuente y con un ícono de información en cada dato (textos de Flor en `features/indicadores/ayudas.ts`). La página: orden oficial → MEP → CCL, tarjetas de canje y riesgo país, sin el aviso de "no es una recomendación".
- **API**: indicador nuevo `RIESGO_PAIS` (ArgentinaDatos, en el job y en el histórico) y `canjeCclMep` en `GET /indicadores`. Tests de proveedor y e2e actualizados.
- **Carga**: "Contado / Tarjeta de crédito", botón **"Cargar gasto"** / "Cargar ingreso", "+ Nuevo" en la grilla de categorías (crea la categoría y la deja elegida, también en compras con tarjeta), errores "Falta ingresar monto".
- **Tarjetas**: "Y controlá tus cuotas y vencimientos." Flecha para volver al Inicio en Movimientos, Tarjetas, Objetivos y Más.
- **Objetivos**: "¿Cuánto querés ahorrar?", texto nuevo del fondo de emergencia, sin las ayudas confusas, "¿Cuánto querés aportar por mes?" con **Monto fijo / % de mis ingresos** (opcional, para todos los objetivos), "Aportar / Retirar", "Llevás ahorrado" / "Ahorraste", y "Si el aporte mensual es demasiado alto, podés cambiar la fecha del objetivo".
- **Sonidos** sutiles con Web Audio (tic al tocar, acorde al guardar, tono grave en errores; `lib/sonidos.ts`), con interruptor en Tu perfil.
- **Dejar un comentario** (sidebar abajo y en Más) + **Salir**. Los comentarios van a la tabla nueva `comentarios` (migración `comentarios`) y se leen en el admin → Comentarios (filtro sin leer, marcar como leído). e2e nuevo con permisos.
- **Datos económicos, más compactos** (08/12/2026): sin gráficos y en grilla (1 columna en el celular, 2 en tablet, 3 en desktop), tarjetas más chicas con venta, compra, variación y la fuente. Se borraron `Sparkline` y `useHistorico` (el endpoint de histórico sigue en la API).

### Carga inicial más rápida y pantalla de carga con el logo animado (11/12/2026)

Pedido de Elías: la app tardaba en abrir (aun con Render pago) y el loader tenía que ser moderno, con el logo moviéndose.

- **Pantalla de carga**: logo "EC" redibujado en SVG (`components/LogoEfe.tsx`): las dos mitades de la E entran desde arriba y abajo, la barra dorada barre de izquierda a derecha y la C se dibuja con el trazo; ciclo de 2,4 s, con `prefers-reduced-motion` queda un latido suave. Fondo azul de marca, "EFE CAPITAL" y una barrita dorada que recorre.
- **Splash en el HTML**: la misma animación está escrita dentro de `index.html` (CSS inline + SVG en `#root`), así se ve en el primer dibujo, antes de bajar el JS. Cuando React monta, `PantallaCarga` sigue la animación desde el mismo punto (`--logo-desfase`), sin salto. **Si cambiás la animación, cambiala en los dos lados** (`src/index.css`, bloque "Logo animado", e `index.html`).
- **Menos JS para arrancar**: todas las páginas son `lazy` en el router (con `HydrateFallback`); las principales se precargan cuando el navegador está libre. El chunk de entrada pasó de 506 kB (152 kB gzip) a 79 kB (25 kB gzip); lo que se baja para el primer dibujo bajó ~15 %. Recharts y Sentry ya no entran en el precache del service worker.
- **Sin cascada de pedidos**: al restaurar la sesión de Firebase se piden en paralelo `/me` y los datos de Inicio (resumen del mes, tarjetas, compromisos, objetivos); los indicadores se piden apenas arranca. `/me` se guarda en `localStorage` (`efe:me`, solo el perfil, nunca datos financieros) para mostrar la app al toque y revalidar atrás; se borra al salir.
- **Firebase**: `getRedirectResult` solo corre si se volvió de un login con redirect (antes cargaba un iframe en cada arranque).
- **Fuentes** de Google sin bloquear el primer dibujo (`preload` + se aplican desde `main.tsx`). Logos PNG reemplazados por el SVG.
- **API**: caché de sesión de 15 s en `SesionService` (ver ARCHITECTURE §auth): ahorra un viaje a la base en cada request. Tests unitarios nuevos; e2e sin cambios (en test no hay caché).

**Para revisar en infraestructura (no lo toqué):**
- **Neon está en São Paulo y Render en Virginia**: cada consulta cruza el continente (~120-140 ms ida y vuelta) y una pantalla hace varias seguidas. Es lo que más pesa hoy. Opciones: mover la base de producción a `aws-us-east-1` (nuevo proyecto Neon + restaurar; es la de mayor impacto). Render no tiene región en Sudamérica, así que acercar la API a la base no es opción.
- **Instancia de Render**: confirmar que el servicio `efe-api` dejó de ser *Free* (el plan del workspace "Professional" no cambia el tipo de instancia). Si sigue en Free se duerme a los 15 min y el primer ingreso tarda 30-60 s. `render.yaml` sigue diciendo `plan: free`: no lo cambié porque el Blueprint lo sincroniza y afecta la facturación.
- **Neon scale-to-zero** en producción: si el cómputo se suspende, la primera consulta suma ~0,5-1 s. Para producción conviene desactivarlo.

### Pedidos de Flor (11/12/2026)

- **Brecha MEP/CCL con el oficial con 1 decimal** (ej. "6,6 %"): la API ya la calculaba con 2 decimales; la web la redondeaba a entero.
- **Ingresos y Egresos clickeables** en el recuadro azul de Inicio: abren la carga de ese tipo (con un "+" chico para que se note).
- **Textos más profesionales**: el ejemplo de categoría de ingreso nueva pasa a "Ej. Aguinaldo" (en vez de "Changas"; "Sueldo" ya viene de base y sugería duplicarla), "Compra en el supermercado" y "supermercado" en vez de "Súper del finde" y "súper".
- **Cambiar la forma de pago al editar**: un egreso de contado se puede pasar a tarjeta y una compra con tarjeta en pesos, a contado (por el total, aunque sea en cuotas). Como son registros distintos (movimiento y compra), se crea el nuevo y después se borra el original; si el borrado falla, se avisa para borrarlo a mano. Los egresos fijos no se pueden pasar a tarjeta (el mes siguiente se volverían a cargar de contado) y las compras en dólares no ofrecen contado (la cuenta es en pesos).
- **Objetivos: "¿Dónde lo tenés?"** (opcional): texto libre con sugerencias (Mercado Pago, cuenta bancaria, plazo fijo, efectivo, Bull Market, IOL, Balanz, Inviu, Cocos, Naranja X, Ualá). Se ve en la tarjeta del objetivo y en su detalle. Migración `objetivo_ubicacion` (agrega una columna que acepta vacío: no toca datos existentes).

- **Inicio sin "$ X con tarjeta" en Egresos** (pedido de Elías): esa cifra eran las cuotas del resumen del mes y se confundía con el próximo resumen que muestra la card de Tarjetas. Las cuotas siguen sumando en Egresos; el detalle de tarjeta queda solo en su card.
- **Inicio sin el medidor "Egresos: X % de los ingresos"** (pedido de Elías): el recuadro azul queda con lo que te queda, Ingresos y Egresos.
- **Marca sutil arriba en el celular**: el encabezado de cada pantalla lleva una franja fina con el "EC" y "EFE CAPITAL" en gris (en desktop ya está el logo en la barra lateral).

### Carga de pantallas más suave (12/12/2026, pedido de Elías)

- **Sin ruedita "Cargando…"**: `Cargando` (`components/Estados.tsx`) ahora muestra esqueletos con la forma de lo que va a aparecer (`forma`: lista, tarjetas, detalle, grilla, íconos, gráfico, formulario), con un brillo suave que los recorre. Aparecen con 120 ms de retraso, así una carga rápida no parpadea. La pantalla de carga con el logo animado no cambia.
- **Inicio entra de una vez**: hasta que llegan el resumen, las tarjetas y los objetivos se ve el esqueleto de toda la pantalla (`EsqueletoInicio`), y después los bloques entran juntos en cascada (antes aparecía cada uno cuando llegaba su dato). Los datos económicos y las cuotas de otro mes tienen su propio esqueleto si tardan más.
- **Aparición suave**: el contenido cargado entra con un fundido corto de abajo hacia arriba y en cascada (`Aparecer`, clases `.efe-aparecer` y `.efe-escalonado` en `index.css`). Con `prefers-reduced-motion` no hay animación.

### Inicio con lo puesto en objetivos y objetivos terminables (12/12/2026, pedido de Elías)

- **"Te queda este mes" descuenta lo puesto en objetivos**: `/resumen/mensual` devuelve por moneda `aportesObjetivos` (aportes con fecha en el mes; los retiros restan; se suma en SQL) y `disponible` (`saldo − aportesObjetivos`). Los aportes no son gasto: Egresos no cambia. Sin migración.
- **Tarjeta azul de Inicio**: Ingresos y Egresos quedan como estaban, y abajo una fila angosta "Puesto en objetivos" (o "Retirado de objetivos") que lleva a Objetivos; solo aparece si ese mes hubo aportes. La cifra de "Te queda" bajó un tamaño.
- **Dar por terminado un objetivo**: `CUMPLIDO` se puede marcar en cualquier momento, aunque no se haya llegado a la meta o no tenga meta (antes exigía el 100 % con `OBJETIVO_INCOMPLETO`). Botón "Dar por terminado" con confirmación en el detalle; la web muestra "Cumplido" si llegó a la meta y "Terminado" si no. Se puede volver a activar.
- **Publicar la web desde GitHub** (pedido de Elías): workflow manual `publicar-web.yml`, que solo corre cuando se dispara a mano desde `main`. El deploy automático sigue apagado. Secrets necesarios en `docs/DEPLOY.md`.
- **Marca solo en Inicio, al lado del saludo** (pedido de Elías, 12/12/2026): en el celular, el "EC EFE CAPITAL" pasó de su propia fila a la derecha de "Hola, …" (prop `marca` de `Pagina`). En las demás pantallas no va: le quitaba lugar al título (en Tarjetas se cortaba).
- **Ahorro previo en objetivos** (pedido de Elías, 12/12/2026): un aporte puede ser plata que ya estaba ahorrada (`ahorroPrevio`, columna nueva con default `false`, migración `aporte_ahorro_previo`). Suma al objetivo, pero no a lo puesto en el mes, así no baja "Te queda". Se carga con "¿Ya tenés algo ahorrado?" al crear el objetivo, con la casilla "Ya lo tenía ahorrado de antes" al aportar, o tocando un aporte ya cargado (`PATCH /objetivos/:id/aportes/:aporteId`). Tampoco cuenta para el ritmo.
- **Tarjeta de objetivo con lo aportado del mes** (pedido de Elías, 12/12/2026): si ya hubo aportes en el mes (sin contar el ahorro previo), en vez de "Este mes te toca $X" dice "Este mes aportaste el N % de lo estimado" (puede pasar de 100 %). `GET /objetivos` devuelve `aportadoEsteMes` (agregado en SQL); el porcentaje sale de `porcentajeAportado` en `@efe/shared/objetivos`. Sin migración.

### Recordatorios push (12/12/2026, pedido de Elías)

- **Tres avisos** por Firebase Cloud Messaging (detalle en ARCHITECTURE §8 "Recordatorios push"): a las 21 si ese día no cargaste gastos (los de recurrencias no cuentan; las compras con tarjeta sí), el día 5 a las 10 si no hay ingresos del mes, y a las 10 del día siguiente a cargar los ingresos, una vez por mes, si hay objetivos activos ("Tus objetivos de {mes}", abre Objetivos).
- **Permiso solo a pedido**: tarjeta "¿Te avisamos?" en Inicio (se va con "Ahora no") y sección "Recordatorios" en Perfil, con el estado del dispositivo y un interruptor por aviso. En iPhone pide agregar la app a la pantalla de inicio.
- **Datos**: migración `recordatorios_push` (tabla nueva `dispositivos_push` y cuatro columnas nuevas en `usuarios` con default; no toca datos existentes). Endpoints `POST/DELETE /me/dispositivos`; `PATCH /me` acepta las tres preferencias.
- **Jobs** `recordatorio-gastos` (00:00 UTC) y `recordatorios-matutinos` (13:00 UTC) en `jobs.yml`. Tests: e2e `recordatorios.e2e-spec.ts` (reglas de cada aviso, tokens inválidos, aislamiento) y `inicioDelDia` en `@efe/shared/fechas`.
- **Para activarlo**: secrets `VITE_FIREBASE_MESSAGING_SENDER_ID` y `VITE_FIREBASE_VAPID_KEY` (ver `docs/DEPLOY.md`) y volver a publicar la web.


### Formularios que no pierden lo escrito al cambiar de pestaña (15/12/2026, pedido de Elías)

- **Admin, "Objetivos de Inversión" del cliente**: el editor de texto con formato registraba sus eventos una sola vez y se quedaba con el valor del primer render. Al volver a la pestaña el navegador le devuelve el foco, y ese `focus` reemplazaba el contenido por un párrafo vacío (pasaba también al usar la barra de formato). Ahora es `components/RichTextEditor.tsx`: eventos de React, placeholder por CSS (`data-placeholder`) y el valor externo solo se vuelca al DOM cuando cambia desde afuera. Tests en `RichTextEditor.test.tsx`.
- **Admin, editar cliente entrando directo por URL**: el formulario quedaba vacío si los clientes llegaban después que la pantalla. Ahora se precarga una sola vez cuando aparece el cliente, igual que `BrokerForm`.
- **Web**: al volver a la pestaña React Query actualiza los datos; si esa actualización fallaba (por ejemplo, la API despertando), la pantalla se cambiaba por el error aunque ya hubiera datos, y se cerraba el panel o la carga rápida que estaba abierta. Ahora el error de carga solo se muestra cuando no hay datos todavía (objetivos, categorías, tarjetas, resumen de tarjeta, cuotas, recurrentes, Inicio y carga rápida).
- Revisados sin cambios: el resto de los formularios del admin (brokers, facturas, planes, servicios, indicadores, plan de usuario) y los paneles de la web guardan lo escrito en estado propio que no se reinicia al actualizar datos.

### Admin: eliminar un cliente definitivamente (15/12/2026, pedido de Elías)

- **Desde la edición del cliente**: tarjeta "Eliminar cliente" al pie de `ClientForm`. Abre una confirmación (`EliminarClienteDialog`) que lista lo que se borra (datos, notas, suscripción, mensajes, documentos compartidos solo con ese cliente), avisa que no se puede volver atrás y pide escribir `ELIMINAR`. Deshabilitar sigue siendo la opción normal.
- **Qué borra** (`eliminarCliente` en el store, Firestore): sus mensajes, los documentos compartidos solo con ese cliente (y su archivo en Storage); de los compartidos con otros lo saca de la lista. El doc del cliente se borra al final. **Las facturas no se tocan** (son comprobantes fiscales en Faktia/ARCA).
- Sin cambios en la API ni en el esquema de la base: los clientes del admin siguen en Firestore hasta la Fase 11. Tests: `src/lib/clientes.test.ts` (primer test del admin).

### Login con Google en el celular con el dominio propio (15/12/2026, pedido de Elías)

- **Problema**: en `app.efecapital.com.ar`, el login con Google del celular (redirect) volvía a la pantalla de login. El `authDomain` era `efecapitaladmin.firebaseapp.com`, otro sitio, y Safari y Chrome nuevo bloquean ese almacenamiento como de terceros (el pendiente anotado en 1.6).
- **Arreglo**: `src/lib/firebase.ts` usa como `authDomain` el propio `app.efecapital.com.ar` cuando la web se abre desde ahí (Firebase Hosting sirve `/__/auth/` en ese dominio; el service worker ya excluye `/__/`). En localhost y otros dominios sigue `VITE_FIREBASE_AUTH_DOMAIN`. CSP (report-only): `frame-src` suma `'self'`.
- **Requisitos en consola**: URI de redirección `https://app.efecapital.com.ar/__/auth/handler` en el cliente OAuth web de Google Cloud, y el dominio en Firebase Auth → Dominios autorizados. La API necesita `https://app.efecapital.com.ar` en `CORS_ORIGINS` (Render).


### `pnpm dev` fallaba con EPERM en Windows (17/12/2026)

- **Problema**: turbo corría a la vez `@efe/shared#build` (por el `^build` de api y web) y `@efe/shared#dev` (`tsup --watch`); los dos limpiaban `dist/` y en Windows borrar archivos abiertos por el otro fallaba con `EPERM: unlink`.
- **Arreglo**: `turbo.json` hace que `@efe/shared#dev` espere a su propio `build`, y `tsup.config.ts` no limpia `dist/` en `--watch` (la API y Vite lo están leyendo).

### Admin: el menú lateral no se contrae al hacer clic afuera (17/12/2026, pedido de Elías)

- `Sidebar.tsx`: se sacó el cierre al hacer clic fuera del menú en desktop. Se contrae o expande solo con su botón y recuerda el estado en `localStorage` (`efe-admin-sidebar-collapsed`).

### Admin: menú sin "En desarrollo", Mensajes oculto e Informes siempre visible (17/12/2026, pedido de Elías)

- Se sacó el switch "En desarrollo" del menú lateral. Mensajes queda siempre oculto (constante `MOSTRAR_MENSAJES` en `stores/previewStore.ts`); Informes se muestra siempre, sin etiqueta "Beta", y sus rutas ya no redirigen.
- El scroll del menú lateral es fino, del color del menú y aparece solo al pasar el mouse.

### Admin: Dashboard en construcción (17/12/2026, pedido de Elías)

- El Dashboard del admin se va a rehacer completo. Por ahora `pages/Index.tsx` muestra solo un aviso de "Estamos rehaciendo el Dashboard". La versión anterior queda en `git show e329335:apps/admin/src/pages/Index.tsx`.

### Admin: sección Plataforma, menú por grupos y accesos en el Dashboard (17/12/2026, pedido de Elías)

- Se borraron las pantallas Métricas, Indicadores y Auditoría ("no suman nada"). Los endpoints de la API quedan.
- Nueva sección **Plataforma** (`/platform`) con submenú lateral propio: Usuarios y Comentarios de la app web. `/platform-users` y `/comments` redirigen.
- El menú lateral va por grupos con título (Cartera, Facturación, Contenido, App) en lugar del rótulo "Menú".
- Dashboard: tres accesos grandes (Facturar → Facturación mensual, Crear informe → Informes, Plataforma), sin el aviso de construcción.

### Admin: encabezados en la barra superior, acciones en la tarjeta y pantallas vacías (17/12/2026, pedido de Elías)

- Sin títulos grandes: el breadcrumb va en letra normal en la barra superior (en móvil, arriba del contenido). Sin descripciones de pantalla (queda la del emisor en Facturación mensual).
- Los botones de crear y demás acciones del listado van adentro de la tarjeta; se sacaron los títulos de tarjeta que repetían la pantalla ("Brokers (3)"). Informes: "Ver historial" en la tarjeta del formulario.
- `PantallaVacia`: sin registros, solo el aviso centrado con su botón en Clientes, Brokers, Planes, Servicios y Facturas.
- Web: `testTimeout` de 15 s (en CI el test de registro pasaba los 5 s y fallaba de a ratos).

### Informes (Etapa 2, primera versión, 17/12/2026, pedido de Elías)
- 18/12/2026, pedido de Elías ("más intuitivo y fácil para cualquier persona de cualquier edad"): el filtro de la web dejó de ser chips con scroll horizontal. Ahora es un botón grande con el tema elegido que abre un Panel con todos los temas (uno por renglón, con ícono). Si no hay informes publicados, el filtro no se muestra.

- **Una sola sección Informes** ("unificar todo"): Flor escribe los informes en el admin y los usuarios los leen en la web. La pantalla vieja de documentos PDF para clientes de asesoramiento (`pages/Reports.tsx`, `pages/ReportsHistory.tsx`, Firestore) **queda sin ruta y fuera del menú por ahora** ("lo de clientes de asesoramiento lo vamos a omitir por ahora"). No se borró su código ni sus datos; `/reports/history` redirige a `/reports`.
- **Base:** tabla nueva `informes` (migración `20261217192016_informes`, solo agrega: dos enums y una tabla). `publicadoEn` vacío = borrador. 8 categorías fijas (`CATEGORIAS_INFORME` en `@efe/shared/schemas`). Acceso `TODOS` (feature `informes`, plan Gratis) o `PREMIUM` (feature `informes_exclusivos`).
- **API** (`modules/informes`): `GET /informes` (publicados, filtro `categoria`, cursor) y `GET /informes/:slug`; a quien no tiene Premium, un informe Premium le llega con `bloqueado: true` y sin cuerpo. Admin: `GET/POST /admin/informes`, `GET/PUT/DELETE /admin/informes/:id`, `PUT /admin/informes/:id/publicacion`. El slug sale del título al crear y no cambia al editar. Despublicar y volver a publicar conserva la fecha original.
- **Admin:** lista con filtros por categoría y estado, vista previa en panel, publicar/despublicar/eliminar con confirmación. Editor en su propia página (`/reports/new`, `/reports/:id/edit`) con pestañas Escribir / Vista previa y el botón "Usar la estructura sugerida" (qué está pasando, por qué, qué variables mirar, consecuencias, cómo puede afectar a tus inversiones).
- **Web:** "Más" → **Informes** (`/mas/informes`): filtro por categoría (queda en la URL), tarjetas con categoría, fecha y marca Premium, "Ver más informes". Detalle `/mas/informes/:slug` con el cuerpo en Markdown y una aclaración al pie de que no es una recomendación de inversión. Un informe Premium bloqueado muestra solo el resumen.
- **Dependencias nuevas** (admin y web): `react-markdown` + `remark-gfm`, para mostrar el cuerpo en Markdown con tablas y links. Se eligió `react-markdown` porque no interpreta HTML crudo (no hace falta sanitizar) y es la opción más usada; `remark-gfm` agrega tablas, que la estructura sugerida usa. En la web se cargan solo al abrir un informe (~50 kB gzip). El `Markdown` propio de los textos legales queda como estaba.
- **Para después:** páginas públicas con SSR para SEO, envío por mail, resumen automático, imágenes en el cuerpo.

### Analizador de obligaciones negociables (Etapa 3, módulos 2 y 3, primera versión, 18/12/2026, pedido de Elías)

- Siguiente paso del orden del 17/12 (admin, informes, renta fija). Fuera de esta versión: Mi cartera de ON, alertas, carteras modelo y test de perfil (van con las carteras), historial de precios en la web, ingesta automática.
- **Base:** migración `20261218120000_obligaciones_negociables`, **solo agrega** 5 enums y 4 tablas (`emisores`, `obligaciones_negociables`, `flujos_on`, `precios_on`). No toca datos existentes.
- **Cálculos** en `@efe/shared/renta-fija` con tests: días entre fechas, cronograma (`armarCronograma`), valor residual, intereses corridos, valor técnico, paridad, TIR (bisección, efectiva anual act/365), duration Macaulay y modificada, `analizarON`, `calcularInversion`, `totalFlujo`, `formatearDecimal` y `leerPreciosPegados`. Todo por cada 100 de VN original; las ON en dólares y dólar linked se analizan en dólares.
- **API** (`modules/obligaciones`): `GET /ons` y `GET /ons/:ticker` con `@RequiresFeature('analizador_on')` (Premium); admin `/admin/emisores` y `/admin/ons` con precios de a uno y en lote. e2e en `test/obligaciones.e2e-spec.ts`.
- **Admin:** Contenido → **Obligaciones** (`/bonds`) y **Emisores** (`/issuers`). Emisores con semáforo, criterio y fecha del análisis. ONs con ficha, cronograma editable (y "Armar cronograma" para tasa fija con cuotas iguales), publicar/sacar de la web y precios. **Pegar precios:** se pega la tabla copiada de IOL o PPI, se ve el resumen (qué se actualiza con el precio anterior, qué no tuvo operaciones, qué no estaba en la tabla, cuáles van a mano, y una marca "Revisar" si el precio en dólares parece fuera de rango) y se guarda todo junto.
- **Web:** Más → **Obligaciones negociables** (`/mas/ons`). Sin el plan Premium, aviso de qué incluye (no pide datos a la API). Con el plan: filtro por moneda y orden (TIR, vencimiento, duration) en la URL, curva de rendimientos (TIR vs duration modificada, una moneda por vez, puntos con el color del semáforo; recharts, se carga aparte), tarjetas con TIR, semáforo, plazo, duration y precio con su fecha, y hasta 3 para comparar (`/mas/ons/comparar?t=A,B`). Ficha (`/mas/ons/:ticker`): emisor con semáforo, criterio y fecha; TIR, duration, paridad, valor técnico y próximo pago al último precio; ficha técnica; **calculadora** (precio, VN y fecha de compra → pagás, cobrás, diferencia, TIR y cada cobro) con los supuestos a la vista y la explicación de qué pasa si cambia el precio (sin decir nunca que el precio no afecta el resultado); cronograma con los pagos ya hechos escondidos.
- **Educación contextual (módulo 3):** cada término (TIR, duration, paridad, valor técnico, VN, semáforo, ley, cupón, amortización, curva) abre su explicación en un panel. Consejos según lo que se mira: TIR en dólares de 10% o más, vencimiento a más de 3 años, concentración en una empresa, comparación de ONs en monedas distintas. Aclaración de que no es una recomendación en cada pantalla.
- **Para cargar:** Flor tiene que dar de alta emisores, ONs con su cronograma y precios antes de publicar.

### ONs precargadas y lo del Excel de Flor (18/12/2026, pedido de Elías)

- Elías: "No quiero cargar una por una cada ON desde el admin. Quiero que ya estén cargadas todas y solo que pueda editarlas y actualizar sus cotizaciones." Eligió solo dólares, las ~110 de una, y replicar lo que Flor hace a mano en su Excel.
- **Base:** migración `20261218160000_ons_precargadas`, **no destructiva**: enum `MonedaPagoON` (MEP, CCL) y columnas `monedaPago`, `enMonitor`, `revisar`, `origenDatos` en `obligaciones_negociables`; `fechaEmision` pasa a ser opcional (las ONs precargadas no la traen; los intereses corridos salen del pago anterior).
- **Carga inicial:** `apps/api/prisma/datos/ons-usd.json` (112 ONs en dólares de 44 emisores, flujos cada 100 VN original) y `pnpm cargar:ons` (dry-run; `--ejecutar` escribe; `--precios` agrega un precio de prueba, solo desarrollo). Crea solo lo que falta y no pisa lo editado. Fuente: Excel de Flor (hoja Dato PPI para la ficha, calificación, ley, moneda de pago y lámina; Calculo TIRs para los cronogramas). Los cronogramas se regeneraron con un mismo criterio (fechas hacia atrás desde el vencimiento, interés = tasa/frecuencia × valor residual) y se verificaron contra el reporte de ON de Criteria (2T2026), el informe de calificación de Scania Clase 3 y la duration y TIR de PPI. Cada ON guarda en `origenDatos` de dónde sale cada dato y qué falta confirmar; las dudosas quedan con `revisar` (53) y PECND sin publicar.
- **Cálculos nuevos** en `@efe/shared/renta-fija` (`cartera.ts`, con tests): mínima inversión, grupo de calificación, meses de pago y calendario de cobros.
- **API:** `GET /ons/calendario?monitor=true|false` (Premium): pagos de los próximos 12 meses por mes. La lista suma `monedaPago`, `enMonitor` y `mesesPago`; `revisar` y `origenDatos` solo los ve el admin.
- **Web:** en ONs, vista Todas / Monitor EFE, filtro por moneda de pago y por grupo de calificación, tarjeta con moneda de pago, mínima inversión y meses de pago; ficha con "Se cobra en", "Paga en" y mínima inversión; **Calendario de cobros** (`/mas/ons/calendario`). Glosario: dólar MEP o cable, mínima inversión, monitor (aclara que no es una recomendación) y calendario.
- **Admin:** editor con emisión opcional, "Se cobra en", "En el monitor", "Para revisar" y "De dónde salen los datos"; lista con marcas Monitor y Revisar y filtros por esas dos.
- **Para después:** rescate anticipado, monto en circulación, ONs por emitir, ONs en pesos.

### Ayudas, motivos de revisión, modales fijos y aviso de pagos por mail (21/12/2026, pedidos de Elías)

- **Ayudas en todo el admin (como en Faktia):** `components/AyudaGlobal` (cartel único al pasar el mouse por cualquier elemento con `data-tooltip` o por un botón que es solo un ícono; en el celular, al tocar lo marcado con `data-tooltip-toque`) y `components/Ayuda` (el "?" que abre una explicación). Cada pantalla tiene su "?" al lado del breadcrumb (`PageHeader` con `ayuda`) y los campos que no se explican solos tienen el suyo. Textos en `lib/ayudas.ts`, pensados para Flor.
- **Marcas Revisar y Monitor** del listado de ONs: explican qué significan al pasar el mouse o al tocarlas.
- **Motivo de revisión separado del origen:** columna nueva `motivoRevision` (migración `20261221140000_ons_motivo_revision`, solo agrega). La ficha muestra "Para revisar" (qué confirmar, en palabras simples) y "De dónde salen los datos" por separado; el editor tiene el campo "Qué hay que revisar". Las 53 ONs marcadas tienen el texto reescrito en `ons-usd.json`.
- **Modales y paneles (regla de Elías para todo EFE):** barra de arriba fija con título y X, barra de abajo fija con los botones y solo el medio con scroll. Admin: `DialogBody`/`DialogForm`, `SheetBody`/`SheetForm`, `AlertDialogBody` (las confirmaciones también tienen X), aplicados en todos los modales y paneles. Web: el `Panel` ya tenía la barra de arriba; los formularios llevan el botón principal en `PieFijo` y la `Confirmacion` suma la X.
- **Aviso de pagos por mail:** job `avisos-ons` (días hábiles 9 h) con Resend. Cálculo en `@efe/shared/renta-fija` (`pagosProximos`, con tests) y e2e en `test/avisos-pagos.e2e-spec.ts`. Para que salgan los mails hace falta cargar `RESEND_API_KEY` en Render y verificar el dominio del remitente en Resend.



### Filtros sin botón Buscar (21/12/2026, regla de Elías para todo EFE)

- **Admin:** ONs, Emisores, Clientes, Planes, Facturas, Comentarios, Informes y Usuarios filtran solos con `hooks/useAplicarSolo` (listas al toque, texto a los 350 ms). Se sacó el botón y su columna de la grilla.
- **Web:** el panel Filtrar de Movimientos aplica mientras está abierto; abajo quedan "Limpiar" y "Listo".
- **Mail de pagos:** usa la cuenta de Resend de CapassoTech (solo variables en Render, sin cambio de código).

### Pagos de las ONs tal cual el Excel de Flor (21/12/2026, pedido de Elías)

- **Qué pasaba:** IRCPO mostraba un pago del 30/09/2026 que no está en el Excel. La carga agregaba a cada ON el último cupón cobrado (para los intereses corridos), armaba las fechas desde el vencimiento de PPI y recalculaba las rentas; del Excel solo tomaba las amortizaciones.
- **Ahora:** las 55 ONs de Calculo TIRs llevan sus pagos copiados del Excel (fechas, renta y amortización) y ninguna ON guarda pagos ya cobrados. Valor residual = amortizaciones pendientes; intereses corridos con la frecuencia si falta el pago anterior; cálculo a hoy + 1 (liquidación 24 h). Se dejan de marcar para revisar las que solo lo estaban por las cuotas pasadas armadas o por fechas que ahora salen del Excel (41 quedan para revisar).

### Health check sin consultar la base (23/12/2026, pedido de Elías)

- **Qué pasaba:** `/health` hacía `SELECT 1` y Render lo llama cada pocos segundos: Neon no se suspendía nunca y facturaba cómputo las 24 horas.
- **Ahora:** `GET /health` responde sin tocar la base; `GET /health/db` informa también la base (503 si no responde) y es solo para controles manuales (lo usa `scripts/smoke.ts`).
- **Plan de Render:** `render.yaml` pasa de `free` a `0.5c-512mb`, el que ya usa `efe-api`, para que el Blueprint no lo baje a Free.

### ONs más simples y pensadas para el celular (25/12/2026, pedido de Elías)

- **Qué pasaba:** en el celular la sección arrancaba con cuatro filas de filtros, la curva era ilegible (etiquetas encimadas y dos ONs con rendimiento negativo que aplastaban la escala) y la jerga (TIR, duration, MEP/cable, calificación) no se explicaba a primera vista.
- **Listado:** buscador (empresa o ticker, sin importar tildes) y un botón Filtrar que abre una hoja con qué ONs ver, moneda, en qué dólar cobrás, calificación y orden; cada toque se aplica solo y los filtros activos quedan como chips con X. Tarjetas con la empresa primero, el rendimiento grande con "por año", semáforo, plazo y meses de pago. La duration y la mínima inversión pasan a la ficha.
- **Gráfico:** se abre aparte ("Ver en un gráfico"), por años hasta el vencimiento en vez de duration, sin etiquetas sobre los puntos (se toca uno y abajo dice cuál es, con botón a la ficha) y sin las ONs en dólares que rinden menos de 0 % o más de 20 % (se avisa cuántas quedan afuera; siguen en la lista).
- **Ficha:** arriba la empresa y cuánto rendiría por año explicado en una frase; después vence, próximo pago, cada cuánto paga y en qué dólar; el semáforo con la calificación; los consejos juntos; la calculadora (supuestos a un toque); el cronograma como lista; y los datos técnicos (duration, paridad, valor técnico, ley, tasa, lámina) en "Más datos de la ON".

### Precios de ONs automáticos (27/12/2026, pedido de Elías)

- **Fuente enchufable:** `FuentePreciosON` (`apps/api/src/modules/obligaciones/precios/fuente-precios.ts`), elegida en `crear-fuente.ts`. Hoy es la tabla pública de IOL (ver abajo).
- **Job `precios-ons`:** cada 20 min en días hábiles (GitHub Actions). La API decide: interruptor prendido, de 10:30 a 17:30 y día de rueda de BYMA (feriados 2026 y 1/1/2027 en `DIAS_SIN_RUEDA`; hay que sumar los de 2027 cuando BYMA los publique). Guarda el precio del día con la fuente como origen y descarta precios de ONs en dólares fuera de 20 a 300. Dólar linked sigue a mano.
- **Registro de actualizaciones:** tabla `actualizaciones_precios_on` (automáticas y manuales, con estado OK / SIN_DATOS / ERROR) e interruptor en `config_precios_on`. `precios_on.actualizadoEn` nuevo: ante dos precios del mismo día gana el más reciente (manual o automático). Las automáticas se guardan 30 días. Migración `20261227120000_precios_ons_automaticos` (solo agrega; registra la última carga manual existente como primera actualización).
- **Admin:** tarjeta arriba del listado de ONs con el interruptor, "Actualizar ahora", la última actualización y el aviso si el último intento automático falló. La ficha de la ON muestra fuente y hora de cada precio. Borrar el precio de un día borra el manual y el automático.
- **Web:** el listado muestra "Precios actualizados hoy a las 14:20" y la ficha la hora del precio. La lista y esa línea se vuelven a pedir cada 5 minutos.
- **Traer de IOL (pedido de Elías del 27/12, como ayuda al pegado manual):** en Pegar precios, el botón Traer de IOL hace que la API baje la tabla pública de ONs de IOL (sin login, la misma que se copia a mano; `GET /admin/ons/precios/iol`, `precios/iol.ts`) y la lee igual que una pegada: se ve el resumen y se guarda solo al confirmar. Si IOL no responde o cambia la página, avisa con un error claro. La misma tabla es la fuente del job automático, fija en el código por ahora (pedido de Elías): el interruptor del admin arranca apagado.


### Web más visual, con la ayuda a un toque (27/12/2026, pedido de Elías)

- **Regla para toda la web:** nada de párrafos explicativos fijos. La explicación queda detrás de un "?" que abre un panel (`components/Ayuda.tsx`: `Ayuda`, `Parrafos`, `AvisoLegal`). `Pagina` acepta `ayuda` y pone el "?" junto al título.
- **ONs:** la intro del listado, del calendario y del comparador pasan al "?" del encabezado. Tarjetas con el semáforo como punto al lado del ticker, chips con plazo y meses de pago, el precio con ícono y la hora de los precios arriba de la lista. El orden elegido queda como chip. La ficha muestra rendimiento grande, chips de precio y hora, el criterio del semáforo plegado en "Por qué" y los consejos como filas de una línea que se tocan para leer la explicación. La calculadora suma una barra intereses/capital y los supuestos se abren en un panel. El aviso legal queda en una línea que se toca.
- **Resto:** intro de Informes al "?", aviso legal compacto en el informe, Premium del analizador como chips con íconos, "¿Cómo venís?" del objetivo en tiles con números, y ayudas "?" en ahorro previo, fondo de emergencias, fechas de tarjetas, ordenar categorías y recordatorios.
- **Admin (28/12, "el admin también"):** los textos explicativos que quedaban fijos pasan a "?": diálogo de servicio, facturación mensual (comisiones y suscripciones), datos fiscales del broker, monitor y Para revisar de la ON, cronograma, semáforo del emisor, actualizar precio y asignar clientes de planes, y Pegar precios. Se mantienen los avisos que importan (emitir en ARCA, ambiente de prueba, borrar).

### Cada página arranca arriba (28/12/2026, pedido de Elías)

- **Qué pasaba:** al entrar a otra página de la web (por ejemplo Comparar ONs desde el listado) quedaba el scroll de la página anterior.
- **Ahora:** la ruta raíz (`apps/web/src/app/Raiz.tsx`) vuelve el scroll a 0,0 cada vez que cambia la ruta por un link, un botón o `navigate`. Volver atrás o adelante sigue con la restauración del navegador y los filtros que solo cambian la query no hacen saltar la página.
- **Admin (también pedido de Elías):** el scroll está en el `<main>` del Layout, no en la ventana, así que el navegador no lo maneja. `useArribaAlCambiarDePagina` (`apps/admin/src/hooks/`) lo pone arriba en cada página nueva, lo deja igual si solo cambian los filtros y, al volver atrás o adelante, lo vuelve a donde estaba esa pantalla.

### Producción solo con control de gastos y entorno de QA (28/12/2026, pedido de Elías)

- **Por qué:** dos clientes reales empiezan a usar la app y por ahora solo se muestra el control de gastos.
- **Web:** Informes y ONs se ven solo en desarrollo y en QA (`VITE_ENTORNO=qa`, `apps/web/src/lib/secciones.ts`). En producción no aparecen en "Más" y sus rutas no existen. El admin no cambia.
- **QA desde `develop`:** workflow "Publicar QA" (web al sitio `efe-web-qa`, que crea si falta), contra la API y la base de producción (pedido de Elías). La API acepta ese origen (`ORIGENES_QA`). CI también en `develop`. `main` = producción. Detalle en `docs/QA.md`.

### Listado de ONs como la tabla de referencia (28/12/2026, pedido de Elías)

- **Qué pidió:** que el listado se parezca a su captura, sin precio, variación ni interés; con vencimiento, ley y pago (ley, pago, frecuencia, lámina mínima), volumen operado con etiqueta de liquidez, TIR, paridad con etiqueta y calificación. Que toda la fila abra el detalle, en el admin y en la app, y que el admin muestre la TIR en vez del último precio.
- **Volumen operado:** columna nueva `precios_on.montoOperado` (migración `20261228160000_precios_on_monto_operado`). La llenan la actualización automática de IOL y "Traer de IOL" (columna "Monto Operado" de la tabla). Pegada a mano desde el navegador el encabezado viene partido y no se lee; si la tabla pegada no trae monto, queda el que había.
- **Etiquetas:** `@efe/shared/renta-fija` (`niveles.ts`). Paridad: menos de 100 baja, de 100 a 103 a la par, más de 103 alta. Liquidez en dólares con los cortes que eligió Elías el 28/12 (menos de USD 10.000 baja, de USD 10.000 a USD 40.000 media, más de USD 40.000 alta), salidos de repartir en tercios el volumen de un día: revisarlos con más días. Están en `CORTES_LIQUIDEZ_USD`.
- **App:** cada fila con barra del semáforo, ticker y empresa, TIR grande, vencimiento, ley y pago, etiquetas de paridad y liquidez, calificación y Comparar. Filtros nuevos de paridad, liquidez y ley; orden por paridad y por volumen. La ficha muestra las etiquetas y la ley y pago a la vista.
- **Admin:** tabla con ticker y emisor, vencimiento, ley y pago, calificación, volumen, TIR y paridad (ordena por TIR de mayor a menor), sin el último precio. Toda la fila (o la tarjeta en el celular) abre el detalle; los botones de acciones no.
- **Ajustes del 28/12 (Elías):** en el admin el estado ya no es columna: es una franja de color al costado de la fila (verde publicada, gris borrador, roja vencida) con su explicación al pasar el mouse o tocarla. Los filtros son una fila de botones desplegables como en la captura: Ticker, Emisora, Sector, Legislación, Interés, TIR, Paridad (con atajos baja, a la par y alta), Vencimiento (años) y Estado. El menú lateral dice "ONs".

### Filtros de botones y tablas compactas en todo el admin (28/12/2026, pedido de Elías)

- **Filtros:** todas las listas del admin (ONs, Emisores, Informes, Comentarios, Usuarios, Clientes, Facturas y Planes) usan la misma barra "Filtrar por:" con un botón desplegable por filtro (`components/filtros/BarraFiltros.tsx`): el botón muestra lo elegido y una X para sacarlo, y "Limpiar" borra todo. Se aplican solos, como antes. Se van los chips de "filtros aplicados".
- **Tablas:** filas más bajas (`TableCell` px-3 py-2, encabezado h-10), números que no se parten de su unidad y botones de acciones de 28 px y más juntos (`.tabla-admin` en `index.css`), para que entren sin scroll de costado.

## Liquidez en dólares y en pesos, detalle de ON y barras fijas (28/12/2026)

- `precios_on.montoOperadoPesos` (migración 20261228170000): volumen de la especie en pesos de la misma ON (YMCXO para YMCXD). Lo guardan la actualización automática de IOL y "Pegar precios" cuando la tabla trae la columna Monto Operado.
- Cortes de liquidez de Flor, en un solo lugar (`CORTES_LIQUIDEZ_USD` y `CORTES_LIQUIDEZ_ARS` en packages/shared/src/renta-fija/niveles.ts). Dólares: baja < USD 250.000, media hasta USD 1.000.000, alta más. Pesos: baja < $ 10 M, media hasta $ 50 M, alta más. Reemplazan los de tercios (10.000/40.000).
- Admin: la columna "Volumen operado" pasa a "Liquidez", con dos etiquetas chicas (USD y $) y el volumen en el tooltip. El detalle de la ON se rearmó en bloques: datos clave (TIR, paridad, precio, duration), liquidez con el volumen en cada moneda, ficha, cronograma, notas y "De dónde salen los datos" plegado. Ya no se ve "Sin clasificar" en el listado.
- Admin: la barra de filtros queda fija arriba al bajar en todas las listas (`FiltrosFijos`), y los encabezados de las tablas quedan fijos debajo (desktop, `--alto-filtros`). En ONs, precios automáticos, "Pegar precios" y "Nueva ON" van en una sola línea arriba de los filtros.
- Web: el listado muestra "Liquidez USD" y "Liquidez $" sin el número; la ficha muestra cada liquidez con su volumen. El filtro de liquidez es en dólares.
- Admin: cada lista lleva sus botones (Nuevo emisor, Nuevo cliente, etc.) en la misma barra fija que los filtros (`FiltrosFijos acciones`).
- Web: buscador, filtros y chips quedan fijos al bajar, debajo del título (`BarraFija` en components/Pantallas.tsx; `Pagina` mide el título en `--alto-encabezado`). En ONs, Movimientos (mes y filtros) e Informes (tema).
- Liquidez con sub-encabezados ARS y USD (admin: debajo del título de la columna; app: un grupo "Liquidez" con las dos monedas), y en cada etiqueta solo el nivel.
- Curva de rendimientos en página propia (`/mas/ons/curva`, antes un modal): eje X duration modificada, eje Y TIR, puntos con su ticker, línea de tendencia y = a + b·ln(x) por mínimos cuadrados (`regresionLogaritmica` en packages/shared/src/renta-fija/curva.ts), TIR máxima y mínima, ocultar ONs con el ojo y sumar otras (quedan en la dirección: `?sumar=` y `?ocultar=`).
- ONs principales de la curva: marca `enCurvaPrincipal` por ON (migración 20261228180000), editable en el admin. La migración marca las 30 que pasó Elías el 28/12 (IRCND no está cargada). Si ninguna está marcada, la curva arranca con todas.
- Facturas (admin): la primera página de Faktia se muestra apenas llega y el resto se pide en paralelo; las referencias de clientes también van en paralelo; lo cargado queda 30 min en memoria y se actualiza de fondo. "Abrir Faktia" va a https://app.faktia.com.ar.
- "Abrir Faktia" entra ya logueado: `POST /admin/faktia/acceso` (solo admin) pide a Faktia un token de un solo uso con `FAKTIA_API_KEY` (env de la API, permiso acceso:emitir) para el email del admin y destino /comprobantes. Sin clave abre Faktia sin sesión. Ojo: si el email no existe en la empresa de EFE en Faktia, Faktia lo crea sin contraseña.
- ONs para revisar con ok por campo: columna `obligaciones_negociables.camposRevisar` (FRECUENCIA, AMORTIZACION, CRONOGRAMA, VENCIMIENTO; migración 20261228190000 que los deduce del motivo de revisión). En la edición, cada campo pendiente se marca en amarillo con su tilde "Ok"; con el último ok la ON deja de estar para revisar al guardar.
- Tabla de ONs: emisora chica en gris al lado del ticker; Revisar y Monitor como íconos con tooltip.

## Filtros de varias opciones, calificación y lámina mínima (28/12/2026, pedidos de Elías)

- Admin: los filtros de opciones de todas las listas (ONs, Clientes, Facturas, Planes, Emisores, Informes, Usuarios) dejan tildar varias opciones. `FiltroOpciones` toma `valores: string[]` (vacío = sin filtro) y `entreElegidas` decide si una fila pasa. Quedan de una sola opción, con `FiltroUnaOpcion`: "Activos" de Usuarios (los rangos se incluyen entre sí) y el estado de Comentarios.
- API: `GET /admin/usuarios` acepta varios planes y roles separados por coma (`plan=FREE,PREMIUM`).
- Web (ONs): los grupos del panel de filtros dejan tildar varias, salvo "Qué ONs ver" y "Ordenar por". En la URL van separadas por coma.
- ONs: filtros nuevos por calificación (grupos de `grupoCalificacion`) y por lámina mínima (`grupoLaminaMinima`: 1, más de 1 hasta 1.000, más de 1.000).
- Encabezados fijos de tabla: Clientes, Facturas, Planes, Brokers y Usuarios ya no recortan en desktop. Paridad en dos sub-columnas (% y nivel).
- 29/12 (Elías): filtros de ONs sin "Otra" en legislación ni "Corto plazo" en calificación; lámina mínima con los valores exactos 1, 100, 1.000 y 10.000. Las ONs con otra lámina (50, 1.100, 1.200, 2.000) o calificación de corto plazo no aparecen al filtrar por esos campos.

## ONs en la compu, filtros iguales y curva en el admin (30/12/2026, pedidos de Elías)

- Web: en la compu (≥1024 px) el listado de ONs es una tabla (`TablaONs`): encabezado fijo bajo la barra de búsqueda, una línea por fila, Liquidez ARS|USD y Paridad %|nivel en sub-columnas, Comparar en cada fila. En el celular siguen las tarjetas (`useEsCompu`). `Pagina` acepta `ancho="amplio"`.
- Web: el panel de filtros de ONs tiene los mismos filtros que el admin: emisora (con buscador), sector, legislación, calificación, lámina mínima y rangos de interés, TIR, paridad (con atajos) y vencimiento, más "Qué ONs ver" y "Ordenar por". Se sacaron moneda, dólar de cobro y liquidez. `GET /ons` suma `emisor.sector`.
- Admin: "Curva de rendimientos" en /bonds/curve (botón Curva en ONs), la misma de la web: principales, sumar u ocultar, tendencia logarítmica. `analisisDe` y `vencida` pasaron a components/obligaciones/analisis.ts.
- 30/12 (Elías): el panel de filtros de ONs de la app ya no tiene "Qué ONs ver"; Emisora muestra solo las primeras 4 hasta que se busca (las elegidas siempre); el panel es más ancho en la compu (`Panel ancho="amplio"`). Revisado admin contra app: la app ya muestra todo lo del listado, la ficha y la curva; quedan solo en el admin la marca de curva principal, el estado de publicación, "para revisar" y el origen de los datos.
