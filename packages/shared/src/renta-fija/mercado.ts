import { type Fecha, ZONA_HORARIA_AR, hoy, sumarDias } from '../fechas';

/**
 * Horario de BYMA para la actualización automática de precios de ON.
 *
 * - Rueda de 10:30 a 17:00 (hora de Buenos Aires), desde el 28/7/2025.
 * - La actualización sigue hasta media hora después del cierre: las fuentes con demora de
 *   20 minutos recién muestran el precio de cierre a las 17:20.
 * - Los días sin rueda salen del calendario bursátil de BYMA. Hay que sumar los de 2027 cuando
 *   BYMA los publique (por ahora solo publicó el 1/1).
 */
export const HORARIO_MERCADO = Object.freeze({
  apertura: '10:30',
  cierre: '17:00',
  /** Minutos después del cierre en que todavía se actualiza, para tomar el precio de cierre. */
  margenCierreMinutos: 30,
});

/** Cada cuántos minutos se actualizan los precios en horario de mercado. */
export const INTERVALO_ACTUALIZACION_MINUTOS = 20;

/** Días hábiles sin rueda (calendario bursátil de BYMA). */
export const DIAS_SIN_RUEDA: readonly Fecha[] = Object.freeze([
  '2026-02-16',
  '2026-02-17',
  '2026-03-23',
  '2026-03-24',
  '2026-04-02',
  '2026-04-03',
  '2026-05-01',
  '2026-05-25',
  '2026-06-15',
  '2026-07-09',
  '2026-07-10',
  '2026-08-17',
  '2026-10-12',
  '2026-11-06',
  '2026-11-09',
  '2026-11-10',
  '2026-11-23',
  '2026-12-07',
  '2026-12-08',
  '2026-12-24',
  '2026-12-25',
  '2026-12-31',
  '2027-01-01',
]);

const aMinutos = (hhmm: string): number => {
  const [h, m] = hhmm.split(':').map(Number) as [number, number];
  return h * 60 + m;
};

/** Hora y minuto en Buenos Aires de un instante, en minutos desde la medianoche. */
export function minutosEnArgentina(ahora: Date): number {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: ZONA_HORARIA_AR,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(ahora);
  const valor = (tipo: Intl.DateTimeFormatPartTypes) =>
    Number(partes.find((p) => p.type === tipo)?.value ?? '0');
  return valor('hour') * 60 + valor('minute');
}

/** Lunes a viernes y no figura entre los días sin rueda de BYMA. */
export function esDiaDeRueda(fecha: Fecha): boolean {
  const [a, m, d] = fecha.split('-').map(Number) as [number, number, number];
  const diaSemana = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
  if (diaSemana === 0 || diaSemana === 6) return false;
  return !DIAS_SIN_RUEDA.includes(fecha);
}

/**
 * Si en este instante corresponde actualizar precios: día de rueda, desde la apertura hasta
 * media hora después del cierre (hora de Buenos Aires, sin depender de la zona del proceso).
 */
export function enHorarioDeActualizacion(ahora: Date = new Date()): boolean {
  if (!esDiaDeRueda(hoy(ZONA_HORARIA_AR, ahora))) return false;
  const minutos = minutosEnArgentina(ahora);
  const desde = aMinutos(HORARIO_MERCADO.apertura);
  const hasta = aMinutos(HORARIO_MERCADO.cierre) + HORARIO_MERCADO.margenCierreMinutos;
  return minutos >= desde && minutos <= hasta;
}

const horaArgentina = (instante: Date): string =>
  new Intl.DateTimeFormat('es-AR', {
    timeZone: ZONA_HORARIA_AR,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
  }).format(instante);

/**
 * Cuándo fue una actualización, en palabras y en hora de Buenos Aires: "hoy a las 14:20",
 * "ayer a las 16:40", "el 22/12 a las 14:20" o, de otro año, "el 22/12/2025 a las 14:20".
 */
export function describirCuando(iso: string, ahora: Date = new Date()): string {
  const instante = new Date(iso);
  const dia = hoy(ZONA_HORARIA_AR, instante);
  const hoyAr = hoy(ZONA_HORARIA_AR, ahora);
  const hora = horaArgentina(instante);
  if (dia === hoyAr) return `hoy a las ${hora}`;
  const [a, m, d] = dia.split('-') as [string, string, string];
  if (sumarDias(hoyAr, -1) === dia) return `ayer a las ${hora}`;
  const fecha = a === hoyAr.slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${a}`;
  return `el ${fecha} a las ${hora}`;
}
