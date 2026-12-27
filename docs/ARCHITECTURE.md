# EFE Capital — Plataforma de inteligencia financiera personal

Documento de arquitectura. Fuente de verdad para decisiones técnicas. Si una decisión cambia, se actualiza acá en el mismo PR.

- Producto: ver `Plataforma.pdf` (visión, etapas, módulos, modelo freemium).
- Plan de implementación paso a paso: `docs/PLAN.md`.
- Socios: Elías (tecnología) y Flor (EFE Capital: contenido, asesoramiento, marca).

---

## 1. Principios

1. **Diseñar para el producto completo, construir solo el lanzamiento actual.** Los módulos de etapas futuras tienen lugar previsto (carpetas, enums, permisos), pero no se implementan antes de tiempo.
2. **Monolito modular.** Una API, una base, módulos con límites claros. Nada de microservicios.
3. **Una sola lógica de cálculo.** Todo cálculo financiero (períodos de resumen, cuotas, objetivos, TIR más adelante) vive en `packages/shared` y lo usan API y front.
4. **Plata exacta.** `Decimal` en la base, `string` en JSON, `decimal.js` en código. Nunca `number` para montos. Siempre con moneda.
5. **Permisos por plan desde el día 1.** Cada funcionalidad tiene una *feature* y se habilita por plan.
6. **Datos externos con trazabilidad.** Todo dato de mercado se guarda con fuente, fecha del dato y fecha de obtención.
7. **Costo bajo hasta que haya tracción.** Free tiers donde no afecte la experiencia ni la seguridad de los datos.

---

## 2. Stack

| Capa | Tecnología |
|---|---|
| Monorepo | pnpm workspaces + Turborepo, Node 22 LTS, TypeScript `strict` |
| API | NestJS 11, Prisma 6 (igual que Vialto; Prisma 7 ya salió y mueve las URLs de conexión a `prisma.config.ts`: no migrar hasta que haga falta), PostgreSQL (Neon), `nestjs-zod` (validación + Swagger), pino (logs) |
| Auth | Firebase Authentication (email/contraseña + Google). La API valida el ID token con `firebase-admin` |
| Web (usuarios) | React 18 + Vite + Tailwind + shadcn/ui + TanStack Query + React Router + `vite-plugin-pwa` |
| Admin | El `efecapital-portal-admin` actual, movido a `apps/admin` |
| Validación compartida | zod (schemas en `packages/shared`) |
| Tests | Jest (API, default de Nest) + Vitest (shared, web, admin) |
| Hosting | Render (API), Firebase Hosting multi-sitio (web + admin), Neon (DB) |
| Observabilidad | Sentry (API, web, admin) |
| Facturación | Faktia (ya integrado en el admin) |
| Pagos (Etapa 3) | Mercado Pago, suscripciones (preapproval) + webhooks |
| IA (L1.5 y Etapa 5) | API de modelo detrás de un `AiService` propio (proveedor intercambiable) |

### Firebase

Se **reutiliza el proyecto `efecapitaladmin`** para Auth y Hosting:
- El admin ya autentica ahí y Faktia ya acepta tokens de ese proyecto (federación). Usar otro proyecto obliga a reconfigurar Faktia.
- Hosting multi-sitio: un sitio para `web` y otro para `admin`.
- Cloud Messaging para los recordatorios push (§8).
- Firestore deja de usarse para datos de negocio. Queda permitido solo para tiempo real (chat/notificaciones) si en el futuro hace falta.
- Pendiente cosmético: dominio de auth propio para que el popup de Google no muestre `efecapitaladmin.firebaseapp.com`.

El proyecto `mis-gastos-mes` (app personal de gastos) no se toca; solo se lee una vez para migrar los datos de Elías (Fase 9 del plan).

---

## 3. Estructura del monorepo

```
efe-plataforma/
├── CLAUDE.md
├── docs/
│   ├── ARCHITECTURE.md
│   ├── PLAN.md
│   └── PROGRESS.md            # bitácora: qué paso del plan está hecho
├── apps/
│   ├── api/                   # NestJS
│   ├── web/                   # app de usuarios (PWA)
│   └── admin/                 # back-office (ex efecapital-portal-admin)
├── packages/
│   ├── shared/                # tipos, schemas zod, cálculos, features por plan
│   └── config/                # tsconfig base, eslint, prettier, preset de Tailwind con tokens EFE
├── scripts/                   # deploy de la web, smoke test, archivos prohibidos
│   (la migración única de `gastos` está en apps/api: scripts/migracion-gastos.ts + src/migracion-gastos)
├── .github/workflows/
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

### 3.1 `apps/api`

```
src/
├── main.ts
├── app.module.ts
├── config/                # env validado con zod; falla al arrancar si falta algo
├── prisma/                # PrismaModule + PrismaService
├── common/
│   ├── auth/              # FirebaseAuthGuard, @CurrentUser, @Roles, @RequiresFeature, @Public
│   ├── filters/           # filtro global de errores → { error: { code, message, details } }
│   ├── interceptors/      # auditoría, logging
│   ├── pagination/        # paginación por cursor
│   └── money/             # serialización Decimal → string
├── modules/
│   ├── usuarios/          # /me, onboarding, borrado de cuenta, exportación
│   ├── cuentas/
│   ├── categorias/
│   ├── movimientos/
│   ├── transferencias/
│   ├── recurrencias/
│   ├── tarjetas/          # tarjetas, cierres, compras, cuotas, pagos de resumen
│   ├── objetivos/
│   ├── resumen/           # agregados: resumen mensual, evolución, distribución
│   ├── indicadores/       # proveedores externos + ingesta + consulta
│   ├── auditoria/
│   ├── admin/             # endpoints de back-office (rol ADMIN)
│   ├── jobs/              # endpoints internos disparados por cron
│   ├── perfil-inversor/   # L1.5
│   ├── asesoramiento/     # Fase 11: clientes, brokers, planes (migrado del admin)
│   ├── informes/          # Etapa 2: informes de EFE (editor en el admin, lectura en la web)
│   ├── obligaciones/      # Etapa 3: analizador de ON (emisores, ON, cronograma, precios)
│   ├── contenido/         # Etapa 2: educación  (vacío hasta entonces)
│   ├── suscripciones/     # Etapa 3: Mercado Pago          (vacío hasta entonces)
│   └── inversiones/       # Etapa 3: carteras modelo       (vacío hasta entonces)
└── test/                  # e2e
```

Cada módulo: `*.module.ts`, `*.controller.ts`, `*.service.ts`, `dto/` (creados desde los schemas zod de `shared` con `createZodDto`), `*.spec.ts`.

Reglas de la API:
- Todo endpoint es privado salvo los marcados `@Public()`.
- Toda consulta filtra por `usuarioId` del token. Nunca se recibe `usuarioId` por body/query (salvo endpoints admin).
- Las respuestas devuelven montos como `string` con 2 decimales.
- Fechas de negocio (fecha de un gasto) como `YYYY-MM-DD`; períodos como `YYYY-MM`; timestamps en ISO UTC.
- Errores con código estable (`CUENTA_CON_MOVIMIENTOS`, `FEATURE_NO_INCLUIDA`, etc.).

### 3.2 `apps/web`

```
src/
├── app/                   # router, providers (QueryClient, Auth), layout
├── features/
│   ├── auth/              # login, registro, recuperar contraseña
│   ├── onboarding/
│   ├── dashboard/
│   ├── movimientos/       # lista, carga rápida (botón "+"), transferencias
│   ├── recurrencias/      # Más → Ingresos y egresos fijos
│   ├── cuentas/
│   ├── categorias/
│   ├── tarjetas/          # listado, resumen, compra (desde el "+"), próximas cuotas
│   ├── objetivos/
│   ├── indicadores/
│   └── perfil/            # datos de la cuenta, exportar, eliminar cuenta
├── components/ui/         # shadcn
├── components/            # compartidos (MoneyInput, MonthNavigator, CurrencyAmount…)
└── lib/                   # apiClient (agrega el ID token), firebase, formatters
```

Cada feature: `api.ts` (llamadas), `hooks.ts` (TanStack Query), `pages/`, `components/`.

UX: mobile-first, barra de navegación inferior en móvil, sidebar en desktop. Botón flotante de "cargar gasto" siempre visible (como en `gastos`). Tokens visuales de EFE (azul marino, dorado de acento) desde el preset de `packages/config`.

### 3.3 `apps/admin`

El portal admin actual, con su `CLAUDE.md` y design system. Convive en dos fases:
1. **Hasta la Fase 11:** sigue leyendo/escribiendo Firestore para clientes/brokers/planes/servicios y facturando con Faktia. Los módulos nuevos (sección Plataforma: usuarios y comentarios) consumen la API. Las pantallas de métricas, auditoría e indicadores se sacaron del admin el 17/12/2026; sus endpoints siguen.
2. **Fase 11:** clientes/brokers/planes/servicios pasan a Postgres y el admin deja de usar Firestore.

Mensajes **se conserva** en el admin, leyendo Firestore, siempre oculto (flag `MOSTRAR_MENSAJES` en `previewStore`). Se rehace contra la API en el Lanzamiento Asesoramiento. **Informes** (17/12/2026) es la sección de informes de EFE contra la API (`/admin/informes`); la pantalla vieja de documentos para clientes de asesoramiento (Firestore) quedó sin ruta, con su código y sus datos intactos.

### 3.4 `packages/shared`

```
src/
├── dinero/          # Money helpers sobre decimal.js: sumar, restar, dividirEnCuotas, formatear
├── fechas/          # períodos YYYY-MM, clamp de días (31 → último día del mes), rangos
├── tarjetas/        # calcularPeriodoResumen, generarCuotas
├── objetivos/       # avance, aporte mensual sugerido, fecha estimada
├── features/        # FEATURES, FEATURES_POR_PLAN, tieneFeature()
├── schemas/         # zod: inputs y outputs de cada endpoint
└── index.ts
```

---

## 4. Auth, roles y permisos

### Flujo
1. El front autentica con Firebase (email/contraseña o Google) y obtiene el ID token.
2. Cada request a la API va con `Authorization: Bearer <idToken>`.
3. `FirebaseAuthGuard` verifica el token con `firebase-admin`, busca el `Usuario` por `firebaseUid` y, si no existe, lo crea (con categorías default). Actualiza `ultimoAccesoEn` como máximo una vez por hora. El `Usuario` leído se reusa 15 s por `firebaseUid` (caché en memoria de `SesionService`, sin caché en test) para no sumar un viaje a la base por request; cambiar plan, vincular un cliente y dar de baja o restaurar la cuenta lo invalidan con `olvidar(usuarioId)`. Con más de una instancia, otra puede ver el plan anterior hasta 15 s.
4. El usuario queda en `req.user` y se obtiene con `@CurrentUser()`.

Recuperación de contraseña y verificación de email: las maneja Firebase.

### Roles
- `USUARIO`: cualquier persona registrada.
- `ADMIN`: Flor y Elías. Se asigna por seed/SQL, nunca desde la app.

El plan (free/premium/asesoramiento) **no es un rol**: es una propiedad del usuario derivada de su suscripción.

### Features por plan (en `packages/shared/src/features`)

```ts
export const FEATURES = [
  'finanzas', 'tarjetas', 'objetivos', 'indicadores', 'perfil_inversor', 'cartera_liquidez',
  'informes', 'informes_exclusivos', 'carteras_premium', 'analizador_on', 'mi_cartera_on',
  'alertas', 'acciones', 'asistente_ia', 'asesoramiento',
] as const;
export type Feature = (typeof FEATURES)[number];

