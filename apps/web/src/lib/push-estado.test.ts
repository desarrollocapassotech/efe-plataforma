import { describe, expect, it } from 'vitest';
import { calcularEstadoPush, type EntornoPush } from './push-estado';

const base: EntornoPush = {
  configurado: true,
  soportaPush: true,
  esIos: false,
  instalada: false,
  permiso: 'default',
  registrado: false,
};

describe('calcularEstadoPush', () => {
  it('sin config de FCM no ofrece nada', () => {
    expect(calcularEstadoPush({ ...base, configurado: false })).toBe('no-disponible');
  });
  it('según el permiso del navegador', () => {
    expect(calcularEstadoPush(base)).toBe('pendiente');
    expect(calcularEstadoPush({ ...base, permiso: 'granted', registrado: true })).toBe('activo');
    expect(calcularEstadoPush({ ...base, permiso: 'denied' })).toBe('bloqueado');
  });
  it('con permiso pero sin registro (falló al activar) se puede volver a intentar', () => {
    expect(calcularEstadoPush({ ...base, permiso: 'granted' })).toBe('pendiente');
  });
  it('navegador sin push', () => {
    expect(calcularEstadoPush({ ...base, soportaPush: false, permiso: null })).toBe(
      'no-disponible',
    );
  });
  it('iPhone: hace falta instalar la app; instalada funciona como cualquier otro', () => {
    expect(calcularEstadoPush({ ...base, esIos: true, soportaPush: false, permiso: null })).toBe(
      'instalar-iphone',
    );
    expect(calcularEstadoPush({ ...base, esIos: true, instalada: true })).toBe('pendiente');
  });
});
