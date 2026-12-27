import { describe, expect, it } from 'vitest';
import type { EstadoPreciosAutomaticos } from '@efe/shared/schemas';
import { avisoUltimoIntento, lineaUltimaActualizacion } from './PreciosAutomaticosCard';

const ahora = new Date('2026-12-28T18:00:00Z'); // 15:00 en Buenos Aires
const base: EstadoPreciosAutomaticos = {
  activo: true,
  fuenteConfigurada: true,
  fuente: 'Fuente X',
  intervaloMinutos: 20,
  apertura: '10:30',
  cierre: '17:00',
  enHorario: true,
  ultimaActualizacion: null,
  ultimoIntento: null,
};
const act = (
  en: string,
  cambios: Partial<NonNullable<EstadoPreciosAutomaticos['ultimoIntento']>> = {},
) => ({
  en,
  origen: 'AUTOMATICA' as const,
  fuente: 'Fuente X',
  estado: 'OK' as const,
  actualizadas: 105,
  error: null,
  ...cambios,
});

describe('lineaUltimaActualizacion', () => {
  it('sin actualizaciones lo dice', () => {
    expect(lineaUltimaActualizacion(base, ahora)).toBe('Todavía no se cargaron precios.');
  });

  it('cuándo, cómo y cuántas', () => {
    const e = { ...base, ultimaActualizacion: act('2026-12-28T17:20:00Z') };
    expect(lineaUltimaActualizacion(e, ahora)).toBe('hoy a las 14:20 · Automática · 105 ONs');
    const manual = {
      ...base,
      ultimaActualizacion: act('2026-12-28T17:20:00Z', { origen: 'MANUAL', actualizadas: 1 }),
    };
    expect(lineaUltimaActualizacion(manual, ahora)).toBe('hoy a las 14:20 · Manual · 1 ON');
  });
});

describe('avisoUltimoIntento', () => {
  it('nada si el último intento salió bien o es anterior a la última buena', () => {
    expect(
      avisoUltimoIntento({ ...base, ultimoIntento: act('2026-12-28T17:20:00Z') }, ahora),
    ).toBeNull();
    const viejo = {
      ...base,
      ultimaActualizacion: act('2026-12-28T17:40:00Z', { origen: 'MANUAL' }),
      ultimoIntento: act('2026-12-28T17:20:00Z', { estado: 'ERROR', error: 'x' }),
    };
    expect(avisoUltimoIntento(viejo, ahora)).toBeNull();
  });

  it('avisa si falló o no trajo precios después de la última buena', () => {
    const e = {
      ...base,
      ultimaActualizacion: act('2026-12-28T17:00:00Z'),
      ultimoIntento: act('2026-12-28T17:20:00Z', { estado: 'ERROR', error: 'Timeout' }),
    };
    expect(avisoUltimoIntento(e, ahora)).toBe(
      'Falló la actualización automática hoy a las 14:20: Timeout.',
    );
    const sinDatos = { ...e, ultimoIntento: act('2026-12-28T17:20:00Z', { estado: 'SIN_DATOS' }) };
    expect(avisoUltimoIntento(sinDatos, ahora)).toBe(
      'La fuente no trajo precios de nuestras ONs hoy a las 14:20.',
    );
  });
});