export const FEATURES_POR_PLAN: Record<Plan, Feature[]> = {
  FREE: ['finanzas', 'tarjetas', 'objetivos', 'indicadores', 'perfil_inversor', 'cartera_liquidez', 'informes'],
  PREMIUM: [/* FREE + */ 'informes_exclusivos', 'carteras_premium', 'analizador_on', 'mi_cartera_on', 'alertas', 'acciones', 'asistente_ia'],
  ASESORAMIENTO: [/* PREMIUM + */ 'asesoramiento'],
};
```

- API: `@RequiresFeature('analizador_on')` → 403 `FEATURE_NO_INCLUIDA`.
- Front: `useFeature('analizador_on')` para mostrar, ocultar o mostrar un "upgrade".
- `GET /me` devuelve `plan` y `features`.

---

## 5. Modelo de datos

### 5.1 Decisiones de dominio

| Tema | Decisión |
|---|---|
| Monedas | `ARS` y `USD`. **Decisión de producto (30/11/2026): todo se maneja en pesos**; la web no pide ni muestra moneda salvo en casos puntuales (compras con tarjeta en dólares, objetivos en dólares). Cada cuenta tiene una moneda; todo movimiento hereda la de su cuenta. **No se mezclan monedas en un total**: si hay datos en dólares, el dashboard deja elegir cuál ver. |
| Cuentas | **Decisión de producto (30/11/2026): "una sola cuenta".** La web no muestra cuentas ni transferencias. El modelo `Cuenta` se conserva (saldos, pagos de resumen, migración de `gastos`): cada usuario nace con "Mi plata" (ARS, se crea con el usuario) y lo que se carga sin `cuentaId` (movimientos, recurrencias, pagos de resumen) va a la **cuenta principal de la moneda**: la primera activa de esa moneda o, si no hay, una nueva ("Mi plata" / "Mis dólares"). Los endpoints de cuentas y transferencias siguen existiendo (y aceptan `cuentaId` explícito) para datos viejos y la migración. |
| Categorías | Por usuario, sembradas al registrarse desde una plantilla. Separadas por tipo (gasto/ingreso). Se archivan, no se borran si tienen movimientos. |
| Ingresos recurrentes vs extraordinarios | Recurrente = generado por una `Recurrencia`. Extraordinario = ingreso cargado a mano. No hace falta un flag. |
| Recurrencias | Se materializan en `Movimiento` con un job diario idempotente (`@@unique([recurrenciaId, periodoRecurrencia])`). `Recurrencia.ultimoPeriodoGenerado` guarda el último período procesado y solo avanza: si el usuario borra o edita (desvincula) un movimiento generado, no se vuelve a crear. Solo se generan fechas <= hoy (Argentina). Al reactivar una recurrencia no se recuperan los períodos en que estuvo inactiva. Cálculo de fechas en `@efe/shared/recurrencias`. |
| Transferencias | Entidad propia, **no** cuentan como ingreso ni gasto. Permiten moneda distinta en origen y destino (compra de dólares). |
| Compras con tarjeta | `CompraTarjeta` + N `Cuota`. Cada cuota tiene su `periodoResumen`. |
| Período de resumen | `YYYY-MM` del **mes de vencimiento** del resumen (el mes en que se paga). |
| Cálculo del período | Se busca el primer cierre con fecha ≥ fecha de compra. Cada cierre calculado es `diaCierre` con clamp al último día del mes, y su vencimiento la próxima ocurrencia de `diaVencimiento` estrictamente posterior al cierre; el período es el mes de ese vencimiento. Un override (`CierreTarjeta`) **reemplaza al resumen de su mismo período** (clave `tarjetaId + periodo`), con sus dos fechas. La cuota *n* cae *n−1* períodos después. Cálculo en `@efe/shared/tarjetas`. |
| Montos de cuota | `montoTotal / cantidadCuotas` truncado a centavos; la última cuota absorbe la diferencia. |
| Gasto del mes (criterio caja) | Gastos del mes = movimientos de tipo GASTO con fecha en el mes **+** cuotas con `periodoResumen` = mes **+** gastos fijos del mes que todavía no se cargaron. Ingresos = movimientos INGRESO + ingresos fijos sin cargar. A validar con Flor. |
| Por venir (08/12/2026) | Lo que suma al mes pero todavía no pasó: fijos (recurrencias activas) del mes actual o futuros que el job aún no generó (`ocurrenciaPendiente` en `@efe/shared/recurrencias`) y cuotas cuyo resumen vence después de hoy. El resumen mensual lo incluye en los totales y lo informa en `ingresosPorVenir` / `gastosPorVenir`; `GET /resumen/previstos` lo lista. En la web se ve aparte y en amarillo suave (Movimientos: bloque "Por venir"; Inicio: "por venir" bajo Ingresos/Egresos). Las cuotas ya vencidas se listan en Movimientos el día del vencimiento. |
| Pago de resumen | `PagoResumen` descuenta del saldo de la cuenta, pero **no** es gasto (ya se contaron las cuotas). |
| Cambio de cierre | Si cambia `diaCierre`/`diaVencimiento` o se carga un `CierreTarjeta`, se recalculan los `periodoResumen` de las cuotas con período ≥ al afectado. |
| Objetivos | Acumulado = suma de aportes (los retiros son aportes negativos). Aporte sugerido = (objetivo − acumulado) / meses restantes (meses calendario hasta la fecha objetivo, mínimo 1). Ritmo = aporte mensual planeado o, si no hay, lo aportado en el mes actual y los 2 anteriores / 3 (sin contar ahorro previo); fecha estimada = cuando se llega con ese ritmo. "Sin empezar" = sin ningún aporte (acumulado y aportes recientes en 0): no está en camino aunque haya un ahorro planeado, y la fecha estimada se muestra como plan ("Si ahorrás…"). "En camino" = cumplido, o (ya empezado y) fecha estimada ≤ fecha objetivo (sin fecha: ritmo > 0). CUMPLIDO ("terminado") se marca a mano, en cualquier momento: no hace falta llegar al 100 % ni tener meta (12/12/2026; antes solo al 100 %). En la web se ve "Cumplido" si llegó a la meta y "Terminado" si no. **Sin meta** (`montoObjetivo` null, 08/12/2026): solo acumula; sin porcentaje, faltante ni fecha objetivo. **Porcentaje de ingresos** (`porcentajeIngresos`, opcional): el aporte recomendado al aportar es ese % de los ingresos del mes del aporte (los del resumen mensual, en la moneda del objetivo), redondeado a enteros (`aportePorPorcentaje`). **Dónde lo tenés** (`ubicacion`, opcional, 11/12/2026): texto libre de hasta 60 caracteres (Mercado Pago, banco, bróker), con sugerencias en `UBICACIONES_SUGERIDAS`; solo informativo. **Ahorro previo** (`ahorroPrevio` en el aporte, 12/12/2026): plata que ya estaba ahorrada antes de cargarla. Suma al acumulado, pero no a lo puesto en objetivos del mes (ni descuenta de "Te queda") ni al ritmo. Se carga al crear el objetivo (`ahorroInicial`), al aportar o marcando un aporte ya cargado. Cálculo en `@efe/shared/objetivos`. |
| Borrado de cuenta | Soft delete (`eliminadoEn`) + borrado definitivo a los 30 días por job. También se borra el usuario de Firebase. |
| IDs | `cuid()`. |

### 5.2 Schema Prisma — Lanzamiento 1

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

enum Rol {
  USUARIO
  ADMIN
}

enum Plan {
  FREE
  PREMIUM
  ASESORAMIENTO
}

enum Moneda {
  ARS
  USD
}

enum TipoCuenta {
  EFECTIVO
  BANCO
  BILLETERA
  INVERSION
  OTRA
}

enum TipoMovimiento {
  INGRESO
  GASTO
}

enum Frecuencia {
  MENSUAL
  ANUAL
}

enum RedTarjeta {
  VISA
  MASTERCARD
  AMEX
  CABAL
  NARANJA
  OTRA
}

enum EstadoObjetivo {
  ACTIVO
  CUMPLIDO
  ARCHIVADO
}

enum EstadoSuscripcion {
  PENDIENTE
  ACTIVA
  PAUSADA
  CANCELADA
  VENCIDA
}

enum ProveedorPago {
  MERCADOPAGO
  MANUAL
}

model Usuario {
  id                   String    @id @default(cuid())
  firebaseUid          String    @unique
  email                String
  nombre               String?
  rol                  Rol       @default(USUARIO)
  plan                 Plan      @default(FREE)
  monedaPrincipal      Moneda    @default(ARS)
  onboardingCompletado Boolean   @default(false)
  ultimoAccesoEn       DateTime?
  creadoEn             DateTime  @default(now())
  actualizadoEn        DateTime  @updatedAt
  eliminadoEn          DateTime?
  terminosVersion      String?   // versión de términos y privacidad aceptada
  terminosAceptadosEn  DateTime?
  // Recordatorios push (§8). Se eligen en Perfil; el aviso de objetivos sale una vez por mes.
  recordatorioGastos    Boolean @default(true)
  recordatorioIngresos  Boolean @default(true)
  recordatorioObjetivos Boolean @default(true)
  ultimoAvisoObjetivos  String? // "YYYY-MM" del último aviso de objetivos mandado

  cuentas         Cuenta[]
  categorias      Categoria[]
  movimientos     Movimiento[]
  transferencias  Transferencia[]
  recurrencias    Recurrencia[]
  tarjetas        Tarjeta[]
  compras         CompraTarjeta[]
  cuotas          Cuota[]
  pagosResumen    PagoResumen[]
  objetivos       Objetivo[]
  perfiles        PerfilInversor[]
  suscripciones   Suscripcion[]
  dispositivosPush DispositivoPush[]

  @@index([email])
  @@map("usuarios")
}

// Navegador o celular donde el usuario activó los recordatorios (token de FCM). Un token es de
// un solo usuario: si en el mismo dispositivo entra otro, se reasigna. Los tokens que FCM
// rechaza se borran al mandar.
model DispositivoPush {
  id            String   @id @default(cuid())
  usuarioId     String
  token         String   @unique
  creadoEn      DateTime @default(now())
  actualizadoEn DateTime @updatedAt
  usuario       Usuario  @relation(fields: [usuarioId], references: [id], onDelete: Cascade)

  @@index([usuarioId])
  @@map("dispositivos_push")
}

model Cuenta {
  id            String     @id @default(cuid())
  usuarioId     String
  nombre        String
  tipo          TipoCuenta @default(OTRA)
  moneda        Moneda     @default(ARS)
  color         String?
  saldoInicial  Decimal    @default(0) @db.Decimal(18, 2)
  archivada     Boolean    @default(false)
  orden         Int        @default(0)
  creadoEn      DateTime   @default(now())
  actualizadoEn DateTime   @updatedAt

  usuario               Usuario         @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  movimientos           Movimiento[]
  transferenciasSalida  Transferencia[] @relation("TransferenciaOrigen")
  transferenciasEntrada Transferencia[] @relation("TransferenciaDestino")
  recurrencias          Recurrencia[]
  pagosResumen          PagoResumen[]

  @@index([usuarioId])
  @@map("cuentas")
}

model Categoria {
  id            String         @id @default(cuid())
  usuarioId     String
  tipo          TipoMovimiento
  nombre        String
  color         String
  icono         String
  esDefault     Boolean        @default(false)
  archivada     Boolean        @default(false)
  orden         Int            @default(0)
  creadoEn      DateTime       @default(now())
  actualizadoEn DateTime       @updatedAt

  usuario      Usuario         @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  movimientos  Movimiento[]
  recurrencias Recurrencia[]
  compras      CompraTarjeta[]

  @@unique([usuarioId, tipo, nombre])
  @@map("categorias")
}

model Movimiento {
  id                 String         @id @default(cuid())
  usuarioId          String
  cuentaId           String
  categoriaId        String?
  tipo               TipoMovimiento
  monto              Decimal        @db.Decimal(18, 2)
  moneda             Moneda
  fecha              DateTime       @db.Date
  descripcion        String?
  recurrenciaId      String?
  periodoRecurrencia String?        // YYYY-MM, solo si viene de una recurrencia
  creadoEn           DateTime       @default(now())
  actualizadoEn      DateTime       @updatedAt

  usuario     Usuario      @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  cuenta      Cuenta       @relation(fields: [cuentaId], references: [id], onDelete: Restrict)
  categoria   Categoria?   @relation(fields: [categoriaId], references: [id], onDelete: SetNull)
  recurrencia Recurrencia? @relation(fields: [recurrenciaId], references: [id], onDelete: SetNull)

  @@unique([recurrenciaId, periodoRecurrencia])
  @@index([usuarioId, fecha])
  @@index([usuarioId, categoriaId, fecha])
  @@index([cuentaId])
  @@map("movimientos")
}

model Transferencia {
  id              String   @id @default(cuid())
  usuarioId       String
  cuentaOrigenId  String
  cuentaDestinoId String
  montoOrigen     Decimal  @db.Decimal(18, 2)
  montoDestino    Decimal  @db.Decimal(18, 2)
  fecha           DateTime @db.Date
  descripcion     String?
  creadoEn        DateTime @default(now())
  actualizadoEn   DateTime @updatedAt

  usuario       Usuario @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  cuentaOrigen  Cuenta  @relation("TransferenciaOrigen", fields: [cuentaOrigenId], references: [id], onDelete: Restrict)
  cuentaDestino Cuenta  @relation("TransferenciaDestino", fields: [cuentaDestinoId], references: [id], onDelete: Restrict)

  @@index([usuarioId, fecha])
  @@map("transferencias")
}

model Recurrencia {
  id            String         @id @default(cuid())
  usuarioId     String
  cuentaId      String
  categoriaId   String?
  tipo          TipoMovimiento
  monto         Decimal        @db.Decimal(18, 2)
  moneda        Moneda
  descripcion   String
  frecuencia    Frecuencia     @default(MENSUAL)
  diaDelMes     Int            // 1..31, con clamp
  mesDelAnio    Int?           // solo ANUAL
  desde         DateTime       @db.Date
  hasta         DateTime?      @db.Date
  activa        Boolean        @default(true)
  ultimoPeriodoGenerado String? // YYYY-MM del último período procesado por el job (agregado en el paso 2.3)
  creadoEn      DateTime       @default(now())
  actualizadoEn DateTime       @updatedAt

  usuario     Usuario      @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  cuenta      Cuenta       @relation(fields: [cuentaId], references: [id], onDelete: Restrict)
  categoria   Categoria?   @relation(fields: [categoriaId], references: [id], onDelete: SetNull)
  movimientos Movimiento[]

  @@index([usuarioId])
  @@map("recurrencias")
}

model Tarjeta {
  id             String     @id @default(cuid())
  usuarioId      String
  nombre         String
  red            RedTarjeta @default(OTRA)
  ultimos4       String?
  diaCierre      Int        // 1..31, con clamp
  diaVencimiento Int        // 1..31, con clamp
  color          String?
  archivada      Boolean    @default(false)
  creadoEn       DateTime   @default(now())
  actualizadoEn  DateTime   @updatedAt

  usuario Usuario         @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  cierres CierreTarjeta[]
  compras CompraTarjeta[]
  cuotas  Cuota[]
  pagos   PagoResumen[]

  @@index([usuarioId])
  @@map("tarjetas")
}

model CierreTarjeta {
  id               String   @id @default(cuid())
  tarjetaId        String
  periodo          String   // YYYY-MM del vencimiento
  fechaCierre      DateTime @db.Date
  fechaVencimiento DateTime @db.Date

  tarjeta Tarjeta @relation(fields: [tarjetaId], references: [id], onDelete: Cascade)

  @@unique([tarjetaId, periodo])
  @@map("cierres_tarjeta")
}

model CompraTarjeta {
  id             String   @id @default(cuid())
  usuarioId      String
  tarjetaId      String
  categoriaId    String?
  descripcion    String
  fecha          DateTime @db.Date
  montoTotal     Decimal  @db.Decimal(18, 2)
  moneda         Moneda
  cantidadCuotas Int      @default(1)
  creadoEn       DateTime @default(now())
  actualizadoEn  DateTime @updatedAt

  usuario   Usuario    @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  tarjeta   Tarjeta    @relation(fields: [tarjetaId], references: [id], onDelete: Restrict)
  categoria Categoria? @relation(fields: [categoriaId], references: [id], onDelete: SetNull)
  cuotas    Cuota[]

  @@index([usuarioId, fecha])
  @@index([tarjetaId])
  @@map("compras_tarjeta")
}

model Cuota {
  id             String  @id @default(cuid())
  compraId       String
  usuarioId      String  // desnormalizado para consultas por usuario/período
  tarjetaId      String  // desnormalizado
  numero         Int
  monto          Decimal @db.Decimal(18, 2)
  moneda         Moneda
  periodoResumen String  // YYYY-MM

  compra  CompraTarjeta @relation(fields: [compraId], references: [id], onDelete: Cascade)
  usuario Usuario       @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  tarjeta Tarjeta       @relation(fields: [tarjetaId], references: [id], onDelete: Cascade)

  @@unique([compraId, numero])
  @@index([usuarioId, periodoResumen])
  @@index([tarjetaId, periodoResumen])
  @@map("cuotas")
}

model PagoResumen {
  id        String   @id @default(cuid())
  usuarioId String
  tarjetaId String
  cuentaId  String
  periodo   String   // YYYY-MM
  monto     Decimal  @db.Decimal(18, 2)
  moneda    Moneda
  fecha     DateTime @db.Date
  creadoEn  DateTime @default(now())

  usuario Usuario @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  tarjeta Tarjeta @relation(fields: [tarjetaId], references: [id], onDelete: Restrict)
  cuenta  Cuenta  @relation(fields: [cuentaId], references: [id], onDelete: Restrict)

  @@index([usuarioId, periodo])
  @@map("pagos_resumen")
}

model Objetivo {
  id                    String         @id @default(cuid())
  usuarioId             String
  nombre                String
  icono                 String?
  montoObjetivo         Decimal        @db.Decimal(18, 2)
  moneda                Moneda
  fechaObjetivo         DateTime?      @db.Date
  aporteMensualPlaneado Decimal?       @db.Decimal(18, 2)
  estado                EstadoObjetivo @default(ACTIVO)
  creadoEn              DateTime       @default(now())
  actualizadoEn         DateTime       @updatedAt

  usuario Usuario          @relation(fields: [usuarioId], references: [id], onDelete: Cascade)
  aportes AporteObjetivo[]

  @@index([usuarioId])
  @@map("objetivos")
}

model AporteObjetivo {
  id         String   @id @default(cuid())
  objetivoId String
  monto      Decimal  @db.Decimal(18, 2) // negativo = retiro
  fecha      DateTime @db.Date
  nota       String?
  /// Plata que ya estaba ahorrada antes: suma al acumulado, no a lo puesto en el mes ni al ritmo.
  ahorroPrevio Boolean @default(false)
  creadoEn   DateTime @default(now())

  objetivo Objetivo @relation(fields: [objetivoId], references: [id], onDelete: Cascade)

  @@index([objetivoId, fecha])
  @@map("aportes_objetivo")
}

model Indicador {
  id         String   @id @default(cuid())
  codigo     String   // ver catálogo en sección 7
  fecha      DateTime @db.Date      // fecha a la que corresponde el dato
  valor      Decimal  @db.Decimal(18, 6)
  fuente     String
  urlFuente  String?
  obtenidoEn DateTime @default(now())

  @@unique([codigo, fecha])
  @@index([codigo, fecha(sort: Desc)])
  @@map("indicadores")
}

model PerfilInversor {
  id                   String   @id @default(cuid())
  usuarioId            String
  versionCuestionario  String
  versionPrompt        String
  modelo               String
  respuestas           Json
  conversacion         Json     // preguntas adicionales de la IA y respuestas
  resultado            Json     // perfil, nivel de riesgo, capacidad vs disposición, explicación
  creadoEn             DateTime @default(now())

  usuario Usuario @relation(fields: [usuarioId], references: [id], onDelete: Cascade)

  @@index([usuarioId, creadoEn])
  @@map("perfiles_inversor")
}

model Suscripcion {
  id          String            @id @default(cuid())
  usuarioId   String
  plan        Plan
  estado      EstadoSuscripcion @default(PENDIENTE)
  proveedor   ProveedorPago
  proveedorId String?           // id de preapproval de Mercado Pago
  desde       DateTime
  hasta       DateTime?
  creadoEn    DateTime          @default(now())
  actualizadoEn DateTime        @updatedAt

  usuario Usuario @relation(fields: [usuarioId], references: [id], onDelete: Cascade)

  @@index([usuarioId])
  @@unique([proveedor, proveedorId])
  @@map("suscripciones")
}

model Auditoria {
  id        String   @id @default(cuid())
  usuarioId String?  // sujeto afectado
  actorId   String?  // quién lo hizo (puede ser un admin)
  accion    String   // ej. "cuenta.eliminar", "usuario.exportar", "admin.cambiar_plan"
  entidad   String
  entidadId String?
  datos     Json?
  ip        String?
  creadoEn  DateTime @default(now())

  @@index([usuarioId, creadoEn])
  @@index([accion, creadoEn])
  @@map("auditoria")
}
```

