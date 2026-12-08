// Deploy manual del admin a Firebase Hosting (sitio efecapitaladmin → efecapitaladmin.web.app),
// mientras el workflow de GitHub esté apagado (DEPLOY_HABILITADO). Uso: `pnpm deploy:admin`.
//
// Se fijan las URLs de producción (le ganan al .env de apps/admin, que apunta a local):
// la API de la plataforma y Faktia, que es con la que el admin emite las facturas.
import { execSync } from 'node:child_process';

const ENTORNO_PRODUCCION = {
  VITE_API_URL: 'https://efe-api-jgch.onrender.com/api/v1',
  VITE_FAKTIA_API_URL: 'https://facturador-backend-i8dl.onrender.com/api',
  VITE_FAKTIA_APP_URL: 'https://facturador-frontend-s6oi.onrender.com',
};

const correr = (comando, env = {}) =>
  execSync(comando, { stdio: 'inherit', env: { ...process.env, ...env } });

correr('pnpm --filter @efe/admin build', ENTORNO_PRODUCCION);
correr('firebase deploy --only hosting:admin --project efecapitaladmin');
