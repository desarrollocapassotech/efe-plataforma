import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import { mensajeErrorPush } from './push-errores';

const domError = (name: string, message: string) => Object.assign(new Error(message), { name });

describe('mensajeErrorPush', () => {
  it('el error del servicio push del navegador se explica en castellano', () => {
    const m = mensajeErrorPush(domError('AbortError', 'Registration failed - push service error'));
    expect(m).toMatch(/servicio de notificaciones/);
  });
  it('el de Firebase al suscribir también', () => {
    const m = mensajeErrorPush(
      new Error(
        'Messaging: A problem occurred while subscribing the user to FCM (messaging/token-subscribe-failed).',
      ),
    );
    expect(m).toMatch(/servicio de notificaciones/);
  });
  it('en Brave dice qué opción activar', () => {
    expect(
      mensajeErrorPush(domError('AbortError', 'push service error'), { esBrave: true }),
    ).toMatch(/Brave/);
  });
  it('en Xiaomi dice qué permisos dar', () => {
    const e = domError('AbortError', 'Registration failed - push service error');
    expect(mensajeErrorPush(e, { esAndroid: true, esXiaomi: true })).toMatch(/Inicio automático/);
  });
  it('en otro Android apunta a Servicios de Google Play', () => {
    const e = domError('AbortError', 'Registration failed - push service error');
    expect(mensajeErrorPush(e, { esAndroid: true })).toMatch(/Servicios de Google Play/);
  });
  it('los de la API y el de instalación se muestran tal cual', () => {
    expect(mensajeErrorPush(new ApiError(400, 'X', 'Token inválido'))).toBe('Token inválido');
    expect(mensajeErrorPush(new Error('La app todavía no terminó de instalarse.'))).toBe(
      'La app todavía no terminó de instalarse.',
    );
  });
  it('cualquier otro, un texto general', () => {
    expect(mensajeErrorPush(new Error('algo raro'))).toMatch(/No se pudieron activar/);
  });
});