### 5.3 Schema Prisma — Asesoramiento (Fase 11, migrado en el paso 11.1)

Refleja lo que hoy está en Firestore en el admin (`clients`, `brokers`, `planes`, `servicios`).

```prisma
enum PerfilRiesgo {
  CONSERVADOR
  MODERADO
  AGRESIVO
}

model ClienteAsesoramiento {
  id                    String        @id @default(cuid())
  faktiaReferencia      String        @unique // id del doc de Firestore (migrados) o UUID (nuevos): Faktia asocia por referenciaExterna
  usuarioId             String?       @unique // si además es usuario de la plataforma (relación con Usuario, onDelete SetNull)
  nombre                String
  apellido              String
  email                 String?
  telefono              String?
  perfilInversor        PerfilRiesgo?
  objetivos             String?
  horizonteInversion    String?
  fiscal                Json?         // tipoDocumento, numeroDocumento, condicionIva, razonSocial, domicilio
  notas                 Json?
  ultimoContacto        DateTime?
  deshabilitadoEn       DateTime?
  motivoDeshabilitacion String?
  creadoEn              DateTime      @default(now())
  actualizadoEn         DateTime      @updatedAt

  brokers     ClienteBroker[]
  suscripcion SuscripcionAsesoramiento?

  @@map("clientes_asesoramiento")
}

model Broker {
  id               String  @id @default(cuid())
  faktiaReferencia String  @unique // "broker:<id Firestore>"
  nombre           String  @unique
  email            String?
  telefono         String?
  notas            String?
  fiscal           Json?

  clientes ClienteBroker[]

  @@map("brokers")
}

model ClienteBroker {
  clienteId String
  brokerId  String

  cliente ClienteAsesoramiento @relation(fields: [clienteId], references: [id], onDelete: Cascade)
  broker  Broker               @relation(fields: [brokerId], references: [id], onDelete: Restrict)

  @@id([clienteId, brokerId])
  @@map("clientes_brokers")
}

model PlanAsesoramiento {
  id     String  @id @default(cuid())
  nombre String
  precio Decimal @db.Decimal(18, 2)

  suscripciones SuscripcionAsesoramiento[]

  @@map("planes_asesoramiento")
}

model ServicioAsesoramiento {
  id     String  @id @default(cuid())
  nombre String
  precio Decimal @db.Decimal(18, 2)

  @@map("servicios_asesoramiento")
}

model SuscripcionAsesoramiento {
  id        String  @id @default(cuid())
  clienteId String  @unique
  planId    String?
  desde     String  // YYYY-MM, mes de alta (se cobra completo)
  hasta     String? // YYYY-MM, último mes facturado

  cliente   ClienteAsesoramiento @relation(fields: [clienteId], references: [id], onDelete: Cascade)
  plan      PlanAsesoramiento?   @relation(fields: [planId], references: [id], onDelete: SetNull)
  historial MontoSuscripcion[]

  @@map("suscripciones_asesoramiento")
}

model MontoSuscripcion {
  id            String  @id @default(cuid())
  suscripcionId String
  monto         Decimal @db.Decimal(18, 2)
  desde         String  // YYYY-MM

  suscripcion SuscripcionAsesoramiento @relation(fields: [suscripcionId], references: [id], onDelete: Cascade)

  @@unique([suscripcionId, desde])
  @@map("montos_suscripcion")
}
```

