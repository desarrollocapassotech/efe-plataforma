import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { env } from './env';

// Dominios propios servidos por Firebase Hosting (sitio efe-web). Ahí Hosting también sirve el
// handler de login /__/auth/, así que el login de Google se hace en el mismo dominio de la app.
// Si no, el redirect del celular (Safari, Chrome nuevo) pierde la sesión al volver, porque esos
// navegadores bloquean el almacenamiento de efecapitaladmin.firebaseapp.com como de terceros.
// efe-web-qa.web.app: la web de QA (docs/QA.md).
const DOMINIOS_CON_AUTH_PROPIO = ['app.efecapital.com.ar', 'efe-web-qa.web.app'];

function dominioDeAuth(): string {
  const host = typeof window === 'undefined' ? '' : window.location.hostname;
  return DOMINIOS_CON_AUTH_PROPIO.includes(host) ? host : env.VITE_FIREBASE_AUTH_DOMAIN;
}

// Proyecto efecapitaladmin (ARCHITECTURE §2 "Firebase"): Auth y Cloud Messaging, sin Firestore.
export const app = initializeApp({
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: dominioDeAuth(),
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  ...(env.VITE_FIREBASE_MESSAGING_SENDER_ID
    ? { messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID }
    : {}),
});

export const auth = getAuth(app);
// Emails de Firebase (verificación, reseteo) en español.
auth.languageCode = 'es';
