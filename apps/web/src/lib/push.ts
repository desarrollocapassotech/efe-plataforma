import { api } from './api';
import { guardarPreferencia, leerPreferencia } from './preferencias';
import { calcularEstadoPush, type EntornoPush, type EstadoPush } from './push-estado';

/**
 * Recordatorios push con Firebase Cloud Messaging (ARCHITECTURE §8 "Recordatorios").
 * La API manda mensajes solo de datos y el service worker de la app (public/push-sw.js) arma
 * la notificación. El permiso se pide únicamente cuando el usuario toca "Activar".
 */

export type { EstadoPush } from './push-estado';

// Opcionales (validadas en env.ts); se leen directo para no cargar la validación completa acá.
const SENDER_ID = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined;
const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;

function entornoActual(): EntornoPush {
  const nav = typeof navigator === 'undefined' ? undefined : navigator;
  const esIos =
    !!nav &&
    (/iPad|iPhone|iPod/.test(nav.userAgent) ||
      (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1));
  const instalada =
    (typeof window !== 'undefined' &&
      window.matchMedia?.('(display-mode: standalone)').matches) ||
    (nav as (Navigator & { standalone?: boolean }) | undefined)?.standalone === true;
  const soportaPush =
    !!nav &&
    'serviceWorker' in nav &&
    typeof window !== 'undefined' &&
    'PushManager' in window &&
    'Notification' in window;
  return {
    configurado: !!SENDER_ID && !!VAPID_KEY,
    soportaPush,
    esIos,
    instalada: !!instalada,
    permiso: soportaPush ? Notification.permission : null,
  };
}

export const estadoPush = (): EstadoPush => calcularEstadoPush(entornoActual());

/** false si la web se publicó sin la config de FCM: no se ofrece nada de recordatorios. */
export const pushConfigurado = (): boolean => entornoActual().configurado;

/** Token de FCM de este navegador (pide al service worker de la app, que ya está registrado). */
async function obtenerToken(): Promise<string> {
  const registro = await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<never>((_, rechazar) =>
      setTimeout(() => rechazar(new Error('La app todavía no terminó de instalarse.')), 10_000),
    ),
  ]);
  const [{ getMessaging, getToken }, { app }] = await Promise.all([
    import('firebase/messaging'),
    import('./firebase'),
  ]);
  return getToken(getMessaging(app), {
    vapidKey: VAPID_KEY,
    serviceWorkerRegistration: registro,
  });
}

const CLAVE_TOKEN = 'pushToken';

async function registrar(): Promise<void> {
  const token = await obtenerToken();
  await api<void>('/me/dispositivos', { method: 'POST', body: { token } });
  guardarPreferencia(CLAVE_TOKEN, token);
}

/** Pide el permiso (si hace falta) y registra este dispositivo. Devuelve el estado final. */
export async function activarPush(): Promise<EstadoPush> {
  if (estadoPush() === 'pendiente') await Notification.requestPermission();
  const estado = estadoPush();
  if (estado === 'activo') await registrar();
  return estado;
}

/**
 * Al abrir la app con el permiso ya dado: vuelve a registrar el token (FCM lo rota cada
 * tanto, y si en el dispositivo entró otro usuario la API lo reasigna). Nunca pide permiso.
 */
export async function sincronizarPush(): Promise<void> {
  if (estadoPush() !== 'activo') return;
  try {
    await registrar();
  } catch {
    // Sin conexión o sin service worker todavía: se intenta en la próxima apertura.
  }
}

/** Al cerrar sesión: este dispositivo deja de recibir los recordatorios de ese usuario. */
export async function olvidarDispositivo(): Promise<void> {
  const token = leerPreferencia(CLAVE_TOKEN);
  if (!token) return;
  try {
    await Promise.race([
      api<void>('/me/dispositivos', { method: 'DELETE', body: { token } }),
      new Promise((resolver) => setTimeout(resolver, 3_000)),
    ]);
  } catch {
    // Si falla, la API lo reasigna cuando otro usuario active en este dispositivo.
  }
  try {
    window.localStorage.removeItem(`efe:${CLAVE_TOKEN}`);
  } catch {
    // Sin storage no hay nada guardado.
  }
}

const CLAVE_DESCARTADO = 'recordatoriosDescartado';
export const ofrecimientoDescartado = () => leerPreferencia(CLAVE_DESCARTADO) === '1';
export const descartarOfrecimiento = () => guardarPreferencia(CLAVE_DESCARTADO, '1');