### 5.4 Etapas futuras (sin schema todavía)

- **Etapa 2 — Contenido:** `Informe` ya existe (17/12/2026: Markdown, 8 categorías, acceso TODOS/PREMIUM, `publicadoEn` null = borrador; ver `schema.prisma`). Faltan `RecursoEducativo`, `ResumenMercado`. Informes públicos → evaluar SSR (Astro/Next) para SEO.
- **Etapa 3 — Inversiones:** ya existen (18/12/2026, migración `20261218120000_obligaciones_negociables`) `Emisor` (con la clasificación verde/amarillo/rojo, su criterio y su fecha), `ObligacionNegociable`, `FlujoON` (fecha, interés y amortización cada 100 de VN original) y `PrecioON` (serie por ON, fecha y fuente; un precio por ON, día y fuente). Cálculos (TIR efectiva anual act/365, duration, paridad, valor técnico, intereses corridos, calculadora y lector de la tabla pegada) en `@efe/shared/renta-fija`. Desde la migración `20261218160000_ons_precargadas` la ON tiene `monedaPago` (MEP/CCL), `enMonitor`, `revisar` y `origenDatos` (los dos últimos, solo admin), y `fechaEmision` es opcional; la carga inicial está en `apps/api/prisma/datos/ons-usd.json` (`pnpm cargar:ons`). Desde el 21/12/2026 los cronogramas guardan solo los pagos que faltan (las ONs de la hoja Calculo TIRs, tal cual el Excel de Flor): el valor residual es la suma de las amortizaciones pendientes, los intereses corridos arrancan una frecuencia antes del próximo pago si no está el anterior, y todo se calcula a la fecha de liquidación (hoy + 1 día, `fechaLiquidacion`), como el HOY()+1 de Flor. Al guardar, las amortizaciones tienen que sumar más de 0 y hasta 100. Faltan `CarteraModelo` + `VersionCartera` + `ComponenteCartera` (instrumento, %), `PosicionUsuario` (Mi cartera de ON), `Alerta` y un historial de calificaciones.
  - **Requisito definido por Flor (nov 2026): avisos de vencimientos de ON en el admin.**
    - **Qué se avisa:** cada pago de la ON (renta y amortización), es decir, cada fila de `FlujoON`.
    - **Cuándo:** el mismo día del pago. Un job diario `vencimientos-on` (§8) genera las `Alerta` del día.
    - **Dónde:** solo dentro del admin: campana con contador y listado "Vencimientos de hoy" (y los próximos, para consultar), para los usuarios con rol `ADMIN`. Sin email ni push por ahora.
    - **De qué ON:** solo las que están en la cartera de algún cliente de asesoramiento. Hace falta registrar las tenencias por cliente: un modelo nuevo de la Etapa 3, del tipo `TenenciaCliente` (`ClienteAsesoramiento` × `ObligacionNegociable`, con el valor nominal), que depende de que los clientes ya estén en Postgres (Fase 11). Cada aviso dice la ON, el tipo de pago y qué clientes la tienen.
    - Pendiente de definir al diseñar la Etapa 3: si la cartera del cliente se carga a mano en el admin o se toma de la cartera modelo asignada.
