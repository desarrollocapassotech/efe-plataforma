import { api } from './api';
import { guardarPreferencia, leerPreferencia } from './preferencias';
import { type DispositivoPush, mensajeErrorPush } from './push-errores';
import { calcularEstadoPush, type EntornoPush, type EstadoPush } from './push-estado';

/**
 * Recordatorios push con Firebase Cloud Messaging (ARCHITECTURE §8 "Recordatorios").
 * La API manda mensajes solo de datos y el service worker de la app (public/push-sw.js) arma
 * la notificación. El permiso se pide únicamente cuando el usuario toca "Activar".
 */

export type { EstadoPush } from './push-estado';

const CLAVE_TOKEN = 'pushToken';
/** Avisa a las pantallas abiertas que cambió el registro de este dispositivo. */
export const EVENTO_PUSH = 'efe:push';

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
    (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches) ||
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
    registrado: !!leerPreferencia(CLAVE_TOKEN),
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
  const pedir = () =>
    getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registro });
  try {
    return await pedir();
  } catch (error) {
    // Chrome y otros fallan a veces la primera suscripción recién dado el permiso
    // ("Registration failed - push service error"). Se descarta la suscripción a medias y
    // se reintenta una vez.
    console.warn('Push: falló el primer intento de obtener el token', error);
    try {
      await (await registro.pushManager.getSubscription())?.unsubscribe();
    } catch {
      // Si no se puede, el reintento igual puede andar.
    }
    await new Promise((resolver) => setTimeout(resolver, 1_500));
    return pedir();
  }
}

async function registrar(): Promise<void> {
  const token = await obtenerToken();
  await api<void>('/me/dispositivos', { method: 'POST', body: { token } });
  guardarPreferencia(CLAVE_TOKEN, token);
  window.dispatchEvent(new Event(EVENTO_PUSH));
}

const ES_XIAOMI = /xiaomi|redmi|poco|\bmi \d/i;

/**
 * Para el mensaje de error. Chrome en Android ya no pone el modelo en el userAgent (dice "K"):
 * se pide a userAgentData, donde está.
 */
async function datosDelDispositivo(): Promise<DispositivoPush> {
  const ua = navigator.userAgent;
  let modelo = '';
  try {
    const datos = (
      navigator as Navigator & {
        userAgentData?: { getHighEntropyValues(h: string[]): Promise<{ model?: string }> };
      }
    ).userAgentData;
    modelo = (await datos?.getHighEntropyValues(['model']))?.model ?? '';
  } catch {
    // Sin el dato, va el mensaje general de Android.
  }
  return {
    esBrave: 'brave' in navigator,
    esAndroid: /android/i.test(ua),
    esXiaomi: ES_XIAOMI.test(ua) || ES_XIAOMI.test(modelo),
  };
}

/**
 * Pide el permiso (si hace falta) y registra este dispositivo. Devuelve el estado final.
 * Si el registro falla, lanza un error con un texto para el usuario y el estado queda en
 * pendiente (con el permiso ya dado), así se puede volver a tocar Activar.
 */
export async function activarPush(): Promise<EstadoPush> {
  if (estadoPush() !== 'pendiente') return estadoPush();
  if (Notification.permission === 'default') await Notification.requestPermission();
  if (Notification.permission !== 'granted') return estadoPush();
  try {
    await registrar();
  } catch (error) {
    console.error('Push: no se pudo activar', error);
    throw new Error(mensajeErrorPush(error, await datosDelDispositivo()), { cause: error });
  }
  return estadoPush();
}

/**
 * Al abrir la app con el permiso ya dado: vuelve a registrar el token (FCM lo rota cada
 * tanto, y si en el dispositivo entró otro usuario la API lo reasigna). Nunca pide permiso.
 */
export async function sincronizarPush(): Promise<void> {
  const e = entornoActual();
  if (!e.configurado || !e.soportaPush || e.permiso !== 'granted') return;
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
  window.dispatchEvent(new Event(EVENTO_PUSH));
}

const CLAVE_DESCARTADO = 'recordatoriosDescartado';
export const ofrecimientoDescartado = () => leerPreferencia(CLAVE_DESCARTADO) === '1';
export const descartarOfrecimiento = () => guardarPreferencia(CLAVE_DESCARTADO, '1');
