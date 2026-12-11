import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Providers } from './app/Providers';
import { precargarPantallas, router } from './app/router';
import './index.css';
import { env } from './lib/env';
import { iniciarSonidos } from './lib/sonidos';

// Sentry se carga aparte y solo si hay DSN: no pesa en la carga inicial.
if (env.VITE_SENTRY_DSN) {
  void import('./lib/sentry').then((m) => m.iniciarSentry(env.VITE_SENTRY_DSN, 'efe-web'));
}

iniciarSonidos();

// Aplica las fuentes precargadas en index.html (no bloquean el primer dibujo del splash).
const fuentes = document.getElementById('fuentes');
if (fuentes instanceof HTMLLinkElement) {
  const hoja = document.createElement('link');
  hoja.rel = 'stylesheet';
  hoja.href = fuentes.href;
  document.head.appendChild(hoja);
}

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Falta #root en index.html');

createRoot(raiz).render(
  <StrictMode>
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  </StrictMode>,
);

// Las pantallas más usadas bajan en segundo plano cuando el navegador está libre.
precargarPantallas();