- **Etapa 4 — Acciones:** `Empresa`, `Cotizacion`, `RatioHistorico`, `PrecioObjetivo` (de terceros, separado de valuaciones propias).
- **Etapa 5 — IA:** `Conversacion`, `MensajeIA`, embeddings de contenido con pgvector.

### Comentarios de usuarios

`Comentario` (`comentarios`): `usuarioId`, `texto` (hasta 2000), `pantalla` (ruta desde la que se mandó), `leidoEn`, `creadoEn`. Lo crea cualquier usuario con sesión (`POST /comentarios`, sin feature: no depende del plan; límite de 5 por minuto). Los admins los listan y marcan como leídos (`GET /admin/comentarios`, `PATCH /admin/comentarios/:id`) en Plataforma → Comentarios del admin.

---

## 6. API — Lanzamiento 1

Prefijo `/api/v1`. Todos privados salvo indicación.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/health` | Público. Estado + versión. No consulta la base: Render lo llama cada pocos segundos y Neon no se suspendería |
| GET | `/health/db` | Público. Lo mismo más el estado de la base (503 si no responde). Solo para controles manuales |
| GET | `/me` | Usuario, plan, features, onboarding |
| PATCH | `/me` | Nombre, moneda principal, onboarding completado, recordatorios (`recordatorioGastos`, `recordatorioIngresos`, `recordatorioObjetivos`) |
| POST/DELETE | `/me/dispositivos` | Registra / quita el token de FCM de este dispositivo (`{ token }`, 204) |
| GET | `/me/exportar` | JSON con todos los datos del usuario (3 por hora, auditado) |
| POST | `/me/terminos` | Acepta la versión vigente de términos y privacidad (`TERMINOS_VERSION`) |
| DELETE | `/me` | Baja de cuenta con `{ confirmacion: "ELIMINAR" }` (soft delete, revoca sesiones de Firebase; borrado definitivo a los 30 días; 3 por hora) |
| POST | `/me/restaurar` | Recupera la cuenta dentro de los 30 días (único endpoint, con `GET`/`PATCH` bloqueados, que acepta cuentas dadas de baja) |
| GET/POST | `/cuentas` | Listar (con saldo actual) / crear |
| PATCH/DELETE | `/cuentas/:id` | Editar / borrar (409 si tiene movimientos → archivar) |
| GET/POST | `/categorias` | `?tipo=GASTO\|INGRESO` |
| PATCH/DELETE | `/categorias/:id` | Borrar con movimientos → 409, se archiva |
| GET | `/movimientos` | `?desde&hasta&tipo&cuentaId&categoriaId&q&cursor&limit` |
| POST | `/movimientos` | Crear |
| PATCH/DELETE | `/movimientos/:id` | |
| GET/POST | `/transferencias` | |
| PATCH/DELETE | `/transferencias/:id` | |
| GET/POST | `/recurrencias` | |
| PATCH/DELETE | `/recurrencias/:id` | Borrar no borra movimientos ya generados |
| GET/POST | `/tarjetas` | |
| PATCH/DELETE | `/tarjetas/:id` | Cambio de cierre → recálculo de períodos |
| PUT | `/tarjetas/:id/cierres/:periodo` | Override de fechas de un resumen |
| DELETE | `/tarjetas/:id/cierres/:periodo` | Vuelve a las fechas calculadas |
| GET/POST | `/tarjetas/compras` | `?tarjetaId&desde&hasta` |
| PATCH/DELETE | `/tarjetas/compras/:id` | Regenera cuotas |
| GET | `/tarjetas/resumen` | `?tarjetaId&periodo` → cuotas del resumen, total por moneda, fechas |
| GET | `/tarjetas/compromisos` | `?meses=12` → total comprometido por período y tarjeta |
| GET/POST | `/tarjetas/pagos` | Pagos de resumen (`?tarjetaId&periodo`) |
| DELETE | `/tarjetas/pagos/:id` | |
| GET/POST | `/objetivos` | Con acumulado, avance, aporte sugerido y `aportadoEsteMes` (aportes del mes actual sin ahorro previo). El POST acepta `ahorroInicial` (se guarda como aporte de ahorro previo) |
| GET | `/objetivos/:id` | Con el historial de aportes |
| PATCH/DELETE | `/objetivos/:id` | |
| POST | `/objetivos/:id/aportes` | `ahorroPrevio` opcional |
| PATCH | `/objetivos/:id/aportes/:aporteId` | `{ ahorroPrevio }`: marca o desmarca un aporte como ahorro previo |
| DELETE | `/objetivos/:id/aportes/:aporteId` | |
| GET | `/resumen/mensual` | `?periodo` → por moneda: ingresos, gastos (movimientos + cuotas + fijos por venir), parte por venir, saldo, aportes a objetivos del mes y disponible (saldo − aportes, lo que se muestra como "Te queda este mes"), % de ingresos gastado, por categoría |
| GET | `/resumen/previstos` | `?periodo` → cuotas de tarjeta del mes y fijos por venir (fecha, `porVenir`, monto, categoría, cuota) |
| GET | `/resumen/evolucion` | `?meses=12` → ingresos y gastos por mes y moneda |
| GET | `/indicadores` | Público. Último valor de cada indicador + fecha + fuente + brecha calculada |
| GET | `/indicadores/:codigo/historico` | Público. `?desde&hasta` |
| POST | `/internal/jobs/:job` | Header `X-Jobs-Secret`. Jobs: `indicadores`, `indicadores-historico`, `recurrencias`, `purgar-cuentas`, `recordatorio-gastos`, `recordatorios-matutinos`, `avisos-ons`, `precios-ons` |
| GET | `/admin/usuarios` | ADMIN. Filtros (`q`, plan, rol, `activoDias`, registro desde/hasta), orden por columna, paginado por página |
| GET | `/admin/usuarios/:id` | ADMIN. Solo contadores (sin datos financieros) |
| PATCH | `/admin/usuarios/:id/plan` | ADMIN. Cambio manual de plan (auditado) |
| GET | `/admin/metricas` | ADMIN. Registros por día, activos 7/30 días, movimientos cargados, retención simple |
| GET | `/admin/auditoria` | ADMIN |
| * | `/admin/asesoramiento/clientes` | ADMIN. Listar (filtros), ver, crear, editar, `POST :id/deshabilitar` / `:id/habilitar` (baja lógica, nunca DELETE), `PUT :id/suscripcion`, `PUT :id/usuario` (vincula con un usuario de la plataforma y le pone plan ASESORAMIENTO, auditado) |
| * | `/admin/asesoramiento/{brokers,planes,servicios}` | ADMIN. CRUD; broker con clientes → 409; `POST planes/:id/asignar` y `POST planes/:id/precio` (a los clientes tildados) |
| GET/PUT | `/admin/indicadores` | ADMIN. Ver y corregir manualmente un valor |
| GET | `/informes`, `/informes/:slug` | Feature `informes`. Solo publicados; `?categoria` y cursor. Premium sin el plan → `bloqueado: true`, `cuerpo: null` |
| * | `/admin/informes` | ADMIN. Listar (borradores primero), ver, crear (borrador), editar, `PUT :id/publicacion` `{ publicado }`, `DELETE :id` |
| GET | `/ons/calendario` | Feature `analizador_on`. Pagos de los próximos 12 meses por mes (cada 100 VN); `?monitor=true` solo las del monitor de EFE |
| GET | `/ons`, `/ons/:ticker` | Feature `analizador_on` (Premium). Publicadas y no vencidas, con el análisis al último precio; la ficha trae el cronograma y el semáforo del emisor con su criterio |
| * | `/admin/emisores` | ADMIN. CRUD; emisor con ONs → 409 |
| * | `/admin/ons` | ADMIN. CRUD (con el cronograma completo), `POST :id/precios` (un precio), `DELETE :id/precios/:fecha`, `POST precios` (varios del mismo día, todos o ninguno: los de la tabla pegada) |

Paginación por cursor: `{ items, nextCursor }`. Swagger en `/api/docs` (solo fuera de producción o con auth básica).

---

## 7. Datos externos

Fuentes confirmadas por Elías (nov 2026). Investigación y condiciones en `docs/fuentes-indicadores.md`.

| Indicador (`codigo`) | Fuente | Respaldo | Frecuencia |
|---|---|---|---|
| `DOLAR_OFICIAL_COMPRA/VENTA`, `DOLAR_MEP_COMPRA/VENTA`, `DOLAR_CCL_COMPRA/VENTA` | DolarApi `GET https://dolarapi.com/v1/dolares` (casas `oficial`, `bolsa`, `contadoconliqui`), una sola llamada | — (si falla se conserva el último valor) | Cada 3 h en días hábiles |
| `IPC_MENSUAL` | API de Series de Tiempo de datos.gob.ar (INDEC): `148.3_INIVELNAL_DICI_M_26:percent_change` | ArgentinaDatos `GET /v1/finanzas/indices/inflacion` | Con el mismo job (un request por corrida) |
| `RIESGO_PAIS` (puntos básicos) | ArgentinaDatos `GET /v1/finanzas/indices/riesgo-pais/ultimo` | — (se conserva el último valor) | Con el mismo job |
| Histórico inicial | ArgentinaDatos `/v1/cotizaciones/dolares/{casa}` y `/v1/finanzas/indices/riesgo-pais` (90 días) + Series de Tiempo (25 meses) | — | Una vez: job `indicadores-historico` |
| Brecha MEP / CCL | Calculada con `brecha()` de `@efe/shared/indicadores`: venta / oficial venta − 1 | — | Al consultar |
| IPC acumulado del año | Calculado con `ipcAcumulado()`: producto de (1 + IPC mensual) − 1, de enero al último mes | — | Al consultar |
| Canje CCL / MEP (`canjeCclMep`) | Calculado con `brecha()`: CCL venta / MEP venta − 1 | — | Al consultar |

