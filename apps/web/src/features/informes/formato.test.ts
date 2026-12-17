import { describe, expect, it } from 'vitest';
import { fechaInforme } from './formato';

describe('fechaInforme', () => {
  it('usa la fecha argentina aunque en UTC ya sea el día siguiente', () => {
    expect(fechaInforme('2026-12-18T01:30:00.000Z')).toBe('17 de diciembre de 2026');
  });
});
