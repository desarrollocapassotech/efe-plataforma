// Deploy manual de la web a Firebase Hosting (sitio efe-web), mientras el workflow de GitHub
// esté apagado (DEPLOY_HABILITADO). Uso: `pnpm deploy:web` (necesita `firebase login`).
//
// La config de Firebase sale del .env.local de apps/web (valores públicos de la web app);
// acá solo se fija la URL de la API de producción, que le gana al .env.local porque las
// variables del proceso tienen prioridad en Vite.
import { execSync } from 'node:child_process';

const API_PRODUCCION = 'https://efe-api-jgch.onrender.com/api/v1';

const correr = (comando, env = {}) =>
  execSync(comando, { stdio: 'inherit', env: { ...process.env, ...env } });

// `@efe/web...` = la web y sus dependencias del monorepo (@efe/shared, @efe/config), en orden:
// así nunca se despliega con un dist viejo de shared.
// VITE_ENTORNO=produccion: Informes y ONs ocultas aunque el .env.local diga otra cosa.
correr('pnpm --filter "@efe/web..." build', {
  VITE_API_URL: API_PRODUCCION,
  VITE_ENTORNO: 'produccion',
});
correr('firebase deploy --only hosting:web --project efecapitaladmin');