Convenciones:
- **Valores** en `Decimal(18, 6)`. El IPC se guarda **en %** (2,7 y no 0,027). La serie de datos.gob.ar viene en fracción y se multiplica por 100.
- **Fecha del dato:** para los dólares, el día en Argentina de `fechaActualizacion`. Para el IPC, el primer día del mes. Un valor por `(codigo, fecha)`: si una fuente lo trae dos veces en el día, queda el último.
- **Fuente guardada:** "DolarApi (dolarhoy.com)", "INDEC vía datos.gob.ar", "ArgentinaDatos" o "Carga manual EFE", con `urlFuente`. La web la muestra con la fecha del dato. DolarApi exige citarla.
- **Correcciones manuales** (`PUT /admin/indicadores`): quedan con fuente "Carga manual EFE", se registran en `auditoria` y **la ingesta no las pisa**.
- **Condiciones de DolarApi:** como máximo una consulta cada 3 horas por serie, uso con cita obligatoria y sin autorización comercial explícita. Antes del lanzamiento público conviene confirmarlo con el autor.

Implementación (`apps/api/src/modules/indicadores`):
- Interfaz `ProveedorIndicadores { obtener(): Promise<ValorExterno[]> }`, un adaptador por fuente. `ClienteHttp` aplica un timeout de 10 s y valida la respuesta con zod: si el formato cambia, falla de forma explícita (`ErrorFuente`). `ProveedorConRespaldo` usa la fuente de respaldo solo si la principal falla, así no se mezclan dos fuentes en una misma corrida.
- `ingestar()` corre los proveedores con `Promise.allSettled`, guarda por `(codigo, fecha)`, loguea el resultado y reporta las fallas al logger (Sentry cuando se configure en la Fase 8). Si una fuente falla, se mantiene el último valor.
- `GET /indicadores` y `GET /indicadores/:codigo/historico` son públicos, con cache en memoria de 5 minutos que se invalida en cada ingesta o corrección.

