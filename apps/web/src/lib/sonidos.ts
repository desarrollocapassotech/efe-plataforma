import { toast } from 'sonner';
import { guardarPreferencia, leerPreferencia } from './preferencias';

/**
 * Efectos de sonido sutiles y minimalistas, sintetizados con Web Audio (sin archivos):
 * un "tic" suave al tocar botones y opciones, un acorde corto al guardar algo bien y un tono
 * grave y suave ante un error. Se pueden apagar desde Tu perfil (preferencia del navegador).
 */
export const PREFERENCIA_SONIDOS = 'sonidos';

type Sonido = 'tic' | 'exito' | 'error';

let ctx: AudioContext | null = null;

export const sonidosActivos = () => leerPreferencia(PREFERENCIA_SONIDOS) !== 'off';
export const activarSonidos = (activos: boolean) =>
  guardarPreferencia(PREFERENCIA_SONIDOS, activos ? 'on' : 'off');

function contexto(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Una nota con ataque y caída rápidos (sin clicks). */
function nota(
  c: AudioContext,
  frecuencia: number,
  inicio: number,
  duracion: number,
  volumen: number,
) {
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(frecuencia, inicio);
  gain.gain.setValueAtTime(0, inicio);
  gain.gain.linearRampToValueAtTime(volumen, inicio + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);
  osc.connect(gain).connect(c.destination);
  osc.start(inicio);
  osc.stop(inicio + duracion + 0.02);
}

export function sonar(sonido: Sonido) {
  if (!sonidosActivos()) return;
  const c = contexto();
  if (!c) return;
  const t = c.currentTime;
  if (sonido === 'tic') nota(c, 1400, t, 0.05, 0.025);
  if (sonido === 'exito') {
    nota(c, 880, t, 0.18, 0.05); // la
    nota(c, 1318.5, t + 0.07, 0.26, 0.04); // mi
  }
  if (sonido === 'error') nota(c, 220, t, 0.22, 0.05);
}

let iniciado = false;

/** Engancha los sonidos a toda la app (una sola vez, en main.tsx). */
export function iniciarSonidos() {
  if (iniciado || typeof document === 'undefined') return;
  iniciado = true;

  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = (e.target as Element | null)?.closest(
        'button, a, [role="radio"], [role="tab"], input[type="checkbox"]',
      );
      if (el && !(el as HTMLButtonElement).disabled) sonar('tic');
    },
    { capture: true, passive: true },
  );

  // Toasts de éxito y error con su sonido.
  const exito = toast.success.bind(toast);
  const error = toast.error.bind(toast);
  toast.success = ((...args: Parameters<typeof toast.success>) => {
    sonar('exito');
    return exito(...args);
  }) as typeof toast.success;
  toast.error = ((...args: Parameters<typeof toast.error>) => {
    sonar('error');
    return error(...args);
  }) as typeof toast.error;
}
