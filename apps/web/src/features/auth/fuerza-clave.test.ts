import { describe, expect, it } from 'vitest';
import { fuerzaClave } from './fuerza-clave';

describe('fuerzaClave', () => {
  it('vacía es 0 y menos de 8 caracteres es 1', () => {
    expect(fuerzaClave('')).toBe(0);
    expect(fuerzaClave('Ab1!')).toBe(1);
  });

  it('sube con largo, mayúsculas y minúsculas, números y símbolos (tope 4)', () => {
    expect(fuerzaClave('abcdefgh')).toBe(1);
    expect(fuerzaClave('abcdefg1')).toBe(2);
    expect(fuerzaClave('Abcdefg1')).toBe(3);
    expect(fuerzaClave('Abcdefg1!')).toBe(4);
    expect(fuerzaClave('Abcdefghijk1!?')).toBe(4);
  });
});