**Precios de ON (18/12/2026, decisión de Elías):** Flor copia la tabla de ONs de IOL o PPI con su cuenta y la pega en el admin (Obligaciones → "Pegar precios"). `leerPreciosPegados()` de `@efe/shared/renta-fija` reconoce ticker y precio en los dos formatos (columnas separadas por tabs o espacios, separadores argentinos, columnas de más, filas partidas en varias líneas) y solo toma las ONs de la lista de EFE: las en dólares por su especie MEP (la que termina en D, ej. YMCXD), las dólar linked se cargan a mano. Antes de guardar muestra qué se actualiza, qué no estaba y qué no tuvo operaciones; se guarda con la fecha elegida y la fuente "Carga manual EFE". Sigue la carga de a una como respaldo. Sin robots ni scraping: los términos de IOL piden permiso para republicar y prohíben redistribuir datos de BYMA.
- Investigado (18/12/2026): la API de IOL es personal y pide cuenta; BYMA Market Data es paga y solo para personas jurídicas (cierre del día USD 50/mes, 20 minutos de demora USD 500/mes). Para enchufar BYMA después: un proveedor que devuelva `{ ticker, precio, fecha }` y reuse `cargarPrecios` (misma tabla, otra fuente).
- Los cronogramas de pago se cargan a mano en el admin (con "Armar cronograma" para los casos simples); no hay fuente gratuita.

Etapa 4 (acciones): a investigar costos y licencias (proveedores internacionales, TradingView).

---

## 8. Jobs programados

Disparados por **GitHub Actions `schedule`** llamando a `POST /api/v1/internal/jobs/:job` con `X-Jobs-Secret` (gratis, con logs). Si la frecuencia o la confiabilidad no alcanzan, se pasa a Render Cron Jobs.

| Job | Frecuencia |
|---|---|
| `indicadores` | Cada 3 h, lunes a viernes de 10 a 19 h ART (10, 13, 16 y 19 h), respetando el límite de DolarApi |
| `indicadores-historico` | Una sola vez, a mano, al poner la base en marcha |
| `recurrencias` | Diario 03:00 ART (idempotente) |
| `purgar-cuentas` | Diario 04:00 ART |
| `recordatorio-gastos` | Diario 21:00 ART |
| `recordatorios-matutinos` | Diario 10:00 ART (ingresos solo el día 5) |
| `avisos-ons` | Días hábiles 09:00 ART: mail a cada admin con los pagos de las ONs publicadas de los próximos 7 días (no manda nada si no hay pagos) |
| `precios-ons` | Cada 20 min de 10:00 a 17:40 ART, días hábiles: actualiza los precios de las ON con la fuente automática. Solo corre con el interruptor del admin prendido, de 10:30 a 17:30 y en días de rueda de BYMA (`@efe/shared/renta-fija` `enHorarioDeActualizacion`); si no, responde `omitida` |

### Filtros

Regla de todo EFE (Elías, 21/12/2026): los filtros no tienen botón "Buscar", se aplican solos. Cada pantalla guarda su par borrador/aplicado y usa `useAplicarSolo` (`apps/admin/src/hooks`, `apps/web/src/lib`): lo que se elige de una lista se aplica al toque y el texto libre espera 350 ms desde la última tecla. Enter aplica enseguida. En la web, el panel de filtros de Movimientos aplica mientras sigue abierto, "Listo" solo lo cierra y, si se cierra con texto pendiente, lo aplica.

### Mails a los admins

Con **Resend** por su API HTTP y el `fetch` de Node (sin librerías nuevas), en `common/mail`. Necesita `RESEND_API_KEY` y un remitente de un dominio verificado en Resend (`MAIL_REMITENTE`, por defecto `EFE Capital <avisos@efecapital.com.ar>`). Sin la clave, los mails solo quedan en el log; en los tests se guardan en memoria. En producción se usa la cuenta de Resend de CapassoTech (decisión de Elías, 21/12/2026): en Render van su `RESEND_API_KEY` y `MAIL_REMITENTE=EFE Capital <notificaciones@capassotech.com>` (o el dominio que figure verificado en esa cuenta).

### Recordatorios push

Con **Firebase Cloud Messaging** (mismo proyecto `efecapitaladmin` y la cuenta de servicio de la API; sin librerías nuevas). La API manda mensajes solo de datos (`titulo`, `cuerpo`, `url`, `etiqueta`) y el service worker de la web (`public/push-sw.js`, importado por Workbox) arma la notificación y abre la pantalla al tocarla. El permiso se pide solo cuando el usuario toca "Activar" (Inicio o Perfil). En iPhone funciona solo con la app agregada a la pantalla de inicio. Sin `VITE_FIREBASE_MESSAGING_SENDER_ID` y `VITE_FIREBASE_VAPID_KEY` la web no ofrece nada; sin `FIREBASE_PRIVATE_KEY` la API solo los registra en el log.

