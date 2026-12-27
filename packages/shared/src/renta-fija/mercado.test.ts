import { describe, expect, it } from 'vitest';
import {
  describirCuando,
  enHorarioDeActualizacion,
  esDiaDeRueda,
  minutosEnArgentina,
} from './mercado';

// Argentina = UTC−3 todo el año.
const art = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00-03:00`);

describe('esDiaDeRueda', () => {
  it('lunes a viernes hábiles sí, fines de semana y feriados de BYMA no', () => {
    expect(esDiaDeRueda('2026-12-28')).toBe(true); // lunes
    expect(esDiaDeRueda('2026-12-26')).toBe(false); // sábado
    expect(esDiaDeRueda('2026-12-27')).toBe(false); // domingo
    expect(esDiaDeRueda('2026-12-25')).toBe(false); // Navidad
    expect(esDiaDeRueda('2026-12-31')).toBe(false); // sin negociación (comunicado BYMA)
    expect(esDiaDeRueda('2027-01-01')).toBe(false);
  });
});

describe('minutosEnArgentina', () => {
  it('usa la hora de Buenos Aires aunque el instante sea UTC', () => {
    expect(minutosEnArgentina(new Date('2026-12-28T13:30:00Z'))).toBe(10 * 60 + 30);
  });
});

describe('enHorarioDeActualizacion', () => {
  it('de 10:30 a 17:30 en día de rueda', () => {
    expect(enHorarioDeActualizacion(art('2026-12-28', '10:29'))).toBe(false);
    expect(enHorarioDeActualizacion(art('2026-12-28', '10:30'))).toBe(true);
    expect(enHorarioDeActualizacion(art('2026-12-28', '14:00'))).toBe(true);
    expect(enHorarioDeActualizacion(art('2026-12-28', '17:20'))).toBe(true);
    expect(enHorarioDeActualizacion(art('2026-12-28', '17:30'))).toBe(true);
    expect(enHorarioDeActualizacion(art('2026-12-28', '17:31'))).toBe(false);
  });

  it('nunca en días sin rueda', () => {
    expect(enHorarioDeActualizacion(art('2026-12-26', '14:00'))).toBe(false);
    expect(enHorarioDeActualizacion(art('2026-12-31', '14:00'))).toBe(false);
  });
});

describe('describirCuando', () => {
  const ahora = art('2026-12-28', '15:00');
  it('hoy, ayer, otro día y otro año, en hora de Buenos Aires', () => {
    expect(describirCuando('2026-12-28T17:20:00Z', ahora)).toBe('hoy a las 14:20');
    expect(describirCuando('2026-12-27T19:40:00Z', ahora)).toBe('ayer a las 16:40');
    expect(describirCuando('2026-12-22T17:20:00Z', ahora)).toBe('el 22/12 a las 14:20');
    expect(describirCuando('2025-12-22T17:20:00Z', ahora)).toBe('el 22/12/2025 a las 14:20');
    // 01:00 UTC del 29 todavía es el 28 en Argentina.
    expect(describirCuando('2026-12-29T01:00:00Z', ahora)).toBe('hoy a las 22:00');
  });
});