| Aviso | Cuándo | Condición |
|---|---|---|
| Gastos del día | 21:00 ART | Ese día no cargó gastos (los que crea una recurrencia no cuentan) ni compras con tarjeta |
| Ingresos del mes | Día 5, 10:00 ART | No tiene ingresos con fecha en el mes |
| Objetivos | 10:00 ART, el día siguiente a cargar el primer ingreso del mes; una vez por mes | Tiene objetivos activos |

Cada uno se puede apagar en Perfil (columnas `recordatorio*` de `Usuario`). Al cerrar sesión la web quita el token del dispositivo.

---

## 9. Seguridad y privacidad

- HTTPS en todos lados (Render, Firebase Hosting, Neon con SSL).
- `helmet`, CORS con lista de orígenes, `@nestjs/throttler` (límite global + más estricto en endpoints sensibles).
- Validación estricta de input (zod, sin campos extra).
- Aislamiento por usuario en todos los servicios + tests e2e que verifican que un usuario no puede leer/modificar datos de otro.
- Auditoría (`AuditoriaService`, tabla `auditoria` sin FK para sobrevivir a la purga): baja, recuperación y purga de cuenta, exportación, aceptación de términos, cambios de plan y correcciones de indicadores, con IP.
- Límites: global 100/min por IP; `GET /me/exportar` y `DELETE /me` 3 por hora; endpoints admin 60/min. El throttler cuenta por IP y por ruta.
- Errores a Sentry (API, web y admin) solo si hay DSN, sin datos personales: usuario solo por id, sin IP, cookies, headers ni bodies, y mensajes/breadcrumbs limpiados de emails y montos (`@efe/shared/privacidad`). En el navegador Sentry se carga aparte (import dinámico).
- Secretos solo en variables de entorno (Render / GitHub Secrets). Nada de `.env` versionado. Service account de Firebase solo en la API.
- Backups: Neon con restauración a un punto en el tiempo (plan pago desde el lanzamiento público).
- Exportación y borrado de datos por el usuario (Ley 25.326). Política de privacidad y términos: los redacta EFE con asesoramiento legal (hoy hay placeholders en `apps/web/src/legal/*.md`); la app los muestra en `/terminos` y `/privacidad`, exige aceptarlos (checkbox en el registro y pantalla al entrar si cambió `TERMINOS_VERSION`) y registra versión + fecha en `Usuario`.
- Disclaimers de contenido financiero (carteras modelo, test de perfil, IA): textos definidos por Flor según su habilitación ante la CNV.
- No se guardan números completos de tarjeta: solo los últimos 4 dígitos, opcionales.

---

## 10. Entornos y deploy

| Entorno | API | DB | Web / Admin |
|---|---|---|---|
| Local | `pnpm dev` (puerto 3000) | Neon `efe-plataforma-desarrollo`, rama `develop` | Vite (5173 web, 5174 admin) |
| Tests e2e | Jest | Neon `efe-plataforma-desarrollo`, rama `test` (o Postgres de Docker: `docker compose up db`) | — |
| Producción | Render (web service, plan Free por ahora: se duerme a los 15 min sin uso; Starter al lanzar) | Neon `efe-plataforma`, rama `production` | Firebase Hosting `efecapitaladmin`, sitios `efe-web` y `efe-admin` |

**Neon: producción y desarrollo en proyectos separados** (mismo criterio que Vialto). La cuota de cómputo de Neon es por proyecto: si desarrollo vive como rama del proyecto de producción, puede agotarla y suspender producción (le pasó a Vialto en sep 2026). Por eso:

| Proyecto Neon | ID | Ramas | Máx. compute |
|---|---|---|---|
| `efe-plataforma` (producción) | `plain-shadow-50025502` | solo `production` | 2 CU |
| `efe-plataforma-desarrollo` | `rapid-recipe-19586937` | `develop` (local), `test` (e2e) | 1 CU |

- No crear ramas de desarrollo ni de pruebas dentro de `efe-plataforma`.
- Región `aws-sa-east-1` (São Paulo), Postgres 18.
- Las migraciones se crean y prueban en `develop`; en producción solo se aplican con `prisma migrate deploy` (al final del build de Render mientras el plan sea Free; en Starter, como pre-deploy). Nunca `migrate dev` ni `migrate reset` contra producción.

### Variables de entorno

**API**
```
NODE_ENV, PORT
DATABASE_URL          # Neon pooled
DIRECT_URL            # Neon directo (migraciones)
FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY
CORS_ORIGINS          # coma separada
JOBS_SECRET
SENTRY_DSN
RESEND_API_KEY        # mails a los admins (sin clave, solo log)
MAIL_REMITENTE        # dominio verificado en Resend
```

**Web**
```
VITE_API_URL
VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID
VITE_FIREBASE_MESSAGING_SENDER_ID, VITE_FIREBASE_VAPID_KEY   # opcionales: recordatorios push
VITE_SENTRY_DSN
```

**Admin**: las de Web + `VITE_FAKTIA_API_URL`, `VITE_FAKTIA_APP_URL`.

### CI/CD (GitHub Actions)

- `ci.yml` (PR y push a `main`): archivos prohibidos (`.env`, keystores, service accounts), formato, `turbo lint typecheck test build`, migraciones al día (`prisma migrate diff --exit-code` contra una base sombra) y e2e contra un Postgres 18 del runner.
- Los workflows de deploy solo corren si la variable del repo `DEPLOY_HABILITADO` es `true`, y `jobs.yml` si `JOBS_HABILITADO` es `true` (separadas: la API ya está en producción mientras web y admin se despliegan a mano con `pnpm deploy:web`). Pasos manuales en `docs/DEPLOY.md`.
- `publicar-web.yml`: publicación manual de la web (solo `workflow_dispatch` desde `main`, sin depender de `DEPLOY_HABILITADO`); mismo build que `pnpm deploy:web`. Secrets en `docs/DEPLOY.md`.
- `deploy-web.yml` / `deploy-admin.yml` (push a `main` con cambios en la app o en `packages/`): build con las `VITE_*` de GitHub Secrets + `FirebaseExtended/action-hosting-deploy` al target `web`/`admin` de `firebase.json` (raíz, multi-sitio, headers de seguridad; CSP primero en modo Report-Only).
- API: Render (`render.yaml`, región Virginia) con auto-deploy desde `main`. Build: `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm turbo build --filter=@efe/api && pnpm --filter @efe/api exec prisma migrate deploy` (plan Free, sin pre-deploy; en Starter la migración vuelve a pre-deploy). Health check: `/api/v1/health`.
- `jobs.yml`: los crons de la sección 8.

### Dominios (a definir)

- `app.<dominio>` → web
- `admin.<dominio>` → admin
- `api.<dominio>` → Render
- La landing actual (proyecto Firebase `efe-capital`) linkea a `app.`

---

## 11. Decisiones pendientes

| # | Decisión | Quién |
|---|---|---|
| 1 | Criterio caja (cuotas en el mes del resumen) vs devengado | Flor + Elías |
| 2 | Conversión ARS/USD en el dashboard: ¿con qué dólar? | Flor |
| 3 | Menú, dashboard y navegación (wireframes) antes de la Fase 2 web | Flor + Elías |
| 4 | Habilitación CNV de Flor y textos de disclaimers | Flor |
| 5 | Quién factura las suscripciones (monotributo de Flor vía Faktia / SAS) | Contador |
| 6 | Acuerdo de socios (porcentajes, propiedad del código y la marca) | Ambos + abogado |
| 7 | Dominio | Ambos |
| 8 | Proveedor de IA para L1.5 | Elías |
| 9 | Fuentes de datos de ON: por ahora se pega la tabla de IOL o PPI en el admin (18/12/2026). Pendiente: si se contrata BYMA Market Data y cuándo | Elías |
